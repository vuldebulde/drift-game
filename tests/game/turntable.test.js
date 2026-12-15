import { describe, it, expect } from 'vitest';
import { createTurntable } from '../../src/game/turntable.js';

/** Kører drejeskiven i `seconds` sekunder i billeder på 1/60 s, som i spillet. */
function run(t, seconds) {
  for (let i = 0; i < Math.round(seconds * 60); i++) t.update(1 / 60);
}

describe('createTurntable', () => {
  it('turntable: turns slowly by itself, follows a drag, and waits before turning by itself again', () => {
    const t = createTurntable({ autoSpeed: 0.3, resumeAfter: 2 });
    const start = t.yaw;
    run(t, 1);
    expect(t.yaw).toBeCloseTo(start + 0.3, 6);       // drejer af sig selv fra start

    const before = t.yaw;
    t.drag(100);
    expect(t.yaw).toBeGreaterThan(before);           // træk mod højre drejer den
    t.drag(-100);
    expect(t.yaw).toBeCloseTo(before, 6);            // og tilbage igen
    run(t, 1);
    expect(t.yaw).toBeCloseTo(before, 6);            // står stille, mens man holder fast

    t.release();
    run(t, 1.5);
    expect(t.yaw).toBeCloseTo(before, 6);            // venter 2 s efter at man slipper …
    run(t, 1);
    expect(t.yaw).toBeGreaterThan(before + 0.1);     // … og drejer så videre
  });

  it('turntable: a long time in one frame (a hidden tab) does not jump far', () => {
    const t = createTurntable({ autoSpeed: 0.3, resumeAfter: 2 });
    const start = t.yaw;
    t.update(60);
    expect(t.yaw - start).toBeLessThanOrEqual(0.3 * 0.1 + 1e-9);
  });
});
