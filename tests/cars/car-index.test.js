import { describe, it, expect } from 'vitest';
import { carDetailFor, modelUrl, carById, DRIVABLE, creditLines } from '../../src/cars/index.js';
import { SUPRA_A80 } from '../../src/cars/supra-a80.js';

describe('carDetailFor', () => {
  it('Auto picks Light on the Low and Fast graphics levels', () => {
    expect(carDetailFor('auto', 'low')).toBe('light');
    expect(carDetailFor('auto', 'fast')).toBe('light');
  });

  it('Auto picks High on Normal, High and Ultra', () => {
    for (const level of ['normal', 'high', 'ultra']) expect(carDetailFor('auto', level)).toBe('high');
  });

  it('a fixed choice always wins over the graphics level', () => {
    for (const level of ['low', 'fast', 'normal', 'high', 'ultra']) {
      expect(carDetailFor('high', level)).toBe('high');
      expect(carDetailFor('light', level)).toBe('light');
    }
  });
});

describe('modelUrl', () => {
  it('gives the file for the chosen detail', () => {
    expect(modelUrl(SUPRA_A80, 'high')).toBe(SUPRA_A80.model.files.high);
    expect(modelUrl(SUPRA_A80, 'light')).toBe(SUPRA_A80.model.files.light);
    expect(modelUrl(SUPRA_A80, 'light')).not.toBe(modelUrl(SUPRA_A80, 'high'));
  });
});

describe('carById', () => {
  it('finds a drivable car and gives null for anything else', () => {
    expect(carById('supra-a80')).toBe(SUPRA_A80);
    expect(carById('ae86-trueno')).toBe(DRIVABLE['ae86-trueno']);
    expect(carById('mx5-na')).toBe(DRIVABLE['mx5-na']);
    expect(carById('no-such-car')).toBeNull();
    expect(carById('toString')).toBeNull();
    expect(carById(null)).toBeNull();
  });
});

describe('creditLines', () => {
  it('credits every drivable car and each engine recording once, then skies and font', () => {
    const lines = creditLines();
    const cars = Object.values(DRIVABLE);
    for (const def of cars) expect(lines).toContain(`Car: ${def.credit}`);
    const sounds = [...new Set(cars.filter(d => d.engineSound).map(d => d.engineSound.credit))];
    for (const credit of sounds) expect(lines.filter(l => l === `Engine sound: ${credit}`)).toHaveLength(1);
    expect(lines.slice(-2)).toEqual([
      'Skies and asphalt: Poly Haven (CC0)',
      'Font: Archivo by Omnibus-Type (SIL Open Font License 1.1)',
    ]);
  });

  it('lists a recording two cars share only once', () => {
    const sound = { credit: '"Revs" by someone (CC0)' };
    const lines = creditLines([
      { credit: 'car A (CC BY 4.0)', engineSound: sound },
      { credit: 'car B (CC BY 4.0)', engineSound: sound },
      { credit: 'car C (CC BY 4.0)', engineSound: null },
    ]);
    expect(lines.slice(0, 4)).toEqual([
      'Car: car A (CC BY 4.0)', 'Car: car B (CC BY 4.0)', 'Car: car C (CC BY 4.0)',
      'Engine sound: "Revs" by someone (CC0)',
    ]);
    expect(lines).toHaveLength(6);
  });
});
