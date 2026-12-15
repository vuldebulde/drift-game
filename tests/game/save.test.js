import { describe, it, expect } from 'vitest';
import { loadSave, saveGame, SAVE_KEY, defaultSave } from '../../src/game/save.js';

function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: k => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
  };
}
const DEFAULTS = {
  version: 1, money: 0, totalPoints: 0,
  settings: { assist: 'high', gearbox: 'auto', quality: 'auto', carDetail: 'auto', time: 'sunset', wet: false, sound: true, paint: null },
};

describe('loadSave', () => {
  it('uses the key driftgame.save.v1', () => {
    expect(SAVE_KEY).toBe('driftgame.save.v1');
  });

  it('gives defaults when nothing is saved', () => {
    expect(loadSave(fakeStorage())).toEqual(DEFAULTS);
    expect(defaultSave()).toEqual(DEFAULTS);
  });

  it('gives defaults for broken JSON without throwing', () => {
    expect(loadSave(fakeStorage({ [SAVE_KEY]: '{"money": 12,' }))).toEqual(DEFAULTS);
    expect(loadSave(fakeStorage({ [SAVE_KEY]: 'null' }))).toEqual(DEFAULTS);
    expect(loadSave(fakeStorage({ [SAVE_KEY]: '[1,2]' }))).toEqual(DEFAULTS);
  });

  it('replaces only the invalid fields', () => {
    const raw = {
      version: 99, money: -5, totalPoints: 4321,
      settings: { assist: 'mega', gearbox: 'manual', quality: 'turbo', carDetail: 'ultra', time: 'night', wet: 'ja', sound: false, paint: 7 },
    };
    expect(loadSave(fakeStorage({ [SAVE_KEY]: JSON.stringify(raw) }))).toEqual({
      version: 1, money: 0, totalPoints: 4321,
      settings: { assist: 'high', gearbox: 'manual', quality: 'auto', carDetail: 'auto', time: 'night', wet: false, sound: false, paint: null },
    });
    expect(loadSave(fakeStorage({ [SAVE_KEY]: JSON.stringify({ money: 'abc', totalPoints: Infinity }) })).money).toBe(0);
    expect(loadSave(fakeStorage({ [SAVE_KEY]: '{"money": 1e400}' })).money).toBe(0);
    expect(loadSave(fakeStorage({ [SAVE_KEY]: JSON.stringify({ money: 12.7 }) })).money).toBe(12);
  });

  it('gives an old save without Car detail "auto" and keeps everything else', () => {
    const old = {
      version: 1, money: 3210, totalPoints: 32100,
      settings: { assist: 'medium', gearbox: 'manual', quality: 'low', time: 'night', wet: true, sound: false, paint: 'Super Red' },
    };
    expect(loadSave(fakeStorage({ [SAVE_KEY]: JSON.stringify(old) }))).toEqual({
      ...old, settings: { ...old.settings, carDetail: 'auto' },
    });
  });

  it('survives storage that cannot be read at all', () => {
    const broken = { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('SecurityError'); } };
    expect(loadSave(broken)).toEqual(DEFAULTS);
    expect(loadSave(null)).toEqual(DEFAULTS);
  });
});

describe('saveGame', () => {
  it('round-trips: save → load gives the same data', () => {
    const s = fakeStorage();
    const data = {
      version: 1, money: 8421, totalPoints: 84210,
      settings: { assist: 'low', gearbox: 'manual', quality: 'fast', carDetail: 'light', time: 'day', wet: true, sound: false, paint: 'Pearly Swirly' },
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
