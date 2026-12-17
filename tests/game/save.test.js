import { describe, it, expect } from 'vitest';
import { loadSave, saveGame, SAVE_KEY, defaultSave, STARTER_CAR } from '../../src/game/save.js';
import { START_MONEY } from '../../src/game/rating.js';

function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: k => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
  };
}
const SETTINGS = { assist: 'high', gearbox: 'auto', quality: 'auto', carDetail: 'auto', time: 'sunset', wet: false, sound: true, camera: 'near' };
const DEFAULTS = {
  version: 2, money: START_MONEY, totalPoints: 0,
  ownedCars: ['ae86-trueno'], selectedCar: 'ae86-trueno', cars: {}, admin: false, plate: 'DRIFT',
  settings: SETTINGS,
};
const stored = raw => fakeStorage({ [SAVE_KEY]: JSON.stringify(raw) });

/** En gemning fra den offentlige side før del 2b (version 1, lak til Supraen i settings). */
const V1 = {
  version: 1, money: 3210, totalPoints: 32100,
  settings: { assist: 'medium', gearbox: 'manual', quality: 'low', carDetail: 'light', time: 'night', wet: true, sound: false, paint: 'Super Red' },
};

describe('loadSave', () => {
  it('uses the key driftgame.save.v1', () => {
    expect(SAVE_KEY).toBe('driftgame.save.v1');
  });

  it('gives a new player the AE86, the start money and version 2', () => {
    expect(loadSave(fakeStorage())).toEqual(DEFAULTS);
    expect(defaultSave()).toEqual(DEFAULTS);
    expect(STARTER_CAR).toBe('ae86-trueno');
  });

  it('keeps the Medium+ assist level', () => {
    const raw = { ...DEFAULTS, settings: { ...DEFAULTS.settings, assist: 'mediumPlus' } };
    expect(loadSave(fakeStorage({ [SAVE_KEY]: JSON.stringify(raw) })).settings.assist).toBe('mediumPlus');
  });

  it('gives defaults for broken JSON without throwing', () => {
    expect(loadSave(fakeStorage({ [SAVE_KEY]: '{"money": 12,' }))).toEqual(DEFAULTS);
    expect(loadSave(fakeStorage({ [SAVE_KEY]: 'null' }))).toEqual(DEFAULTS);
    expect(loadSave(fakeStorage({ [SAVE_KEY]: '[1,2]' }))).toEqual(DEFAULTS);
  });

  it('replaces only the invalid fields of a v2 save', () => {
    const raw = {
      version: 2, money: -5, totalPoints: 4321, ownedCars: ['ae86-trueno'], selectedCar: 'ae86-trueno', cars: {}, admin: false,
      settings: { assist: 'mega', gearbox: 'manual', quality: 'turbo', carDetail: 'ultra', time: 'night', wet: 'ja', sound: false },
    };
    expect(loadSave(stored(raw))).toEqual({
      ...DEFAULTS, totalPoints: 4321,
      settings: { ...SETTINGS, gearbox: 'manual', time: 'night', sound: false },
    });
    expect(loadSave(stored({ ...raw, money: 'abc' })).money).toBe(START_MONEY);
    expect(loadSave(fakeStorage({ [SAVE_KEY]: '{"version": 2, "money": 1e400}' })).money).toBe(START_MONEY);
    expect(loadSave(stored({ ...raw, money: 12.7 })).money).toBe(12);
    expect(loadSave(stored({ ...raw, money: 0 })).money).toBe(0);      // alt brugt i garagen er ikke en fejl
  });

  it('keeps the chosen camera, and an unknown one becomes near', () => {
    const raw = { ...DEFAULTS, settings: { ...SETTINGS, camera: 'bumper' } };
    expect(loadSave(stored(raw)).settings.camera).toBe('bumper');
    expect(loadSave(stored({ ...raw, settings: { ...SETTINGS, camera: 'chase' } })).settings.camera).toBe('near');
  });

  it('upgrades a v1 save: keeps points and settings, owns and selects only the AE86', () => {
    const save = loadSave(stored(V1));
    expect(save.version).toBe(2);
    expect(save.totalPoints).toBe(32100);
    expect(save.settings).toEqual({ assist: 'medium', gearbox: 'manual', quality: 'low', carDetail: 'light', time: 'night', wet: true, sound: false, camera: 'near' });
    expect(save.ownedCars).toEqual(['ae86-trueno']);
    expect(save.selectedCar).toBe('ae86-trueno');
    expect(save.admin).toBe(false);
  });

  it('moves the old Supra paint from settings.paint to cars["supra-a80"].paint', () => {
    expect(loadSave(stored(V1)).cars).toEqual({ 'supra-a80': { paint: 'Super Red' } });
    expect(loadSave(stored({ ...V1, settings: { ...V1.settings, paint: null } })).cars).toEqual({});
    expect(loadSave(stored({ ...V1, settings: { ...V1.settings, paint: 7 } })).cars).toEqual({});
  });

  it('doubles the money of an old save, because prices doubled, and lifts it to at least START_MONEY', () => {
    expect(loadSave(stored({ ...V1, money: 50000 })).money).toBe(100000);
    expect(loadSave(stored({ ...V1, money: 0 })).money).toBe(START_MONEY);
    expect(loadSave(stored({ ...V1, money: 1000 })).money).toBe(START_MONEY);   // 2000 < 4200
    expect(loadSave(stored({ ...V1, money: 1e300 })).money).toBe(Number.MAX_SAFE_INTEGER);
    expect(loadSave(stored({ money: 3000 })).money).toBe(6000);                   // uden versionsnummer = v1
  });

  it('gives an old save without Car detail "auto" and keeps everything else', () => {
    const { carDetail, ...settings } = V1.settings;
    expect(loadSave(stored({ ...V1, settings })).settings).toEqual({ ...SETTINGS, ...settings, paint: undefined, carDetail: 'auto' });
  });

  it('keeps owned cars, selected car, paints and admin from a v2 save', () => {
    const raw = {
      ...DEFAULTS, money: 999, ownedCars: ['ae86-trueno', 'supra-a80', 'mx5-na'], selectedCar: 'supra-a80',
      cars: { 'supra-a80': { paint: 'Red' }, 'ae86-trueno': { paint: 'Black' } }, admin: true,
    };
    expect(loadSave(stored(raw))).toEqual(raw);
  });

  it('drops unknown car ids, always owns the AE86 and selects it when the selected car is not owned', () => {
    const save = loadSave(stored({
      ...DEFAULTS, ownedCars: ['supra-a80', 'ferrari-f40', 'supra-a80', 7], selectedCar: 's13',
    }));
    expect(save.ownedCars).toEqual(['ae86-trueno', 'supra-a80']);
    expect(save.selectedCar).toBe('ae86-trueno');
    expect(loadSave(stored({ ...DEFAULTS, ownedCars: 'all', selectedCar: 'ferrari-f40' })).ownedCars).toEqual(['ae86-trueno']);
  });

  it('ignores broken cars data and a non-boolean admin', () => {
    expect(loadSave(stored({ ...DEFAULTS, cars: 'x', admin: 'yes' }))).toEqual(DEFAULTS);
    const save = loadSave(stored({
      ...DEFAULTS, cars: { 'supra-a80': { paint: 5 }, 'ferrari-f40': { paint: 'Red' }, 's13': { paint: 'Blue' }, 'mx5-na': null },
    }));
    expect(save.cars).toEqual({ s13: { paint: 'Blue' } });
  });

  describe('tuning (del 3)', () => {
    const TUNE = { engine: 2, weight: 1, tires: 3, steerKit: true, steerDeg: 60, drive: 'rwd' };
    const load = cars => loadSave(stored({ ...DEFAULTS, cars })).cars;

    it('keeps a valid tune next to the paint, and either one alone', () => {
      expect(load({ s13: { paint: 'Lime Green', tune: TUNE } })).toEqual({ s13: { paint: 'Lime Green', tune: TUNE } });
      expect(load({ s13: { tune: TUNE } })).toEqual({ s13: { tune: TUNE } });
      expect(load({ s13: { paint: 'Blue' } })).toEqual({ s13: { paint: 'Blue' } });
    });

    it('clamps levels and steering, and replaces anything that is not a number', () => {
      const tune = load({ s13: { tune: { engine: 9, weight: -1, tires: '2', steerKit: 'yes', steerDeg: 80, drive: 'rwd' } } }).s13.tune;
      expect(tune).toEqual({ engine: 4, weight: 0, tires: 0, steerKit: false, steerDeg: 68, drive: 'rwd' });
      expect(load({ s13: { tune: { ...TUNE, steerDeg: 30, engine: 2.6 } } }).s13.tune).toMatchObject({ steerDeg: 50, engine: 2 });
    });

    it('only keeps a drivetrain the car can be converted to', () => {
      expect(load({ s13: { tune: { ...TUNE, drive: 'awd' } } }).s13.tune.drive).toBe('rwd');
      expect(load({ 'm3-e30': { tune: { ...TUNE, drive: 'awd' } } })['m3-e30'].tune.drive).toBe('awd');
      expect(load({ 'skyline-r34': { tune: { ...TUNE, drive: 'fwd' } } })['skyline-r34'].tune.drive).toBe('awd');
    });

    it('drops a tune on an unknown car or one that is not an object', () => {
      expect(load({ 'ferrari-f40': { tune: TUNE }, s13: { tune: 'max' } })).toEqual({});
    });
  });

  it('survives storage that cannot be read at all', () => {
    const broken = { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('SecurityError'); } };
    expect(loadSave(broken)).toEqual(DEFAULTS);
    expect(loadSave(null)).toEqual(DEFAULTS);
  });
});

