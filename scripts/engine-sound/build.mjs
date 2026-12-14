// Bygger en motorlyd (én WAV med løkker + en JSON-oversigt) ud fra én optagelse af en motor, der trækker op
// og falder ned igen. Se opskriften (fx supra-a80.config.js) for, hvordan den køres.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { decodeWav, encodeWav } from './wav.js';
import { resampleAlong, makeSeamlessLoop, trackFiring } from './dsp.js';

const [, , configPath, sourcePath] = process.argv;
if (!configPath || !sourcePath) {
  console.error('Brug: node scripts/engine-sound/build.mjs <opskrift.config.js> <kilde.wav>');
  process.exit(1);
}
const cfg = (await import(pathToFileURL(resolve(configPath)).href)).default;
const bytes = readFileSync(sourcePath);
const sha = createHash('sha256').update(bytes).digest('hex');
if (cfg.sourceSha256 && sha !== cfg.sourceSha256) throw new Error(`Kildefilen er ikke den forventede (sha256 ${sha})`);

const wav = decodeWav(bytes), sr = wav.sampleRate;
const x = new Float32Array(wav.channels[0].length);
for (const ch of wav.channels) for (let i = 0; i < x.length; i++) x[i] += ch[i] / wav.channels.length;
const toRpm = hz => hz * 60 / cfg.firingPerRev;

// ---- Omdrejningskurven: tændingstonen fulgt hvert 10. ms, udglattet (median 5, gennemsnit 5) ----
const raw = trackFiring(x, sr, { seedTime: cfg.seed.time, seedHz: cfg.seed.hz });
const med = raw.map((p, i) => {
  const w = raw.slice(Math.max(0, i - 2), i + 3).map(q => q.hz).sort((a, b) => a - b);
  return w[w.length >> 1];
});
const track = raw.map((p, i) => {
  const w = med.slice(Math.max(0, i - 2), i + 3);
  return { t: p.t, rpm: toRpm(w.reduce((s, v) => s + v, 0) / w.length), snr: p.snr };
});
const rpmAt = t => {
  if (t <= track[0].t) return track[0].rpm;
  const dt = track[1].t - track[0].t, k = Math.min(track.length - 2, Math.floor((t - track[0].t) / dt));
  const a = (t - track[k].t) / dt;
  return track[k].rpm * (1 - a) + track[k + 1].rpm * a;
};

// ---- Vælg det bedste kilde-stykke for hvert mål: længst stabil (inden for tolerancen) × tydelig tone ----
function candidates(R, segs, tolerance) {
  const out = [];
  for (const [s0, s1] of segs) {
    const pts = track.filter(p => p.t >= s0 && p.t <= s1);
    for (let i = 1; i < pts.length; i++) {
      if ((pts[i - 1].rpm - R) * (pts[i].rpm - R) > 0) continue;
      let a = i, b = i;
      const ok = p => Math.abs(p.rpm / R - 1) <= tolerance;
      while (a > 0 && ok(pts[a - 1]) && pts[i].t - pts[a - 1].t <= cfg.maxLoop * 0.75) a--;
      while (b < pts.length - 1 && ok(pts[b + 1]) && pts[b + 1].t - pts[a].t <= cfg.maxLoop * (1 + cfg.fade)) b++;
      const span = pts.slice(a, b + 1);
      const snr = span.reduce((s, p) => s + p.snr, 0) / span.length;
      out.push({ t0: pts[a].t, t1: pts[b].t, snr, score: (pts[b].t - pts[a].t) * Math.min(1, Math.max(0.2, snr / 20)) });
    }
  }
  return out.sort((p, q) => q.score - p.score);
}

const loops = [];
for (const load of ['on', 'off']) {
  for (const R of cfg.targets[load]) {
    const best = candidates(R, cfg.segments[load], cfg.tolerance[load])[0];
    if (!best) { console.warn(`  ${load} ${R}: intet stykke krydser – sprunget over`); continue; }
    const y = resampleAlong(x, sr, t => R / rpmAt(t), best.t0, Math.round((best.t1 - best.t0) * sr));
    const cycle = 120 / R * sr;                         // én motorcyklus (2 omgange) i samples
    const cycles = Math.floor(y.length / (1 + cfg.fade) / cycle);
    const loopLen = Math.round(cycles * cycle);
    if (loopLen < cfg.minLoop * sr) { console.warn(`  ${load} ${R}: kun ${(y.length / sr).toFixed(2)} s stabilt – sprunget over`); continue; }
    const samples = makeSeamlessLoop(y, loopLen, Math.round(loopLen * cfg.fade));
    loops.push({ rpm: R, load, samples, from: best.t0, snr: best.snr });
  }
}

// ---- Normaliser (én fælles faktor, så de naturlige styrkeforskelle bevares) og saml i én fil ----
let peak = 0;
for (const l of loops) for (const v of l.samples) peak = Math.max(peak, Math.abs(v));
const gain = cfg.peak / peak;
const total = loops.reduce((s, l) => s + l.samples.length, 0);
const all = new Float32Array(total);
let at = 0;
const manifest = { sampleRate: sr, loops: [] };
console.log('load   rpm   kilde    længde  snr   niveau  målt tone   søm');
for (const l of loops) {
  for (let i = 0; i < l.samples.length; i++) all[at + i] = l.samples[i] * gain;
  const s = all.subarray(at, at + l.samples.length);
  // kontrol: tonehøjden i den færdige løkke (afspillet to gange) og springet ved sømmen
  const twice = new Float32Array(s.length * 2); twice.set(s); twice.set(s, s.length);
  const meas = trackFiring(twice, sr, { seedTime: s.length / sr, seedHz: l.rpm * cfg.firingPerRev / 60, hop: 0.02 });
  const devs = meas.map(p => toRpm(p.hz) / l.rpm - 1);
  const steps = []; for (let i = 1; i < s.length; i++) steps.push(Math.abs(s[i] - s[i - 1]));
  steps.sort((a, b) => a - b);
  const seam = Math.abs(s[0] - s[s.length - 1]) / steps[Math.floor(steps.length * 0.99)];
  const rms = Math.sqrt(s.reduce((q, v) => q + v * v, 0) / s.length);
  console.log(`${l.load.padEnd(4)} ${String(l.rpm).padStart(5)}  ${l.from.toFixed(2).padStart(6)} s  ${(s.length / sr).toFixed(3)} s  ${l.snr.toFixed(0).padStart(3)}  ${(20 * Math.log10(rms)).toFixed(1).padStart(6)} dB  ${(100 * Math.min(...devs)).toFixed(2)}…${(100 * Math.max(...devs)).toFixed(2)} %  ${seam.toFixed(2)}`);
  manifest.loops.push({ rpm: l.rpm, load: l.load, start: +(at / sr).toFixed(6), end: +((at + s.length) / sr).toFixed(6) });
  at += s.length;
}

mkdirSync(dirname(cfg.wavOut), { recursive: true });
mkdirSync(dirname(cfg.manifestOut), { recursive: true });
writeFileSync(cfg.wavOut, encodeWav(all, sr));
writeFileSync(cfg.manifestOut, JSON.stringify(manifest, null, 2) + '\n');
console.log(`${loops.length} løkker, ${(total / sr).toFixed(2)} s, ${(total * 2 / 1024).toFixed(0)} KB → ${cfg.wavOut}, ${cfg.manifestOut}`);
