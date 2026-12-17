import { describe, it, expect } from 'vitest';
import { CATALOG } from '../../src/cars/catalog.js';
import { WEIGHT_STAGES, TIRE_STAGES } from '../../src/game/tuning.js';

describe('tuning stage names (del 3)', () => {
  it.each(CATALOG.map(c => [c.id, c]))('%s has four distinct engine stage names that fit the screen', (_, c) => {
    expect(c.engineStages).toHaveLength(4);
    expect(new Set(c.engineStages).size).toBe(4);
    for (const name of c.engineStages) {
      expect(typeof name).toBe('string');
      expect(name.trim().length).toBeGreaterThan(0);
      expect(name.length).toBeLessThanOrEqual(32);
    }
  });

  it('weight and tire stages are shared by all cars', () => {
    expect(WEIGHT_STAGES).toEqual(['Stripped interior', 'Carbon bonnet & boot', 'Lexan windows & race seat']);
    expect(TIRE_STAGES).toEqual(['Sport tires', 'Semi-slicks', 'Competition tires']);
  });
});
