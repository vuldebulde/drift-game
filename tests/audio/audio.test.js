import { describe, it, expect } from 'vitest';
import { createAudio } from '../../src/audio/audio.js';

// ---- Falsk Web Audio: registrerer noder, forbindelser og de mål, parametrene glider mod ----
function param(value = 0) {
  return {
    value, target: value,
    setTargetAtTime(v) { this.target = v; },
    setValueAtTime(v) { this.value = this.target = v; },
  };
}
function fakeAudio() {
  const made = { contexts: 0, ctx: null };
  class FakeContext {
    constructor() {
      made.contexts++;
      made.ctx = this;
      this.currentTime = 0;
      this.sampleRate = 48000;
      this.state = 'suspended';
      this.destination = { kind: 'destination' };
      this.nodes = [];
    }
    node(kind, extra) {
      const n = { kind, outputs: [], connect(to) { this.outputs.push(to); return to; }, start() { this.started = true; }, stop() { this.stopped = true; }, disconnect() { this.disconnected = true; }, ...extra };
      this.nodes.push(n);
      return n;
    }
    createOscillator() { return this.node('osc', { type: 'sine', frequency: param(440), detune: param(0) }); }
    createGain() { return this.node('gain', { gain: param(1) }); }
    createBiquadFilter() { return this.node('filter', { type: 'lowpass', frequency: param(350), Q: param(1) }); }
    createBufferSource() {
      return this.node('source', { buffer: null, loop: false, loopStart: 0, loopEnd: 0, playbackRate: param(1), start(when = 0, offset = 0) { this.started = true; this.offset = offset; } });
    }
    createBuffer(ch, length) { const data = new Float32Array(length); return { length, getChannelData: () => data }; }
    resume() { this.state = 'running'; return Promise.resolve(); }
    decodeAudioData(bytes) { made.decoded.push(bytes); return Promise.resolve({ kind: 'decoded', from: bytes }); }
  }
  made.decoded = [];
  return { made, Ctor: FakeContext };
}
// Falsk fetch: husker hvad der blev hentet; fail = true giver en netværksfejl, status = 404 et svar uden ok
function fakeFetch({ fail = false, status = 200 } = {}) {
  const calls = [];
  const fetchImpl = url => {
    calls.push(url);
    if (fail) return Promise.reject(new Error('offline'));
    return Promise.resolve({ ok: status === 200, status, arrayBuffer: () => Promise.resolve({ bytesOf: url }) });
  };
  return { calls, fetchImpl };
}
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setTimeout(r, 0)); };
const SOUND = {
  url: '/assets/sounds/test/engine.wav',
  loops: [
    { rpm: 3000, load: 'on', start: 0, end: 0.5 },
    { rpm: 6000, load: 'on', start: 0.5, end: 0.9 },
    { rpm: 4000, load: 'off', start: 0.9, end: 1.2 },
  ],
};
const loopSources = ctx => ctx.nodes.filter(n => n.kind === 'source' && n.buffer?.kind === 'decoded');
const master = ctx => ctx.nodes.find(n => n.kind === 'gain' && n.outputs.includes(ctx.destination));
const engineOsc = ctx => ctx.nodes.filter(n => n.kind === 'osc' && n.type === 'sawtooth');
const squealGain = ctx => {
  const band = ctx.nodes.find(n => n.kind === 'filter' && n.type === 'bandpass');
  return band.outputs.find(o => o.kind === 'gain');
};
const drive = { rpm: 3000, throttle: 0, tireSlip: 0, speed: 10 };

