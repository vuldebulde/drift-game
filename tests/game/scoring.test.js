import { describe, it, expect } from 'vitest';
import { createScorer, multiplierFor, MAX_MULTIPLIER } from '../../src/game/scoring.js';

const DT = 0.005;
const at = (driftAngleDeg, o = {}) => ({ speedKmh: 60, driftAngleDeg, impactSpeed: 0, impactRear: false, ...o });
const drift = at(45);
const straight = at(0);

/** Kører `seconds` med samme input (eller en funktion af tiden) og samler alle events. */
function run(scorer, seconds, input) {
  const events = [];
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    for (const e of scorer.update(DT, typeof input === 'function' ? input(i * DT) : input)) events.push({ ...e });
  }
  return events;
}
const tricks = (events, name) => events.filter(e => e.type === 'trick' && (!name || e.name === name));

describe('base points', () => {
  it('gives no points below 20 km/h, below 10° or beyond 110°', () => {
    for (const input of [at(45, { speedKmh: 19 }), at(9), at(-120)]) {
      const s = createScorer();
      expect(run(s, 1, input)).toEqual([]);
      expect(s.state.comboPoints).toBe(0);
    }
  });

  it('45° at 60 km/h for 1 s at ×1 gives 400 points', () => {
    const s = createScorer();
    expect(run(s, 1, drift)).toEqual([{ type: 'start', points: 0 }]);
    expect(s.state.comboPoints).toBeGreaterThan(396);
    expect(s.state.comboPoints).toBeLessThan(404);
  });

  it('a drift to the right scores the same as one to the left', () => {
    const l = createScorer(), r = createScorer();
    run(l, 1, drift); run(r, 1, at(-45));
    expect(r.state.comboPoints).toBeCloseTo(l.state.comboPoints, 9);
  });
});

describe('banking and losing', () => {
  it('banks once after 1.5 s without drifting', () => {
    const s = createScorer();
    run(s, 1, drift);
    const pts = Math.round(s.state.comboPoints);
    expect(run(s, 1.4, straight)).toEqual([]);
    expect(s.state.idleTime).toBeCloseTo(1.4, 6);
    expect(run(s, 1.6, straight)).toEqual([{ type: 'bank', points: pts }]);
    expect(s.state.totalPoints).toBe(pts);
    expect(s.state.lastBank).toBe(pts);
    expect(s.state.comboPoints).toBe(0);
  });

  it('brushing a wall keeps the combo: a glancing 6 m/s touch with the nose is not a crash', () => {
    const s = createScorer();
    run(s, 1, drift);
    const events = [...s.update(DT, at(45, { impactSpeed: 6, impactRear: false }))].map(e => ({ ...e }));
    expect(events.filter(e => e.type === 'lost')).toHaveLength(0);
    expect(s.state.comboPoints).toBeGreaterThan(390);
  });

  it('a hard crash (> 10 m/s) loses the combo: no points, no money', () => {
    const s = createScorer();
    run(s, 1, drift);
    const events = s.update(DT, at(45, { impactSpeed: 11, impactRear: true }));
    expect(events).toHaveLength(1);
    expect(events[0].type).toBe('lost');
    expect(events[0].points).toBeGreaterThan(390);
    expect(run(s, 3, straight)).toEqual([]);
    expect(s.state.money).toBe(0);
    expect(s.state.totalPoints).toBe(0);
  });

  it('1234 banked points give 123 money, and the 4 left over count at the next bank', () => {
    const s = createScorer({ pointsPerMoney: 10 });
    run(s, 1234 / 400, drift);
    run(s, 2, straight);
    expect(s.state.lastBank).toBe(1234);
    expect(s.state.money).toBe(123);
    run(s, 6 / 400, drift);
    run(s, 2, straight);
    expect(s.state.money).toBe(124);
    expect(s.state.totalPoints).toBe(1240);
  });

  // Brugerens valg (2026-12-15): dobbelt så mange penge som i del 1, og priserne er også dobbelt så høje.
  it('pays $1 for every 5 points by default: 1234 points give 246 money', () => {
    const s = createScorer();
    run(s, 1234 / 400, drift);
    run(s, 2, straight);
    expect(s.state.lastBank).toBe(1234);
    expect(s.state.money).toBe(246);
  });
});

describe('multiplier', () => {
  it('climbs with the points earned in the combo: ×2 at 2,000, ×3 at 5,000, ×4 at 9,000, capped', () => {
    expect(multiplierFor(0)).toEqual({ value: 1, progress: 0 });
    expect(multiplierFor(1999).value).toBe(1);
    expect(multiplierFor(2000)).toEqual({ value: 2, progress: 0 });
    expect(multiplierFor(3500)).toEqual({ value: 2, progress: 0.5 });
    expect(multiplierFor(5000).value).toBe(3);
    expect(multiplierFor(9000).value).toBe(4);
    expect(multiplierFor(1e12)).toEqual({ value: MAX_MULTIPLIER, progress: 1 });
  });

  it('is slow at first, then each step comes quicker while the streak holds', () => {
    const s = createScorer();
    const reached = {};
    let t = 0;
    for (let i = 0; i < Math.round(30 / DT); i++) {
      t += DT;
      for (const e of s.update(DT, drift)) if (e.type === 'multiplier') reached[e.value] = t;
    }
    reached[1] = 0;
    const step = n => reached[n + 1] - reached[n];
    // Første trin er det langsomste, og anden halvdel af stigningen går hurtigere end første.
    for (let n = 2; n < 9; n++) expect(step(1)).toBeGreaterThan(step(n));
    expect(reached[9] - reached[5]).toBeLessThan(reached[5] - reached[1]);
    expect(s.state.multiplier).toBe(MAX_MULTIPLIER);
  });

  it('starts over at ×1 when the drift ends', () => {
    const s = createScorer();
    run(s, 8, drift);
    expect(s.state.multiplier).toBeGreaterThan(1);
    run(s, 2, straight);
    expect(s.state.multiplier).toBe(1);
    run(s, 0.5, drift);
    expect(s.state.multiplier).toBe(1);
  });

  it('banks a long streak for far more than the same time in short bits', () => {
    const long = createScorer(), short = createScorer();
    run(long, 20, drift); run(long, 2, straight);
    for (let k = 0; k < 4; k++) { run(short, 5, drift); run(short, 2, straight); }
    expect(long.state.totalPoints).toBeGreaterThan(2 * short.state.totalPoints);
  });
});

