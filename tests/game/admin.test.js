import { describe, it, expect } from 'vitest';
import { webcrypto, createHash } from 'node:crypto';
import { checkAdminCode, normalizeCode, adminMoney, MAX_ADMIN_MONEY, unlockAll, ADMIN_HASH } from '../../src/game/admin.js';
import { defaultSave } from '../../src/game/save.js';
import { CATALOG } from '../../src/cars/catalog.js';

// Testen har sin egen kode; den rigtige admin-kode står ingen steder i repoet, kun dens fingeraftryk.
const TEST_HASH = createHash('sha256').update('test code').digest('hex');
const subtle = webcrypto.subtle;

describe('admin code', () => {
  it('accepts the code with any case and spaces around it, and rejects others', async () => {
    expect(normalizeCode('  Test Code \n')).toBe('test code');
    expect(await checkAdminCode('  Test Code ', subtle, TEST_HASH)).toBe(true);
    expect(await checkAdminCode('test code', subtle, TEST_HASH)).toBe(true);
    expect(await checkAdminCode('test-code', subtle, TEST_HASH)).toBe(false);
    expect(await checkAdminCode('', subtle, TEST_HASH)).toBe(false);
  });

  it('accepts nothing while no code has been chosen', async () => {
    expect(await checkAdminCode('test code', subtle, null)).toBe(false);
  });
});

describe('admin money', () => {
  it('clamps admin money to 0..10,000,000 and rejects text that is not a number', () => {
    expect(MAX_ADMIN_MONEY).toBe(10_000_000);
    expect(adminMoney(-5)).toBe(0);
    expect(adminMoney(1e12)).toBe(10_000_000);
    expect(adminMoney(12.7)).toBe(12);
    expect(adminMoney('12,500')).toBe(12500);
    expect(adminMoney(' $50 000 ')).toBe(50000);
    expect(adminMoney('abc')).toBeNull();
    expect(adminMoney('')).toBeNull();
    expect(adminMoney(NaN)).toBeNull();
    expect(adminMoney('12abc')).toBeNull();
  });
});

describe('unlockAll', () => {
  it('unlocks every car in the catalog and keeps the selected car', () => {
    const save = defaultSave();
    save.ownedCars.push('supra-a80');
    save.selectedCar = 'supra-a80';
    unlockAll(save);
    expect(save.ownedCars).toHaveLength(CATALOG.length);
    expect(new Set(save.ownedCars)).toEqual(new Set(CATALOG.map(c => c.id)));
    expect(save.ownedCars[0]).toBe('ae86-trueno');
    expect(save.selectedCar).toBe('supra-a80');
  });
});

describe('the chosen admin code', () => {
  it('is set, and only its SHA-256 fingerprint is in the code (the word itself is not)', () => {
    expect(ADMIN_HASH).toMatch(/^[0-9a-f]{64}$/);
  });
});
