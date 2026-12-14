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
      const n = { kind, outputs: [], connect(to) { this.outputs.push(to); return to; }, start() { this.started = true; }, ...extra };
      this.nodes.push(n);
      return n;
    }
    createOscillator() { return this.node('osc', { type: 'sine', frequency: param(440), detune: param(0) }); }
    createGain() { return this.node('gain', { gain: param(1) }); }
    createBiquadFilter() { return this.node('filter', { type: 'lowpass', frequency: param(350), Q: param(1) }); }
    createBufferSource() { return this.node('source', { buffer: null, loop: false, playbackRate: param(1) }); }
    createBuffer(ch, length) { const data = new Float32Array(length); return { length, getChannelData: () => data }; }
    resume() { this.state = 'running'; return Promise.resolve(); }
  }
  return { made, Ctor: FakeContext };
}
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