describe('tricks', () => {
  it('Big Angle: holding ≥ 60° for 1 s pays once, and a bigger angle pays more', () => {
    const at70 = createScorer(), at90 = createScorer(), at45 = createScorer();
    const e70 = tricks(run(at70, 2, at(70)), 'Big Angle');
    const e90 = tricks(run(at90, 2, at(-90)), 'Big Angle');
    expect(e70).toHaveLength(1);
    expect(e90).toHaveLength(1);
    expect(e90[0].points).toBeGreaterThan(e70[0].points);
    expect(tricks(run(at45, 2, drift), 'Big Angle')).toHaveLength(0);
  });

  it('Drift Change: switching sides without losing the drift pays, a quicker switch pays more', () => {
    const switchIn = gap => t => (t < 1.5 ? at(40) : t < 1.5 + gap ? at(0) : at(-40));
    const quick = tricks(run(createScorer(), 2.5, switchIn(0.2)), 'Drift Change');
    const slow = tricks(run(createScorer(), 3, switchIn(0.9)), 'Drift Change');
    expect(quick).toHaveLength(1);
    expect(slow).toHaveLength(1);
    expect(quick[0].points).toBeGreaterThan(slow[0].points);
    expect(tricks(run(createScorer(), 4, switchIn(1.6)), 'Drift Change')).toHaveLength(0);
  });

  it('Long Drift: every 5 s without a break pays, and each one pays more', () => {
    const s = createScorer();
    const e = tricks(run(s, 10.5, drift), 'Long Drift');
    expect(e).toHaveLength(2);
    expect(e[1].points).toBeGreaterThan(e[0].points);
    const broken = createScorer();
    const parts = t => ((t % 4) < 3.4 ? drift : straight);     // pause på 0,6 s hvert 4. sekund
    expect(tricks(run(broken, 12, parts), 'Long Drift')).toHaveLength(0);
  });

  it('Wall Tap: a light touch with the rear while drifting pays, more at a bigger angle', () => {
    const tap = (angle, o = {}) => {
      const s = createScorer();
      run(s, 0.5, at(angle));
      return tricks([...s.update(DT, at(angle, { impactSpeed: 2, impactRear: true, ...o }))].map(e => ({ ...e })), 'Wall Tap');
    };
    const small = tap(30), big = tap(70);
    expect(small).toHaveLength(1);
    expect(big[0].points).toBeGreaterThan(small[0].points);
    expect(tap(30, { impactRear: false })).toHaveLength(0);       // med næsen er ikke et tap
    expect(tap(30, { impactSpeed: 0.1 })).toHaveLength(0);        // bare skraber
    expect(tap(30, { impactSpeed: 7 })).toHaveLength(1);          // et fast tap tæller også
    expect(tap(30, { impactSpeed: 11 })).toHaveLength(0);         // for hårdt: combo'en tabes
  });

  it('Wall Tap: a light, controlled tap pays more than a firm bump', () => {
    const tap = impactSpeed => {
      const s = createScorer();
      run(s, 0.5, at(45));
      return tricks([...s.update(DT, at(45, { impactSpeed, impactRear: true }))].map(e => ({ ...e })), 'Wall Tap')[0].points;
    };
    expect(tap(1)).toBeGreaterThan(tap(7) * 1.5);
  });

  it('Wall Tap: scraping along the wall pays only once a second', () => {
    const s = createScorer();
    run(s, 0.5, drift);
    const e = tricks(run(s, 0.9, at(45, { impactSpeed: 1, impactRear: true })), 'Wall Tap');
    expect(e).toHaveLength(1);
  });

  it('trick points are multiplied and added to the combo', () => {
    const s = createScorer();
    run(s, 0.5, at(70));
    const before = s.state.comboPoints;
    const e = tricks([...s.update(DT, at(70, { impactSpeed: 2, impactRear: true }))].map(x => ({ ...x })));
    expect(e).toHaveLength(1);
    expect(s.state.comboPoints - before).toBeGreaterThan(e[0].points - 1);
  });
});

describe('bankNow (leaving the track)', () => {
  it('bankNow banks a running combo straight away and does nothing without one', () => {
    const s = createScorer();
    expect(s.bankNow()).toEqual([]);
    run(s, 1, drift);
    const points = Math.round(s.state.comboPoints);
    expect(points).toBeGreaterThan(0);
    const events = s.bankNow();
    expect(events).toEqual([{ type: 'bank', points }]);
    expect(s.state.comboPoints).toBe(0);
    expect(s.state.totalPoints).toBe(points);
    expect(s.state.money).toBe(Math.floor(points / 5));
    expect(s.bankNow()).toEqual([]);
  });

  it('bankNow after a lost combo gives nothing', () => {
    const s = createScorer();
    run(s, 1, drift);
    run(s, DT, at(45, { impactSpeed: 20 }));
    expect(s.bankNow()).toEqual([]);
    expect(s.state.money).toBe(0);
    expect(s.state.totalPoints).toBe(0);
  });
});
