// Motorlyd og dækhvin, lavet i koden med Web Audio (ingen lydfiler).
//
// Motor: en 4-cylindret tænder 2 gange pr. omgang, så grundtonen er rpm/60 · 2. To savtakkede toner
// (grundtone + oktav) og en firkant en oktav under giver den ru, brummende klang; et lavpasfilter åbner
// med gassen (motoren "åbner op" under belastning), og lidt støj giver indsugning/udstødning.
// Dækhvin: hvid støj gennem et smalt båndpasfilter omkring 1,1 kHz, styrke efter hvor meget dækkene glider.
//
// Browseren tillader først lyd efter et tastetryk eller klik – derfor oprettes intet, før start() kaldes.
// Alle ændringer glider (setTargetAtTime), så lyden aldrig klikker.

const VOLUME = 0.5;
const FREQ_TC = 0.02;        // s – tonehøjden følger omdrejningerne næsten med det samme
const GAIN_TC = 0.05;        // s – styrker glider lidt
const SQUEAL_HZ = 1100;

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

function noiseBuffer(ctx, seconds = 2) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/**
 * update({ rpm, throttle, tireSlip, speed }) hvert billede (no-op før start). setMuted gemmes også før start,
 * så lyd slået fra i menuen forbliver slået fra, når spillet starter lyden.
 */
export function createAudio({ AudioContextCtor = globalThis.AudioContext ?? globalThis.webkitAudioContext } = {}) {
  let ctx = null;
  let muted = false;
  let nodes = null;

  function build() {
    const master = ctx.createGain();
    master.gain.setValueAtTime(0, ctx.currentTime);
    master.connect(ctx.destination);
    const noise = noiseBuffer(ctx);

    // ---- Motor ----
    const lowpass = ctx.createBiquadFilter();          // først oprettet: motorens filter
    lowpass.type = 'lowpass';
    lowpass.Q.value = 0.9;
    const engine = ctx.createGain();
    engine.gain.value = 0;
    lowpass.connect(engine).connect(master);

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

    const breath = ctx.createBufferSource();           // indsugning/udstødning
    breath.buffer = noise;
    breath.loop = true;
    const breathGain = ctx.createGain();
    breathGain.gain.value = 0;
    breath.connect(breathGain).connect(lowpass);
    breath.start();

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

    return { master, lowpass, engine, fundamental, octave, sub, breathGain, band, squeal };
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
      applyMute();                                      // blødt op fra 0 (eller forbliv 0)
      ctx.resume?.();
    },

    update({ rpm, throttle, tireSlip, speed }) {
      if (!nodes) return;
      const t = ctx.currentTime;
      const f0 = Math.max(0, rpm) / 60 * 2;
      const load = clamp01(throttle);
      nodes.fundamental.frequency.setTargetAtTime(f0, t, FREQ_TC);
      nodes.octave.frequency.setTargetAtTime(f0 * 2, t, FREQ_TC);
      nodes.sub.frequency.setTargetAtTime(f0 / 2, t, FREQ_TC);
      nodes.lowpass.frequency.setTargetAtTime(Math.min(12000, 200 + f0 * (1.5 + 8 * load)), t, FREQ_TC);
      nodes.engine.gain.setTargetAtTime(0.22 + 0.3 * load, t, GAIN_TC);
      nodes.breathGain.gain.setTargetAtTime(0.04 + 0.1 * load, t, GAIN_TC);

      const slip = clamp01(tireSlip);
      const rolling = clamp01(speed / 3);               // et dæk, der står stille, hviner ikke
      nodes.squeal.gain.setTargetAtTime(0.35 * Math.pow(slip, 1.5) * rolling, t, GAIN_TC);
      nodes.band.frequency.setTargetAtTime(SQUEAL_HZ + 250 * slip, t, GAIN_TC);
    },

    setMuted(value) {
      muted = !!value;
      applyMute();
    },
  };
}