describe('the license plate', () => {
  it('starts new players on the DRIFT plate', () => {
    expect(defaultSave().plate).toBe('DRIFT');
    expect(loadSave(fakeStorage()).plate).toBe('DRIFT');
  });

  it('keeps a saved plate and cleans a bad one', () => {
    expect(loadSave(stored({ ...DEFAULTS, plate: 'vuld3' })).plate).toBe('VULD3');
    expect(loadSave(stored({ ...DEFAULTS, plate: 99 })).plate).toBe('DRIFT');
    expect(loadSave(stored({ ...DEFAULTS, plate: 'x'.repeat(50) })).plate).toBe('XXXXXXXX');
  });

  it('gives old saves (v1, and v2 without plate) the DRIFT plate and loses nothing else', () => {
    const { plate, ...withoutPlate } = { ...DEFAULTS, money: 999, ownedCars: ['ae86-trueno', 'supra-a80'] };
    expect(plate).toBe('DRIFT');
    expect(loadSave(stored(withoutPlate))).toEqual({ ...withoutPlate, plate: 'DRIFT' });
    const v1 = loadSave(stored(V1));
    expect(v1.plate).toBe('DRIFT');
    expect(v1.totalPoints).toBe(32100);
  });
});

describe('saveGame', () => {
  it('round-trips: save → load gives the same data', () => {
    const s = fakeStorage();
    const data = {
      version: 2, money: 8421, totalPoints: 84210,
      ownedCars: ['ae86-trueno', 'supra-a80'], selectedCar: 'supra-a80', cars: { 'supra-a80': { paint: 'Pearly Swirly' } }, admin: true, plate: 'AE86 GO',
      settings: { assist: 'low', gearbox: 'manual', quality: 'fast', carDetail: 'light', time: 'day', wet: true, sound: false, camera: 'far' },
    };
    expect(saveGame(data, s)).toBe(true);
    expect(loadSave(s)).toEqual(data);
  });

  it('keeps Ultra graphics as a saved choice', () => {
    const s = fakeStorage();
    const data = defaultSave();
    data.settings.quality = 'ultra';
    saveGame(data, s);
    expect(loadSave(s).settings.quality).toBe('ultra');
  });

  it('keeps Low graphics as a saved choice', () => {
    const s = fakeStorage();
    const data = defaultSave();
    data.settings.quality = 'low';
    saveGame(data, s);
    expect(loadSave(s).settings.quality).toBe('low');
  });

  it('returns false instead of throwing when storage is full', () => {
    const full = {
      getItem: () => null,
      setItem() { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; },
    };
    expect(saveGame(defaultSave(), full)).toBe(false);
    expect(saveGame(defaultSave(), null)).toBe(false);
  });
});
