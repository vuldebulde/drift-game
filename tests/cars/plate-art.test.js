// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll } from 'vitest';

// jsdom kan ikke tegne på et canvas: getContext giver null (uden fejl i konsollen), så kun opbygningen testes her.
beforeAll(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null); });

const { plateMaterial, plateCanvasSize, setPlateText } = await import('../../src/cars/plate-art.js');

describe('plate art', () => {
  it('shares one material per plate shape, marked shared', () => {
    const a = plateMaterial(2), b = plateMaterial(2.1), c = plateMaterial(4.7);
    expect(a).toBe(b);
    expect(c).not.toBe(a);
    for (const m of [a, c]) {
      expect(m.userData.shared).toBe(true);
      expect(m.map.userData.shared).toBe(true);
    }
  });

  it('sizes the canvas to the plate shape', () => {
    expect(plateCanvasSize(2)).toEqual({ width: 256, height: 128 });
    expect(plateCanvasSize(6)).toEqual({ width: 768, height: 128 });
    expect(plateMaterial(2).map.image.width).toBe(256);
  });

  it('marks every plate texture for upload when the text changes', () => {
    const maps = [plateMaterial(2).map, plateMaterial(4.75).map];
    const before = maps.map(t => t.version);
    setPlateText('AE86');
    maps.forEach((t, i) => expect(t.version).toBeGreaterThan(before[i]));
  });
});
