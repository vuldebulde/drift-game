import { describe, it, expect } from 'vitest';
import { CAR_CONCEPT } from '../../src/cars/car-concept.js';

function numbersIn(value, path = 'physics', out = []) {
  if (typeof value === 'number') out.push([path, value]);
  else if (Array.isArray(value)) value.forEach((v, i) => numbersIn(v, `${path}[${i}]`, out));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) numbersIn(v, `${path}.${k}`, out);
  return out;
}

describe('CAR_CONCEPT', () => {
  const p = CAR_CONCEPT.physics;

  it('puts 45-55 % of the weight on the front axle at rest', () => {
    const g = 9.81;
    const front = p.mass * g * (p.wheelbase - p.frontAxleToCg) / p.wheelbase;
    const frac = front / (p.mass * g);
    expect(frac).toBeGreaterThanOrEqual(0.45);
    expect(frac).toBeLessThanOrEqual(0.55);
  });

  it('has only finite, positive numbers in its physics', () => {
    const nums = numbersIn(p);
    expect(nums.length).toBeGreaterThan(40);
    for (const [path, v] of nums) {
      expect(Number.isFinite(v), path).toBe(true);
      expect(v, path).toBeGreaterThan(0);
    }
  });

  it('has a torque curve sorted by rpm', () => {
    const rpms = p.engine.torqueCurve.map(([rpm]) => rpm);
    expect(rpms).toEqual([...rpms].sort((a, b) => a - b));
    expect(new Set(rpms).size).toBe(rpms.length);
  });

  it('names the four wheel groups of the model', () => {
    expect(CAR_CONCEPT.model.wheelNodes).toEqual({ fl: 'WheelFrontL', fr: 'WheelFrontR', rl: 'WheelRearL', rr: 'WheelRearR' });
    expect(CAR_CONCEPT.name).toBe('Concept Car');
  });
});
