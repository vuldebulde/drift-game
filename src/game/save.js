// Gemte data i browseren (localStorage). Alt der læses, bliver tjekket felt for felt:
// ødelagte eller ukendte værdier erstattes af standarder, så spillet altid kan starte.
//
// Version 2 (del 2b) har ejede biler, den valgte bil, lak pr. bil og admin. En gemning uden version 2 er
// fra del 1 (version 1) og opgraderes: penge, point og indstillinger bevares, og alle starter med AE86'en.
// Nummerpladen (`plate`, del 2c) kom til uden ny version: mangler den, får man standarden "DRIFT".

import { CATALOG } from '../cars/catalog.js';
import { START_MONEY } from './rating.js';
import { MAX_LEVEL, STEER_MIN, STEER_MAX, stockTune } from './tuning.js';
import { DEFAULT_PLATE, plateOrDefault } from './plate-text.js';

export const SAVE_KEY = 'driftgame.save.v1';
/** Startbilen: gratis, ejes altid og kan ikke sælges. */
export const STARTER_CAR = 'ae86-trueno';
const KNOWN_CARS = new Set(CATALOG.map(c => c.id));
const CATALOG_BY_ID = new Map(CATALOG.map(c => [c.id, c]));

const CHOICES = {
  assist: ['high', 'mediumPlus', 'medium', 'low', 'off'],
  gearbox: ['auto', 'manual'],
  quality: ['auto', 'ultra', 'high', 'normal', 'fast', 'low'],
  carDetail: ['auto', 'high', 'light'],   // bilens udgave (High eller Light); Auto følger grafikniveauet
  time: ['day', 'sunset', 'night', 'studio'],
  camera: ['near', 'far', 'hood', 'bumper'],   // samme rækkefølge som CAMERA_MODES (camera-rig.js)
};

export function defaultSave() {
  return {
    version: 2, money: START_MONEY, totalPoints: 0,
    ownedCars: [STARTER_CAR], selectedCar: STARTER_CAR, cars: {}, admin: false, plate: DEFAULT_PLATE,
    settings: { assist: 'high', gearbox: 'auto', quality: 'auto', carDetail: 'auto', time: 'sunset', wet: false, sound: true, camera: 'near' },
  };
}

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const count = v => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(Math.min(v, Number.MAX_SAFE_INTEGER)) : null);

function storageOrNull(storage) {
  if (storage !== undefined) return storage;
  try { return globalThis.localStorage ?? null; } catch { return null; }   // fx blokeret i privat tilstand
}

function readSettings(raw, out) {
  const s = isObject(raw.settings) ? raw.settings : {};
  for (const [key, allowed] of Object.entries(CHOICES)) {
    if (allowed.includes(s[key])) out.settings[key] = s[key];
  }
  if (typeof s.wet === 'boolean') out.settings.wet = s.wet;
  if (typeof s.sound === 'boolean') out.settings.sound = s.sound;
}

/** Del 1-gemning: v1-penge blev tjent med $1 pr. 10 point, så de fordobles sammen med priserne (2026-12-15). */
function upgradeV1(raw, out) {
  const money = count(raw.money) ?? 0;
  out.money = Math.max(Math.min(2 * money, Number.MAX_SAFE_INTEGER), START_MONEY);
  const paint = isObject(raw.settings) ? raw.settings.paint : null;
  if (typeof paint === 'string') out.cars['supra-a80'] = { paint };   // del 1 kørte kun Supraen
}

const clampTo = (v, lo, hi, fallback) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : fallback);

/** En gemt tuning (del 3): trin og styrevinkel holdes inden for grænserne, trækket skal være et bilen kan få. */
function readTune(raw, car) {
  const tune = stockTune(car);
  for (const [key, max] of Object.entries(MAX_LEVEL)) tune[key] = clampTo(raw[key], 0, max, 0);
  if (typeof raw.steerKit === 'boolean') tune.steerKit = raw.steerKit;
  tune.steerDeg = clampTo(raw.steerDeg, STEER_MIN, STEER_MAX, STEER_MIN);
  if (car.driveOptions.includes(raw.drive)) tune.drive = raw.drive;
  return tune;
}

function readV2(raw, out) {
  out.money = count(raw.money) ?? out.money;
  const owned = Array.isArray(raw.ownedCars) ? raw.ownedCars.filter(id => KNOWN_CARS.has(id)) : [];
  out.ownedCars = [...new Set([STARTER_CAR, ...owned])];
  if (out.ownedCars.includes(raw.selectedCar)) out.selectedCar = raw.selectedCar;
  if (isObject(raw.cars)) {
    for (const [id, car] of Object.entries(raw.cars)) {
      if (!KNOWN_CARS.has(id) || !isObject(car)) continue;
      const kept = {};
      if (typeof car.paint === 'string') kept.paint = car.paint;
      if (isObject(car.tune)) kept.tune = readTune(car.tune, CATALOG_BY_ID.get(id));
      if (Object.keys(kept).length) out.cars[id] = kept;
    }
  }
  if (typeof raw.admin === 'boolean') out.admin = raw.admin;
  out.plate = plateOrDefault(raw.plate);
}

export function loadSave(storage) {
  const out = defaultSave();
  let raw = null;
  try { raw = JSON.parse(storageOrNull(storage)?.getItem(SAVE_KEY) ?? 'null'); } catch { raw = null; }
  if (!isObject(raw)) return out;

  out.totalPoints = count(raw.totalPoints) ?? out.totalPoints;
  readSettings(raw, out);
  if (raw.version === 2) readV2(raw, out);
  else upgradeV1(raw, out);
  return out;
}

/** Gemmer. Returnerer false (i stedet for at kaste), hvis browseren ikke vil gemme – fx når pladsen er fuld. */
export function saveGame(data, storage) {
  try {
    const target = storageOrNull(storage);
    if (!target) return false;
    target.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
