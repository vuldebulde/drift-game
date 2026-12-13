import { describe, it, expect } from 'vitest';
import { createScorer, defaultMultiplier } from '../../src/game/scoring.js';

const DT = 0.005;
const drift = { speedKmh: 60, driftAngleDeg: 45, impactSpeed: 0 };
const straight = { speedKmh: 60, driftAngleDeg: 0, impactSpeed: 0 };

/** Kører `seconds` med samme input og samler alle events. */
function run(scorer, seconds, input) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) events.push(...scorer.update(DT, input));
  return events;
}
const one = () => 1;

describe('scoring', () => {
  it('gives no points below 20 km/h, below 10° or beyond 110°', () => {
    for (const input of [
      { speedKmh: 19, driftAngleDeg: 45, impactSpeed: 0 },
      { speedKmh: 60, driftAngleDeg: 9, impactSpeed: 0 },
      { speedKmh: 60, driftAngleDeg: -120, impactSpeed: 0 },
    ]) {
      const s = createScorer({ multiplierForComboTime: one });
      expect(run(s, 1, input)).toEqual([]);
      expect(s.state.comboPoints).toBe(0);
    }
  });

  it('45° at 60 km/h for 1 s with multiplier 1 gives 400 points', () => {
    const s = createScorer({ multiplierForComboTime: one });
    const events = run(s, 1, drift);
    expect(events).toEqual([{ type: 'start', points: 0 }]);
    expect(s.state.comboPoints).toBeGreaterThan(396);
    expect(s.state.comboPoints).toBeLessThan(404);
  });

  it('a drift to the right scores the same as one to the left', () => {
    const l = createScorer({ multiplierForComboTime: one }), r = createScorer({ multiplierForComboTime: one });
    run(l, 1, drift);
    run(r, 1, { ...drift, driftAngleDeg: -45 });
    expect(r.state.comboPoints).toBeCloseTo(l.state.comboPoints, 9);
  });

  it('banks once after 1.5 s without drifting', () => {
    const s = createScorer({ multiplierForComboTime: one });
    run(s, 1, drift);
    const pts = Math.round(s.state.comboPoints);
    const early = run(s, 1.4, straight);
    expect(early).toEqual([]);
    expect(s.state.idleTime).toBeCloseTo(1.4, 6);
    const events = run(s, 1.6, straight);
    expect(events).toEqual([{ type: 'bank', points: pts }]);
    expect(s.state.totalPoints).toBe(pts);
    expect(s.state.lastBank).toBe(pts);
    expect(s.state.comboPoints).toBe(0);
  });

  it('a hard crash loses the combo: no points, no money', () => {
    const s = createScorer({ multiplierForComboTime: one });
    run(s, 1, drift);
    const events = s.update(DT, { ...drift, impactSpeed: 5 });
    expect(events).toHaveLength(1);
    expect(events[0].type).toBe('lost');
    expect(events[0].points).toBeGreaterThan(390);
    expect(s.state.comboPoints).toBe(0);
    expect(run(s, 3, straight)).toEqual([]);
    expect(s.state.money).toBe(0);
    expect(s.state.totalPoints).toBe(0);
  });

  it('a light touch (≤ 4 m/s) keeps the combo', () => {
    const s = createScorer({ multiplierForComboTime: one });
    run(s, 1, drift);
    expect(s.update(DT, { ...drift, impactSpeed: 4 })).toEqual([]);
    expect(s.state.comboPoints).toBeGreaterThan(390);
  });

  it('1234 banked points give 123 money, and the 4 left over count at the next bank', () => {
    const s = createScorer({ multiplierForComboTime: one, pointsPerMoney: 10 });
    run(s, 1234 / 400, drift);                // 400 point/s
    run(s, 2, straight);
    expect(s.state.lastBank).toBe(1234);
    expect(s.state.money).toBe(123);
    run(s, 6 / 400, drift);                   // 6 point mere: 6 + 4 = 10 → 1 penge
    run(s, 2, straight);
    expect(s.state.lastBank).toBe(6);
    expect(s.state.money).toBe(124);
    expect(s.state.totalPoints).toBe(1240);
  });

  it('the multiplier follows multiplierForComboTime and points scale with it', () => {
    const s = createScorer({ multiplierForComboTime: t => 1 + t });
    run(s, 2, drift);
    expect(s.state.comboTime).toBeCloseTo(2, 6);
    expect(s.state.multiplier).toBeCloseTo(3, 2);
    // ∫ 400·(1 + t) dt fra 0 til 2 = 400·(2 + 2) = 1600
    expect(s.state.comboPoints).toBeGreaterThan(1580);
    expect(s.state.comboPoints).toBeLessThan(1620);
  });

  it('the combo clock keeps running through short straight bits between drifts', () => {
    const s = createScorer({ multiplierForComboTime: one });
    run(s, 1, drift); run(s, 1, straight); run(s, 1, drift);
    expect(s.state.comboTime).toBeCloseTo(3, 6);
    expect(s.state.idleTime).toBe(0);
  });
});

describe('defaultMultiplier', () => {
  it('starts at 1, adds 0.5 every 2 s and stops at 5', () => {
    expect(defaultMultiplier(0)).toBe(1);
    expect(defaultMultiplier(1.9)).toBe(1);
    expect(defaultMultiplier(2)).toBe(1.5);
    expect(defaultMultiplier(10)).toBe(3.5);
    expect(defaultMultiplier(100)).toBe(5);
  });
});
