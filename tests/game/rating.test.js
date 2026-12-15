import { describe, it, expect } from 'vitest';
import { CATALOG } from '../../src/cars/catalog.js';
import {
  rating, potential, shopPrice, sellPrice, minutesToBuy, START_MONEY, SELL_SHARE,
} from '../../src/game/rating.js';

const car = id => CATALOG.find(c => c.id === id);
const base = { powerHp: 200, weightKg: 1200, grip: 1 };

describe('CATALOG', () => {
  it('lists 14 cars with unique ids, and only the R34 starts with four-wheel drive', () => {
    expect(CATALOG).toHaveLength(14);
    expect(new Set(CATALOG.map(c => c.id)).size).toBe(14);
    expect(CATALOG.filter(c => c.drive === 'awd').map(c => c.id)).toEqual(['skyline-r34']);
    expect(CATALOG.filter(c => c.starter).map(c => c.id)).toEqual(['ae86-trueno']);
    for (const c of CATALOG) {
      expect(c.driveOptions, c.id).toContain(c.drive);
      expect(c.license, c.id).toMatch(/^CC BY(-NC)? 4\.0$/);
      expect(c.name, c.id).toContain(c.brand);
    }
  });

  it('lets the R34 be rebuilt to rear-wheel drive, as in real life', () => {
    expect(car('skyline-r34').driveOptions).toEqual(['awd', 'rwd']);
  });
});

describe('rating and potential', () => {
  it('rates the Supra near 412 like the sketch, and every car between 100 and 999', () => {
    expect(rating(car('supra-a80'))).toBeGreaterThanOrEqual(400);
    expect(rating(car('supra-a80'))).toBeLessThanOrEqual(430);
    for (const c of CATALOG) {
      for (const r of [rating(c), potential(c)]) {
        expect(Number.isInteger(r), c.id).toBe(true);
        expect(r, c.id).toBeGreaterThanOrEqual(100);
        expect(r, c.id).toBeLessThanOrEqual(999);
      }
    }
  });

  it('rates stronger, lighter and grippier cars higher', () => {
    const r = rating(base);
    expect(rating({ ...base, powerHp: 300 })).toBeGreaterThan(r);
    expect(rating({ ...base, weightKg: 1000 })).toBeGreaterThan(r);
    expect(rating({ ...base, grip: 1.1 })).toBeGreaterThan(r);
  });

  it('gives every car a Potential at least its Rating, and the 2JZ far more room than the 4A-GE', () => {
    for (const c of CATALOG) expect(potential(c), c.id).toBeGreaterThanOrEqual(rating(c));
    const room = id => potential(car(id)) - rating(car(id));
    expect(room('supra-a80')).toBeGreaterThan(2 * room('ae86-trueno'));
  });
});

describe('prices', () => {
  it('prices a car with more Potential higher at the same Rating', () => {
    const small = { ...base, tuneCap: { powerHp: 250, weightKg: 1150, grip: 1.05 } };
    const big = { ...base, tuneCap: { powerHp: 500, weightKg: 1100, grip: 1.1 } };
    expect(shopPrice(big)).toBeGreaterThan(shopPrice(small));
  });

  it('gives the AE86 away and makes the cheapest other car about 10 minutes of drifting after the start money', () => {
    expect(shopPrice(car('ae86-trueno'))).toBe(0);
    const cheapest = Math.min(...CATALOG.filter(c => !c.starter).map(c => shopPrice(c)));
    expect(minutesToBuy(cheapest)).toBeGreaterThanOrEqual(9);
    expect(minutesToBuy(cheapest)).toBeLessThanOrEqual(11);
  });

  it('makes the dearest car about an hour of drifting', () => {
    const dearest = Math.max(...CATALOG.map(c => shopPrice(c)));
    expect(minutesToBuy(dearest)).toBeGreaterThanOrEqual(50);
    expect(minutesToBuy(dearest)).toBeLessThanOrEqual(70);
  });

  it('starts with some money that does not buy a car', () => {
    const cheapest = Math.min(...CATALOG.filter(c => !c.starter).map(c => shopPrice(c)));
    expect(START_MONEY).toBeGreaterThan(0);
    expect(START_MONEY).toBeLessThan(cheapest);
  });

  it('rounds every price to whole hundreds', () => {
    for (const c of CATALOG) {
      expect(shopPrice(c) % 100, c.id).toBe(0);
      expect(sellPrice(c, rating(c)) % 100, c.id).toBe(0);
    }
  });

  it('sells for 70 % of the shop price at the current Rating, and more when tuned to a higher Rating', () => {
    const s13 = car('s13');
    expect(SELL_SHARE).toBe(0.7);
    expect(sellPrice(s13, rating(s13))).toBe(Math.round((shopPrice(s13) * 0.7) / 100) * 100);
    expect(sellPrice(s13, rating(s13) + 50)).toBeGreaterThan(sellPrice(s13, rating(s13)));
  });
});
