import { describe, it, expect } from 'vitest';
import { planRatios } from '../../scripts/cars/plan.js';

const meshes = [
  { name: 'CarBody_Primary_0', triangles: 100000 },
  { name: 'Interior_Interior_0', triangles: 200000 },
  { name: 'CarBody_Trueno_0', triangles: 300 },
];
const kept = (ratios, list = meshes) => list.reduce((sum, m) => sum + m.triangles * ratios.get(m.name), 0);

describe('planRatios', () => {
  it('fits the budget and never asks a mesh to grow', () => {
    const r = planRatios(meshes, 60000);
    expect(kept(r)).toBeLessThanOrEqual(60000 * 1.001);
    expect(kept(r)).toBeGreaterThan(60000 * 0.99);
    for (const v of r.values()) expect(v).toBeLessThanOrEqual(1);
    expect(planRatios(meshes, 1e6).get('CarBody_Primary_0')).toBe(1);
  });

  it('gives a weighted mesh a smaller share (interior and tyres can go further)', () => {
    const r = planRatios(meshes, 60000, { Interior: 0.4 });
    expect(r.get('Interior_Interior_0')).toBeCloseTo(0.4 * r.get('CarBody_Primary_0'), 5);
    expect(kept(r)).toBeLessThanOrEqual(60000 * 1.001);
  });

  it('leaves small meshes alone', () => {
    expect(planRatios(meshes, 60000).get('CarBody_Trueno_0')).toBe(1);
  });
});
