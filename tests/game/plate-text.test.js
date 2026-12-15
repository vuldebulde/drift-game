import { describe, it, expect } from 'vitest';
import { normalizePlate, plateOrDefault, DEFAULT_PLATE, PLATE_MAX } from '../../src/game/plate-text.js';

describe('normalizePlate', () => {
  it('upper-cases and keeps letters, digits, spaces and hyphens', () => {
    expect(normalizePlate('ae86-go')).toBe('AE86-GO');
    expect(normalizePlate('S13 4EVR')).toBe('S13 4EVR');
  });

  it('drops other characters, including Japanese and emoji', () => {
    expect(normalizePlate('dr!ft ø 🚗 群馬')).toBe('DRFT');
  });

  it('cuts to 8 characters and tidies spaces', () => {
    expect(PLATE_MAX).toBe(8);
    expect(normalizePlate('  my   drift car ')).toBe('MY DRIFT');
    expect(normalizePlate('ABCDEFGHIJ')).toBe('ABCDEFGH');
  });

  it('gives an empty string for non-text', () => {
    for (const raw of [null, undefined, 42, {}, ['AB']]) expect(normalizePlate(raw)).toBe('');
  });
});

describe('plateOrDefault', () => {
  it('falls back to DRIFT when nothing is left', () => {
    expect(DEFAULT_PLATE).toBe('DRIFT');
    expect(plateOrDefault('***')).toBe('DRIFT');
    expect(plateOrDefault('   ')).toBe('DRIFT');
    expect(plateOrDefault(7)).toBe('DRIFT');
    expect(plateOrDefault('vuld3')).toBe('VULD3');
  });
});
