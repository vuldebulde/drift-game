import { describe, it, expect } from 'vitest';
import { decodeWav, encodeWav } from '../../scripts/engine-sound/wav.js';
import { resampleAlong, makeSeamlessLoop, trackFiring } from '../../scripts/engine-sound/dsp.js';

// ---- Hjælpere ----
function wavBytes({ sampleRate, bits, channels, frames, extraChunk = false }) {
  const bps = bits / 8, dataLen = frames.length * channels * bps;
  const chunks = [];
  const fmt = new DataView(new ArrayBuffer(24));
  fmt.setUint32(0, 0x20746d66, true);                 // 'fmt '
  fmt.setUint32(4, 16, true);
  fmt.setUint16(8, 1, true);                           // PCM
  fmt.setUint16(10, channels, true);
  fmt.setUint32(12, sampleRate, true);
  fmt.setUint32(16, sampleRate * channels * bps, true);
  fmt.setUint16(20, channels * bps, true);
  fmt.setUint16(22, bits, true);
  chunks.push(new Uint8Array(fmt.buffer));
  if (extraChunk) {                                    // en ukendt blok (fx LIST) skal springes over
    const list = new DataView(new ArrayBuffer(8 + 5 + 1));
    list.setUint32(0, 0x5453494c, true);              // 'LIST'
    list.setUint32(4, 5, true);                        // ulige længde → ét fyld-byte
    chunks.push(new Uint8Array(list.buffer));
  }
  const data = new DataView(new ArrayBuffer(8 + dataLen));
  data.setUint32(0, 0x61746164, true);                // 'data'
  data.setUint32(4, dataLen, true);
  let o = 8;
  for (const frame of frames) for (const v of frame) {
    const max = 2 ** (bits - 1);
    const n = Math.round(v * max);
    if (bits === 16) data.setInt16(o, n, true);
    else { data.setUint8(o, n & 255); data.setUint8(o + 1, (n >> 8) & 255); data.setInt8(o + 2, n >> 16); }
    o += bps;
  }
  chunks.push(new Uint8Array(data.buffer));
  const body = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(12 + body);
  const head = new DataView(out.buffer);
  head.setUint32(0, 0x46464952, true);                // 'RIFF'
  head.setUint32(4, 4 + body, true);
  head.setUint32(8, 0x45564157, true);                // 'WAVE'
  let p = 12;
  for (const c of chunks) { out.set(c, p); p += c.length; }
  return out;
}

// Frekvens ud fra nulgennemgange (opadgående) mellem sample a og b.
function zeroCrossHz(x, sr, a, b) {
  let first = -1, last = -1, count = 0;
  for (let i = a + 1; i < b; i++) {
    if (x[i - 1] < 0 && x[i] >= 0) {
      const at = i - 1 + x[i - 1] / (x[i - 1] - x[i]);
      if (first < 0) first = at; else count++;
      last = at;
    }
  }
  return count / ((last - first) / sr);
}

describe('wav', () => {
  it('round-trips 16-bit mono PCM within one quantisation step', () => {
    const x = Float32Array.from({ length: 1000 }, (_, i) => 0.8 * Math.sin(i / 7));
    const back = decodeWav(encodeWav(x, 48000));
    expect(back.sampleRate).toBe(48000);
    expect(back.channels).toHaveLength(1);
    expect(back.channels[0]).toHaveLength(1000);
    for (let i = 0; i < x.length; i++) expect(Math.abs(back.channels[0][i] - x[i])).toBeLessThan(1 / 32768 + 1e-7);
  });

  it('reads 24-bit stereo files and skips chunks it does not know', () => {
    const frames = [[0.5, -0.25], [-1, 0.125], [0, 0.75]];
    const w = decodeWav(wavBytes({ sampleRate: 96000, bits: 24, channels: 2, frames, extraChunk: true }));
    expect(w.sampleRate).toBe(96000);
    expect(w.channels).toHaveLength(2);
    expect(Array.from(w.channels[0])).toEqual([0.5, -1, 0]);
    expect(Array.from(w.channels[1])).toEqual([-0.25, 0.125, 0.75]);
  });

  it('clips samples outside -1..1 instead of wrapping around', () => {
    const back = decodeWav(encodeWav(Float32Array.from([1.7, -3]), 8000)).channels[0];
    expect(back[0]).toBeCloseTo(32767 / 32768, 6);
    expect(back[1]).toBe(-1);
  });

  it('refuses a file that is not a PCM WAV', () => {
    expect(() => decodeWav(new Uint8Array(64))).toThrow(/WAV/);
  });
});