describe('createAudio', () => {
  it('creates no AudioContext before start() (the browser only allows sound after a key press)', () => {
    const { made, Ctor } = fakeAudio();
    const audio = createAudio({ AudioContextCtor: Ctor });
    audio.update(drive);
    audio.setMuted(false);
    expect(made.contexts).toBe(0);
    expect(audio.started).toBe(false);
    audio.start();
    audio.start();
    expect(made.contexts).toBe(1);
    expect(audio.started).toBe(true);
    expect(made.ctx.state).toBe('running');
  });

  it('runs the engine at the firing frequency of a 4-cylinder: 6000 rpm → 200 Hz', () => {
    const { made, Ctor } = fakeAudio();
    const audio = createAudio({ AudioContextCtor: Ctor });
    audio.start();
    audio.update({ ...drive, rpm: 6000 });
    expect(engineOsc(made.ctx).map(o => o.frequency.target)).toContain(200);
  });

  it('opens the engine filter with the throttle', () => {
    const { made, Ctor } = fakeAudio();
    const audio = createAudio({ AudioContextCtor: Ctor });
    audio.start();
    const low = made.ctx.nodes.find(n => n.kind === 'filter' && n.type === 'lowpass');
    audio.update({ ...drive, throttle: 0 });
    const closed = low.frequency.target;
    audio.update({ ...drive, throttle: 1 });
    expect(low.frequency.target).toBeGreaterThan(closed * 2);
  });

  it('squeals the tyres in proportion to the slip, silent when gripping', () => {
    const { made, Ctor } = fakeAudio();
    const audio = createAudio({ AudioContextCtor: Ctor });
    audio.start();
    const band = made.ctx.nodes.find(n => n.kind === 'filter' && n.type === 'bandpass');
    expect(band.frequency.value).toBeGreaterThan(900);
    expect(band.frequency.value).toBeLessThan(1300);
    audio.update({ ...drive, tireSlip: 0 });
    expect(squealGain(made.ctx).gain.target).toBe(0);
    audio.update({ ...drive, tireSlip: 0.5 });
    const half = squealGain(made.ctx).gain.target;
    audio.update({ ...drive, tireSlip: 1 });
    expect(half).toBeGreaterThan(0);
    expect(squealGain(made.ctx).gain.target).toBeGreaterThan(half);
  });

  it('setMuted(true) turns the master volume towards 0, and back on again', () => {
    const { made, Ctor } = fakeAudio();
    const audio = createAudio({ AudioContextCtor: Ctor });
    audio.start();
    audio.setMuted(true);
    expect(master(made.ctx).gain.target).toBe(0);
    audio.setMuted(false);
    expect(master(made.ctx).gain.target).toBeGreaterThan(0);
  });

  it('stays silent when sound was switched off before the first key press', () => {
    const { made, Ctor } = fakeAudio();
    const audio = createAudio({ AudioContextCtor: Ctor });
    audio.setMuted(true);
    audio.start();
    expect(master(made.ctx).gain.value).toBe(0);
    expect(master(made.ctx).gain.target).toBe(0);
  });

  it('is a quiet no-op in a browser without Web Audio', () => {
    const audio = createAudio({ AudioContextCtor: undefined });
    expect(() => { audio.start(); audio.update(drive); audio.setMuted(true); }).not.toThrow();
    expect(audio.started).toBe(false);
  });
});

