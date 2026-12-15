import { describe, it, expect } from 'vitest';
import { plateUVs, aspectKey } from '../../src/cars/plate-uv.js';

/** Hjørnerne af en plade i bilens rum (+z frem, y op): x −0,2…0,2 og y 0,3…0,4 ved dybden z. */
const quad = z => [-0.2, 0.3, z, 0.2, 0.3, z, -0.2, 0.4, z, 0.2, 0.4, z];
const uvOf = (uv, i) => [uv[2 * i], uv[2 * i + 1]];

describe('plateUVs', () => {
  const { uv } = plateUVs(new Float32Array([...quad(2), ...quad(-2)]));

  it('reads the front plate left to right as seen from the front', () => {
    expect(uvOf(uv, 0)[0]).toBeCloseTo(0, 6);   // x −0,2
    expect(uvOf(uv, 1)[0]).toBeCloseTo(1, 6);   // x 0,2
  });

  it('reads the rear plate left to right as seen from behind', () => {
    expect(uvOf(uv, 4)[0]).toBeCloseTo(1, 6);   // x −0,2 er til højre, når man står bag bilen
    expect(uvOf(uv, 5)[0]).toBeCloseTo(0, 6);
  });

  it('puts the bottom of each plate at v = 0', () => {
    for (const i of [0, 1, 4, 5]) expect(uvOf(uv, i)[1]).toBeCloseTo(0, 6);
    for (const i of [2, 3, 6, 7]) expect(uvOf(uv, i)[1]).toBeCloseTo(1, 6);
  });

  it('measures the plate shape for its texture', () => {
    expect(plateUVs(new Float32Array([...quad(2), ...quad(-2)])).aspect).toBeCloseTo(4, 6);
    const jp = new Float32Array([0, 0, -2, 0.33, 0, -2, 0, 0.165, -2, 0.33, 0.165, -2]);
    expect(plateUVs(jp).aspect).toBeCloseTo(2, 6);
  });
});

describe('aspectKey', () => {
  it('keeps the texture shapes few', () => {
    expect(aspectKey(4.7)).toBe(4.75);
    expect(aspectKey(2.04)).toBe(2);
    expect(aspectKey(0.4)).toBe(1);
    expect(aspectKey(9)).toBe(6);
  });
});
