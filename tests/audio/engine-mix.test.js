import { describe, it, expect } from 'vitest';
import { engineMix, engineLevel } from '../../src/audio/engine-mix.js';

const LOOPS = [
  { rpm: 2000, load: 'on' }, { rpm: 4000, load: 'on' }, { rpm: 6000, load: 'on' },
  { rpm: 3000, load: 'off' }, { rpm: 6000, load: 'off' },
];
const power = mix => mix.reduce((s, m) => s + m.gain * m.gain, 0);

describe('engineMix', () => {
  it('plays only the matching loop at its own speed when rpm hits it on full throttle', () => {
    const mix = engineMix(4000, 1, LOOPS);
    expect(mix.map(m => m.gain)).toEqual([0, 1, 0, 0, 0]);
    expect(mix[1].rate).toBe(1);
  });

  it('shares the sound equally between two loops halfway between them (on a log scale)', () => {
    const mix = engineMix(Math.sqrt(4000 * 6000), 1, LOOPS);
    expect(mix[1].gain).toBeCloseTo(Math.SQRT1_2, 6);
    expect(mix[2].gain).toBeCloseTo(Math.SQRT1_2, 6);
    expect(mix[0].gain).toBe(0);
  });

  it('pitches each loop by rpm / loop rpm', () => {
    const mix = engineMix(4800, 1, LOOPS);
    expect(mix[1].rate).toBeCloseTo(1.2, 9);
    expect(mix[2].rate).toBeCloseTo(0.8, 9);
    expect(mix[4].rate).toBeCloseTo(0.8, 9);
  });

  it('uses only the off-throttle loops when the throttle is closed', () => {
    const mix = engineMix(4500, 0, LOOPS);
    expect(mix.slice(0, 3).every(m => m.gain === 0)).toBe(true);
    expect(mix[3].gain).toBeGreaterThan(0);
    expect(mix[4].gain).toBeGreaterThan(0);
  });

  it('keeps the total power at 1 for any rpm and throttle, so the engine never dips or swells in a crossfade', () => {
    for (let rpm = 300; rpm <= 9000; rpm += 170) {
      for (let load = 0; load <= 1.0001; load += 0.1) expect(power(engineMix(rpm, load, LOOPS))).toBeCloseTo(1, 9);
    }
  });

  it('holds the lowest loop below the range, but never slows it below minRate', () => {
    const mix = engineMix(800, 1, LOOPS);
    expect(mix[0].gain).toBe(1);
    expect(mix[0].rate).toBe(0.5);                     // 800 / 2000 = 0,4 → holdes på 0,5
    expect(engineMix(800, 1, LOOPS, { minRate: 0.3 })[0].rate).toBeCloseTo(0.4, 9);
  });

  it('pitches the top loop up above the range', () => {
    const mix = engineMix(7200, 1, LOOPS);
    expect(mix[2].gain).toBe(1);
    expect(mix[2].rate).toBeCloseTo(1.2, 9);
  });

  it('gives all the sound to the other set when one set has no loops', () => {
    const onlyOn = LOOPS.filter(l => l.load === 'on');
    expect(power(engineMix(3000, 0, onlyOn))).toBeCloseTo(1, 9);
    expect(power(engineMix(3000, 0.4, onlyOn))).toBeCloseTo(1, 9);
  });

  it('treats throttle outside 0..1 as the nearest end', () => {
    expect(engineMix(4000, 1.7, LOOPS)).toEqual(engineMix(4000, 1, LOOPS));
    expect(engineMix(4000, -0.2, LOOPS)).toEqual(engineMix(4000, 0, LOOPS));
  });
});

describe('engineLevel', () => {
  it('is full at the top loop\'s rpm on full throttle', () => {
    expect(engineLevel(6000, 1, LOOPS)).toBe(1);
  });

  it('is quieter off the throttle, by offLevel', () => {
    expect(engineLevel(6000, 0, LOOPS)).toBeCloseTo(0.6, 9);
    expect(engineLevel(6000, 0, LOOPS, { offLevel: 0.4 })).toBeCloseTo(0.4, 9);
  });

  it('is quieter at low rpm, but never below the floor (an idling engine is still heard)', () => {
    expect(engineLevel(3000, 1, LOOPS)).toBeCloseTo(Math.sqrt(0.5), 9);
    expect(engineLevel(800, 1, LOOPS)).toBeCloseTo(Math.sqrt(0.3), 9);
    expect(engineLevel(0, 1, LOOPS)).toBeCloseTo(Math.sqrt(0.3), 9);
  });

  it('rises steadily with rpm and with throttle', () => {
    let prev = 0;
    for (let rpm = 500; rpm <= 8000; rpm += 250) {
      const v = engineLevel(rpm, 0.5, LOOPS);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
    expect(engineLevel(4000, 0.7, LOOPS)).toBeGreaterThan(engineLevel(4000, 0.3, LOOPS));
    expect(engineLevel(4000, 2, LOOPS)).toBe(engineLevel(4000, 1, LOOPS));
  });
});