describe('createAudio with a recorded engine', () => {
  it('fetches the recording right away, but decodes it only after start()', async () => {
    const { made, Ctor } = fakeAudio();
    const { calls, fetchImpl } = fakeFetch();
    const audio = createAudio({ AudioContextCtor: Ctor, engineSound: SOUND, fetchImpl });
    expect(calls).toEqual([SOUND.url]);
    await flush();
    expect(made.decoded).toHaveLength(0);
    audio.start();
    await flush();
    expect(made.decoded).toEqual([{ bytesOf: SOUND.url }]);
  });

  it('plays every loop on repeat from its own stretch of the file, and no synthesized engine', async () => {
    const { made, Ctor } = fakeAudio();
    const audio = createAudio({ AudioContextCtor: Ctor, engineSound: SOUND, fetchImpl: fakeFetch().fetchImpl });
    audio.start();
    await flush();
    const sources = loopSources(made.ctx);
    expect(sources).toHaveLength(3);
    sources.forEach((src, i) => {
      expect(src.loop).toBe(true);
      expect(src.loopStart).toBe(SOUND.loops[i].start);
      expect(src.loopEnd).toBe(SOUND.loops[i].end);
      expect(src.started).toBe(true);
      expect(src.offset).toBe(SOUND.loops[i].start);
    });
    expect(engineOsc(made.ctx)).toHaveLength(0);
  });

  it('follows rpm and throttle with each loop\'s speed and volume', async () => {
    const { made, Ctor } = fakeAudio();
    const audio = createAudio({ AudioContextCtor: Ctor, engineSound: SOUND, fetchImpl: fakeFetch().fetchImpl });
    audio.start();
    await flush();
    const [on3000, on6000, off4000] = loopSources(made.ctx);
    const gain = src => src.outputs[0].gain.target;
    audio.update({ ...drive, rpm: 6000, throttle: 1 });
    expect(on6000.playbackRate.target).toBe(1);
    expect(on3000.playbackRate.target).toBe(2);
    expect(gain(on6000)).toBeGreaterThan(0);
    expect(gain(on3000)).toBe(0);
    expect(gain(off4000)).toBe(0);
    audio.update({ ...drive, rpm: 4000, throttle: 0 });
    expect(off4000.playbackRate.target).toBe(1);
    expect(gain(off4000)).toBeGreaterThan(0);
    expect(gain(on6000)).toBe(0);
  });

  it('is quieter idling off the throttle than pulling hard at high rpm', async () => {
    const { made, Ctor } = fakeAudio();
    const audio = createAudio({ AudioContextCtor: Ctor, engineSound: SOUND, fetchImpl: fakeFetch().fetchImpl });
    audio.start();
    await flush();
    const bus = loopSources(made.ctx)[0].outputs[0].outputs[0];
    audio.update({ ...drive, rpm: 800, throttle: 0 });
    const idle = bus.gain.target;
    audio.update({ ...drive, rpm: 6000, throttle: 1 });
    expect(bus.gain.target).toBeGreaterThan(idle * 2.5);
  });

  it('starts the loops at the rpm the car already has when the recording finishes decoding', async () => {
    const { made, Ctor } = fakeAudio();
    const audio = createAudio({ AudioContextCtor: Ctor, engineSound: SOUND, fetchImpl: fakeFetch().fetchImpl });
    audio.start();
    expect(() => audio.update({ ...drive, rpm: 6000, throttle: 1, tireSlip: 1 })).not.toThrow();
    expect(squealGain(made.ctx).gain.target).toBeGreaterThan(0);   // dækkene hviner, mens motoren indlæses
    await flush();
    const [, on6000] = loopSources(made.ctx);
    expect(on6000.playbackRate.target).toBe(1);
    expect(on6000.outputs[0].gain.target).toBeGreaterThan(0);
  });

  it.each([['the network fails', { fail: true }], ['the file is missing', { status: 404 }]])(
    'falls back to the synthesized engine when %s',
    async (_, opts) => {
      const { made, Ctor } = fakeAudio();
      const audio = createAudio({ AudioContextCtor: Ctor, engineSound: SOUND, fetchImpl: fakeFetch(opts).fetchImpl, warn: () => {} });
      audio.start();
      await flush();
      expect(loopSources(made.ctx)).toHaveLength(0);
      audio.update({ ...drive, rpm: 6000 });
      expect(engineOsc(made.ctx).map(o => o.frequency.target)).toContain(200);
    },
  );
});

describe('createAudio: changing car', () => {
  it('stops the old engine and starts the new one when the engine sound changes after start', async () => {
    const { made, Ctor } = fakeAudio();
    const { fetchImpl, calls } = fakeFetch();
    const audio = createAudio({ AudioContextCtor: Ctor, engineSound: SOUND, fetchImpl });
    audio.start();
    await flush();
    const recorded = loopSources(made.ctx);
    expect(recorded).toHaveLength(3);

    audio.setEngineSound(null);                       // fx AE86'en uden optagelse: syntesen
    expect(recorded.every(src => src.stopped)).toBe(true);
    const synth = engineOsc(made.ctx);
    expect(synth.length).toBeGreaterThan(0);
    expect(synth.every(o => !o.stopped)).toBe(true);

    audio.setEngineSound(SOUND);                      // tilbage til Supraen
    await flush();
    expect(synth.every(o => o.stopped)).toBe(true);
    expect(calls).toEqual([SOUND.url, SOUND.url]);
    expect(loopSources(made.ctx).filter(src => !src.stopped)).toHaveLength(3);
  });

  it('does not play a recording that finishes decoding after the car was changed again', async () => {
    const { made, Ctor } = fakeAudio();
    const { fetchImpl } = fakeFetch();
    const audio = createAudio({ AudioContextCtor: Ctor, engineSound: null, fetchImpl });
    audio.start();
    audio.setEngineSound(SOUND);
    audio.setEngineSound(null);
    await flush();
    expect(loopSources(made.ctx)).toHaveLength(0);
    expect(engineOsc(made.ctx).filter(o => !o.stopped).length).toBeGreaterThan(0);
  });

  it('only remembers a new engine sound before start, and builds just that one', async () => {
    const { made, Ctor } = fakeAudio();
    const { fetchImpl, calls } = fakeFetch();
    const audio = createAudio({ AudioContextCtor: Ctor, engineSound: null, fetchImpl });
    audio.setEngineSound(SOUND);
    expect(made.contexts).toBe(0);
    expect(calls).toEqual([SOUND.url]);
    audio.start();
    await flush();
    expect(loopSources(made.ctx)).toHaveLength(3);
    expect(engineOsc(made.ctx)).toHaveLength(0);
  });
});
