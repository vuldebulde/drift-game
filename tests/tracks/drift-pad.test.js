import { describe, it, expect } from 'vitest';
import { DRIFT_PAD } from '../../src/tracks/drift-pad.js';

function distToSegment(p, a, b) {
  const abx = b.x - a.x, abz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / (abx * abx + abz * abz)));
  return Math.hypot(p.x - (a.x + abx * t), p.z - (a.z + abz * t));
}

describe('DRIFT_PAD', () => {
  it('keeps all barriers within ±57 m', () => {
    expect(DRIFT_PAD.barriers.length).toBeGreaterThan(0);
    for (const { a, b } of DRIFT_PAD.barriers) {
      for (const p of [a, b]) {
        expect(Math.abs(p.x)).toBeLessThanOrEqual(57);
        expect(Math.abs(p.z)).toBeLessThanOrEqual(57);
      }
    }
  });

  it('spawns at least 3 m from every barrier and pole', () => {
    const s = DRIFT_PAD.spawn;
    for (const w of DRIFT_PAD.barriers) expect(distToSegment(s, w.a, w.b) - w.radius).toBeGreaterThanOrEqual(3);
    for (const p of DRIFT_PAD.poles) expect(Math.hypot(s.x - p.x, s.z - p.z) - p.radius).toBeGreaterThanOrEqual(3);
  });

  it('has a 15 m drift circle and six lamps', () => {
    expect(DRIFT_PAD.markings.circle.r).toBe(15);
    expect(DRIFT_PAD.lamps).toHaveLength(6);
  });
});
