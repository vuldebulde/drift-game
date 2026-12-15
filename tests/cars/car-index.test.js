import { describe, it, expect } from 'vitest';
import { carDetailFor, modelUrl, carById, DRIVABLE } from '../../src/cars/index.js';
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
    expect(carById('mx5-na')).toBeNull();          // i bil-listen, men ikke kørbar endnu
    expect(carById('toString')).toBeNull();
    expect(carById(null)).toBeNull();
  });
});
