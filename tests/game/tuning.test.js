import { describe, it, expect } from 'vitest';
import { CATALOG } from '../../src/cars/catalog.js';
import { potential, rating, shopPrice, SELL_SHARE } from '../../src/game/rating.js';
import {
  MAX_LEVEL, STEER_MIN, STEER_MAX, stockTune, tunedStats, currentRating, stageCost, steerKitCost, driveCost,
} from '../../src/game/tuning.js';

const car = id => CATALOG.find(c => c.id === id);
const CATEGORIES = ['engine', 'weight', 'tires'];
const full = c => ({ ...stockTune(c), engine: 4, weight: 3, tires: 3 });

describe('tuning levels', () => {
  it('has the levels and steering range from the spec', () => {
    expect(MAX_LEVEL).toEqual({ engine: 4, weight: 3, tires: 3 });
    expect([STEER_MIN, STEER_MAX]).toEqual([50, 68]);
  });

  it.each(CATALOG.map(c => [c.id, c]))('%s: stock tune gives the factory numbers', (_, c) => {
    expect(stockTune(c)).toEqual({ engine: 0, weight: 0, tires: 0, steerKit: false, steerDeg: 50, drive: c.drive });
    expect(tunedStats(c, stockTune(c))).toEqual({ powerHp: c.powerHp, weightKg: c.weightKg, grip: c.grip });
    expect(currentRating(c, stockTune(c))).toBe(rating(c));
  });

  it.each(CATALOG.map(c => [c.id, c]))('%s: full tune reaches Potential exactly', (_, c) => {
    expect(tunedStats(c, full(c))).toEqual(c.tuneCap);
    expect(currentRating(c, full(c))).toBe(potential(c));
  });

  it('steps linearly towards the cap: Supra Stage 2 = 540 hp', () => {
    const supra = car('supra-a80');
    expect(tunedStats(supra, { ...stockTune(supra), engine: 2 }).powerHp).toBe(540);
  });
});

describe('tuning prices', () => {
  it.each(CATALOG.map(c => [c.id, c]))('%s: every next stage costs ≥ $500 in hundreds and never lowers Rating', (_, c) => {
    for (const cat of CATEGORIES) {
      let tune = stockTune(c);
      for (let level = 0; level < MAX_LEVEL[cat]; level++) {
        const cost = stageCost(c, tune, cat);
        expect(cost, `${cat} ${level}`).toBeGreaterThanOrEqual(500);
        expect(cost % 100).toBe(0);
        const next = { ...tune, [cat]: level + 1 };
        expect(currentRating(c, next)).toBeGreaterThanOrEqual(currentRating(c, tune));
        tune = next;
      }
      expect(stageCost(c, tune, cat)).toBeNull();
    }
  });

  it.each(CATALOG.filter(c => !c.starter).map(c => [c.id, c]))('%s: tuning and selling never makes money', (_, c) => {
    for (const cat of CATEGORIES) {
      for (let level = 0; level < MAX_LEVEL[cat]; level++) {
        const before = { ...stockTune(c), [cat]: level };
        const after = { ...before, [cat]: level + 1 };
        const gain = SELL_SHARE * (shopPrice(c, currentRating(c, after)) - shopPrice(c, currentRating(c, before)));
        expect(gain).toBeLessThan(stageCost(c, before, cat));
      }
    }
  });

  it('the free starter car still has tuning prices', () => {
    const ae86 = car('ae86-trueno');
    expect(stageCost(ae86, stockTune(ae86), 'engine')).toBeGreaterThan(500);
  });

  it.each(CATALOG.map(c => [c.id, c]))('%s: steering kit ≥ $1,000 and drive conversion ≥ $2,000', (_, c) => {
    expect(steerKitCost(c)).toBeGreaterThanOrEqual(1000);
    expect(driveCost(c)).toBeGreaterThanOrEqual(2000);
    expect(steerKitCost(c) % 100).toBe(0);
    expect(driveCost(c) % 100).toBe(0);
  });
});
