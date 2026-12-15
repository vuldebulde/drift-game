// Motorlyd og dækhvin med Web Audio.
//
// Motor (optaget): bilens engineSound peger på én WAV med løkker optaget ved faste omdrejninger, med og uden
// gas (bygget af scripts/engine-sound). Alle løkker spiller hele tiden; engineMix bestemmer hver løkkes
// styrke og hastighed ud fra omdrejninger og gas. Filen hentes straks, men afkodes først ved start().
// Motor (syntese, reserve): bruges, når bilen ikke har en optagelse, eller den ikke kan hentes. En 4-cylindret
// tænder 2 gange pr. omgang, så grundtonen er rpm/60 · 2; savtak + oktav + firkant under, et lavpasfilter, der
// åbner med gassen, og lidt støj.
// Dækhvin: hvid støj gennem et smalt båndpasfilter omkring 1,1 kHz, styrke efter hvor meget dækkene glider.
//
// Browseren tillader først lyd efter et tastetryk eller klik – derfor oprettes intet, før start() kaldes.
// Alle ændringer glider (setTargetAtTime), så lyden aldrig klikker.
import { engineMix, engineLevel } from './engine-mix.js';

const VOLUME = 0.5;
const FREQ_TC = 0.02;        // s – tonehøjden følger omdrejningerne næsten med det samme
const GAIN_TC = 0.05;        // s – styrker glider lidt
const SQUEAL_HZ = 1100;
const RECORDED_LEVEL = 0.8;  // optagelsens styrke ved fuld gas på toppen (løkkerne er normaliseret til -1 dBFS)

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

function noiseBuffer(ctx, seconds = 2) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// ---- Syntese-motoren (reserve) ----
function buildSynthEngine(ctx, out, noise) {
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.Q.value = 0.9;
  const engine = ctx.createGain();
  engine.gain.value = 0;
  lowpass.connect(engine).connect(out);

  const osc = (type, level) => {
    const o = ctx.createOscillator();
    o.type = type;
    const g = ctx.createGain();
    g.gain.value = level;
    o.connect(g).connect(lowpass);
    o.start();
    return o;
  };
  const fundamental = osc('sawtooth', 0.5);
  const octave = osc('sawtooth', 0.16);
  const sub = osc('square', 0.22);

  const breath = ctx.createBufferSource();             // indsugning/udstødning
  breath.buffer = noise;
  breath.loop = true;
  const breathGain = ctx.createGain();
  breathGain.gain.value = 0;
  breath.connect(breathGain).connect(lowpass);
  breath.start();

  const drive = ({ rpm, throttle }) => {
    const t = ctx.currentTime;
    const f0 = Math.max(0, rpm) / 60 * 2;
    const load = clamp01(throttle);
    fundamental.frequency.setTargetAtTime(f0, t, FREQ_TC);
    octave.frequency.setTargetAtTime(f0 * 2, t, FREQ_TC);
    sub.frequency.setTargetAtTime(f0 / 2, t, FREQ_TC);
    lowpass.frequency.setTargetAtTime(Math.min(12000, 200 + f0 * (1.5 + 8 * load)), t, FREQ_TC);
    engine.gain.setTargetAtTime(0.22 + 0.3 * load, t, GAIN_TC);
    breathGain.gain.setTargetAtTime(0.04 + 0.1 * load, t, GAIN_TC);
  };
  const stop = () => {
    for (const s of [fundamental, octave, sub, breath]) s.stop();
    engine.disconnect();
  };
  return { drive, stop };
}

// ---- Den optagne motor: én kilde pr. løkke, alle i gang hele tiden ----
function buildRecordedEngine(ctx, out, buffer, loops) {
  const bus = ctx.createGain();
  bus.gain.value = RECORDED_LEVEL;
  bus.connect(out);
  const voices = loops.map(loop => {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = loop.start;
    src.loopEnd = loop.end;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(gain).connect(bus);
    src.start(0, loop.start);
    return { src, gain };
  });
  const drive = ({ rpm, throttle }) => {
    const t = ctx.currentTime;
    bus.gain.setTargetAtTime(RECORDED_LEVEL * engineLevel(Math.max(0, rpm), throttle, loops), t, GAIN_TC);
    engineMix(Math.max(0, rpm), throttle, loops).forEach((m, i) => {
      voices[i].src.playbackRate.setTargetAtTime(m.rate, t, FREQ_TC);
      voices[i].gain.gain.setTargetAtTime(m.gain, t, GAIN_TC);
    });
  };
  const stop = () => {
    for (const v of voices) v.src.stop();
    bus.disconnect();
  };
  return { drive, stop };
}