describe('resampleAlong', () => {
  it('copies the input when the read rate is 1', () => {
    const x = Float32Array.from({ length: 4000 }, (_, i) => Math.sin(i / 9) * 0.5 + Math.sin(i / 2.3) * 0.2);
    const y = resampleAlong(x, 8000, () => 1, 1000 / 8000, 2000);
    expect(y).toHaveLength(2000);
    for (let j = 0; j < 2000; j += 37) expect(y[j]).toBeCloseTo(x[1000 + j], 3);
  });

  it('turns a rising tone into a steady one when the rate follows the pitch', () => {
    // 200 → 300 Hz over 2 s; reading at 250/f(t) makes it a steady 250 Hz tone
    const sr = 16000, f = t => 200 + 50 * t;
    const x = new Float32Array(2 * sr);
    let phase = 0;
    for (let i = 0; i < x.length; i++) { x[i] = Math.sin(phase); phase += 2 * Math.PI * f(i / sr) / sr; }
    const y = resampleAlong(x, sr, t => 250 / f(t), 0.1, Math.round(1.6 * sr));
    const early = zeroCrossHz(y, sr, 0, Math.round(0.4 * sr));
    const late = zeroCrossHz(y, sr, Math.round(1.2 * sr), y.length);
    expect(Math.abs(early / 250 - 1)).toBeLessThan(0.004);
    expect(Math.abs(late / 250 - 1)).toBeLessThan(0.004);
  });

  it('stops at the end of the input instead of reading past it', () => {
    const x = new Float32Array(1000).fill(0.5);
    const y = resampleAlong(x, 1000, () => 2, 0.5, 600);
    expect(y.length).toBeLessThanOrEqual(250);
  });
});

describe('makeSeamlessLoop', () => {
  it('leaves a signal alone when the loop holds whole periods of it', () => {
    const period = 50, seg = Float32Array.from({ length: 700 }, (_, i) => Math.sin(2 * Math.PI * i / period));
    const loop = makeSeamlessLoop(seg, 500, 150);
    expect(loop).toHaveLength(500);
    for (let i = 0; i < 500; i++) expect(loop[i]).toBeCloseTo(seg[i], 5);
  });

  it('joins the end to the start exactly where the recording itself continued', () => {
    const seg = Float32Array.from({ length: 900 }, (_, i) => Math.sin(i * 0.37) + Math.cos(i * 0.011));
    const loop = makeSeamlessLoop(seg, 600, 200);
    expect(loop[599]).toBe(seg[599]);                  // sidste sample i løkken …
    expect(loop[0]).toBeCloseTo(seg[600], 6);          // … efterfølges af den sample, der kom efter i optagelsen
    expect(loop[300]).toBe(seg[300]);                  // efter overtoningen er det optagelsen selv
  });

  it('needs the fade material after the loop', () => {
    expect(() => makeSeamlessLoop(new Float32Array(700), 600, 200)).toThrow(/600 \+ 200/);
  });
});

describe('trackFiring', () => {
  it('follows the strongest harmonic series of a rising engine-like tone', () => {
    // grundtone 150 → 270 Hz på 3 s med overtoner og støj (som en motor, der trækker op)
    const sr = 16000, F = t => 150 + 40 * t;
    const x = new Float32Array(3 * sr);
    let phase = 0, seed = 1;
    const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
    for (let i = 0; i < x.length; i++) {
      x[i] = Math.sin(phase) + 0.5 * Math.sin(2 * phase + 1) + 0.3 * Math.sin(3 * phase + 2) + 0.3 * noise();
      phase += 2 * Math.PI * F(i / sr) / sr;
    }
    const track = trackFiring(x, sr, { seedTime: 1.5, seedHz: 211, hop: 0.02 });
    expect(track.length).toBeGreaterThan(100);
    for (let i = 1; i < track.length; i++) expect(track[i].t).toBeGreaterThan(track[i - 1].t);
    for (const p of track.filter(p => p.t > 0.2 && p.t < 2.8)) {
      expect(Math.abs(p.hz / F(p.t) - 1)).toBeLessThan(0.005);
      expect(p.snr).toBeGreaterThan(6);                // tonen står tydeligt over støjen ved siden af
    }
  });
});
