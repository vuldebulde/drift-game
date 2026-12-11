import { describe, it, expect } from 'vitest';
import { magicFormula, tireForces } from '../../src/physics/tire.js';
import { CAR_CONCEPT } from '../../src/cars/car-concept.js';

const tire = CAR_CONCEPT.physics.tire;
const { B, C, E } = tire;
const peakAngle = tire.peakSlipAngleDeg * Math.PI / 180;

describe('magicFormula', () => {
  it('peaks near 1 for normalised slip 0.8-1.3', () => {
    for (let x = 0.8; x <= 1.3001; x += 0.05) {
      const y = magicFormula(x, B, C, E);
      expect(y).toBeGreaterThanOrEqual(0.95);
      expect(y).toBeLessThanOrEqual(1.05);
    }
  });

  it('falls off softly past the peak', () => {
    expect(magicFormula(3, B, C, E)).toBeGreaterThan(0.6);
    expect(magicFormula(0, B, C, E)).toBe(0);
    expect(magicFormula(-1, B, C, E)).toBeCloseTo(-magicFormula(1, B, C, E), 12);
  });
});

describe('tireForces', () => {
  it('gives mu·load·MF(1) of side force at the peak slip angle', () => {
    const load = 3000;
    const { fx, fy } = tireForces({ slipAngle: peakAngle, slipRatio: 0, load, tire, isRear: false });
    expect(fx).toBeCloseTo(0, 9);
    expect(Math.abs(fy)).toBeCloseTo(tire.mu * load * magicFormula(1, B, C, E), 6);
    expect(fy).toBeLessThan(0);                       // pushes against the slide
  });

  it('loses at least 30 % side grip when the wheel spins (slip ratio 3 × peak)', () => {
    const base = { slipAngle: peakAngle, load: 3000, tire, isRear: true };
    const grip = Math.abs(tireForces({ ...base, slipRatio: 0 }).fy);
    const spinning = Math.abs(tireForces({ ...base, slipRatio: 3 * tire.peakSlipRatio }).fy);
    expect(spinning).toBeLessThanOrEqual(0.7 * grip);
  });

  it('uses the lower rear grip on rear wheels', () => {
    const base = { slipAngle: peakAngle, slipRatio: 0, load: 3000, tire };
    const front = Math.abs(tireForces({ ...base, isRear: false }).fy);
    const rear = Math.abs(tireForces({ ...base, isRear: true }).fy);
    expect(rear / front).toBeCloseTo(tire.muRearFactor, 9);
  });

  it('gives no force without load or without slip', () => {
    expect(tireForces({ slipAngle: 0.2, slipRatio: 0.1, load: 0, tire, isRear: false })).toEqual({ fx: 0, fy: 0 });
    expect(tireForces({ slipAngle: 0, slipRatio: 0, load: 3000, tire, isRear: false })).toEqual({ fx: 0, fy: 0 });
  });

  it('writes into a reusable output object', () => {
    const out = { fx: 0, fy: 0 };
    const result = tireForces({ slipAngle: 0, slipRatio: 0.1, load: 3000, tire, isRear: true }, out);
    expect(result).toBe(out);
    expect(out.fx).toBeGreaterThan(0);
  });
});