/**
 * update({ rpm, throttle, tireSlip, speed }) hvert billede (no-op før start). setMuted gemmes også før start,
 * så lyd slået fra i menuen forbliver slået fra, når spillet starter lyden.
 * engineSound = { url, loops: [{ rpm, load: 'on'|'off', start, end }] } eller null (syntese).
 * setEngineSound(engineSound) skifter motor, når man skifter bil: den gamle stoppes, og den nye bygges.
 */
export function createAudio({
  AudioContextCtor = globalThis.AudioContext ?? globalThis.webkitAudioContext,
  engineSound = null,
  fetchImpl = globalThis.fetch?.bind(globalThis),
  warn = (...args) => console.warn(...args),
} = {}) {
  let ctx = null;
  let muted = false;
  let nodes = null;
  let engine = null;            // { drive, stop }, når motoren er bygget
  let lastDrive = null;
  let sound = engineSound;
  let built = 0;                // tæller: kun den nyeste motor må komme i gang

  // Hentes straks (det kræver ingen tilladelse), så filen som regel er klar, når spilleren trykker første gang.
  // En ny hentning pr. bilskift: browseren må ikke afkode de samme bytes to gange (de bliver "brugt op").
  function fetchRecording(s) {
    if (!s || typeof fetchImpl !== 'function') return null;
    const p = fetchImpl(s.url).then(res => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    });
    p.catch(() => {});          // fejlen håndteres i buildEngine(); undgå "unhandled rejection" før da
    return p;
  }
  let recording = fetchRecording(sound);

  function build() {
    const master = ctx.createGain();
    master.gain.setValueAtTime(0, ctx.currentTime);
    master.connect(ctx.destination);
    const noise = noiseBuffer(ctx);

    // ---- Dækhvin ----
    const hiss = ctx.createBufferSource();
    hiss.buffer = noise;
    hiss.loop = true;
    hiss.playbackRate.value = 0.93;                    // ikke i takt med motorstøjen
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = SQUEAL_HZ;
    band.Q.value = 8;
    const squeal = ctx.createGain();
    squeal.gain.value = 0;
    hiss.connect(band).connect(squeal).connect(master);
    hiss.start();

    return { master, noise, band, squeal };
  }

  function useEngine(next) {
    engine = next;
    if (lastDrive) engine.drive(lastDrive);            // start på de omdrejninger, bilen allerede har
  }

  function buildEngine() {
    const mine = ++built;
    engine?.stop();
    engine = null;
    const s = sound, rec = recording;
    if (!rec) {
      useEngine(buildSynthEngine(ctx, nodes.master, nodes.noise));
      return;
    }
    rec
      .then(bytes => ctx.decodeAudioData(bytes))
      .then(buffer => { if (mine === built) useEngine(buildRecordedEngine(ctx, nodes.master, buffer, s.loops)); })
      .catch(err => {
        if (mine !== built) return;
        warn(`Motorlyden kunne ikke indlæses (${s.url}) – bruger syntese i stedet:`, err?.message ?? err);
        useEngine(buildSynthEngine(ctx, nodes.master, nodes.noise));
      });
  }

  function applyMute() {
    if (nodes) nodes.master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, GAIN_TC * 2);
  }

  return {
    get started() { return ctx !== null; },

    start() {
      if (ctx || typeof AudioContextCtor !== 'function') return;
      try {
        ctx = new AudioContextCtor();
      } catch {
        ctx = null;                                     // ingen lyd – spillet kører videre
        return;
      }
      nodes = build();
      buildEngine();
      applyMute();                                      // blødt op fra 0 (eller forbliv 0)
      ctx.resume?.();
    },

    update(drive) {
      if (!nodes) return;
      lastDrive = drive;
      engine?.drive(drive);

      const { tireSlip, speed } = drive;
      const t = ctx.currentTime;
      const slip = clamp01(tireSlip);
      const rolling = clamp01(speed / 3);               // et dæk, der står stille, hviner ikke
      nodes.squeal.gain.setTargetAtTime(0.35 * Math.pow(slip, 1.5) * rolling, t, GAIN_TC);
      nodes.band.frequency.setTargetAtTime(SQUEAL_HZ + 250 * slip, t, GAIN_TC);
    },

    setMuted(value) {
      muted = !!value;
      applyMute();
    },

    setEngineSound(next) {
      if (next === sound) return;
      sound = next ?? null;
      recording = fetchRecording(sound);
      if (ctx) buildEngine();                         // før start() huskes den blot
    },
  };
}
