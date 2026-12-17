// Garagen som ren logik: eje, købe, sælge, vælge og lakere biler i gemningen (save.js, version 2).
// `drivable` er id'erne på biler med model og fysik; de andre står i garagen som "Coming soon".

import { CATALOG } from '../cars/catalog.js';
import { shopPrice, sellPrice } from './rating.js';
import {
  MAX_LEVEL, STEER_MIN, STEER_MAX, stockTune, tunedStats, currentRating as ratingWith, stageCost, steerKitCost, driveCost,
} from './tuning.js';
import { STARTER_CAR } from './save.js';

/**
 * save: gemningen (ændres direkte). Returnerer garagens handlinger; ingen af dem gemmer selv –
 * det gør main.js efter en handling, der lykkedes.
 */
export function createGarage(save, { drivable, catalog = CATALOG }) {
  const byId = new Map(catalog.map(c => [c.id, c]));
  const entry = id => byId.get(id) ?? null;
  const owned = id => save.ownedCars.includes(id);
  const price = id => (entry(id) ? shopPrice(entry(id)) : 0);
  const tuneOf = id => save.cars[id]?.tune ?? stockTune(entry(id));
  const currentRating = id => ratingWith(entry(id), tuneOf(id));
  const sellValue = id => (entry(id) ? sellPrice(entry(id), currentRating(id)) : 0);

  /** Betaler og gemmer en ny tuning, hvis bilen er ejet og pengene rækker. */
  function payFor(id, cost, change) {
    if (!owned(id) || cost === null || save.money < cost) return false;
    save.money -= cost;
    save.cars[id] = { ...save.cars[id], tune: { ...tuneOf(id), ...change } };
    return true;
  }
  const canSell = id => id !== STARTER_CAR && owned(id);

  function action(id) {
    const p = price(id);
    if (!drivable.has(id)) return { kind: 'soon', price: p, missing: 0 };
    if (owned(id)) return { kind: 'drive', price: p, missing: 0 };
    if (save.money >= p) return { kind: 'buy', price: p, missing: 0 };
    return { kind: 'need', price: p, missing: p - save.money };
  }

  return {
    get money() { return save.money; },
    entry,
    owned,
    price,
    sellValue,
    canSell,
    action,

    /** Alle biler, billigste først (AE86'en er gratis); lige priser efter navn. */
    sorted() {
      return [...catalog].sort((a, b) => price(a.id) - price(b.id) || a.name.localeCompare(b.name));
    },

    buy(id) {
      if (action(id).kind !== 'buy') return false;
      save.money -= price(id);
      save.ownedCars.push(id);
      save.selectedCar = id;
      return true;
    },

    /** Salg til 70 % ved bilens nuværende Rating. Sælges den valgte bil, vælges AE86'en. */
    sell(id) {
      if (!canSell(id)) return false;
      save.money += sellValue(id);
      save.ownedCars = save.ownedCars.filter(c => c !== id);
      if (save.cars[id]) {
        const { tune, ...rest } = save.cars[id];    // tuningen følger bilen; lakken huskes som før
        save.cars[id] = rest;
      }
      if (save.selectedCar === id) save.selectedCar = STARTER_CAR;
      return true;
    },

    select(id) {
      if (!owned(id) || !drivable.has(id)) return false;
      save.selectedCar = id;
      return true;
    },

    // ---- Tuning (del 3) ----
    tuneOf,
    currentRating,
    statsOf: id => tunedStats(entry(id), tuneOf(id)),

    /** Næste trin i category ('engine' | 'weight' | 'tires'). */
    buyStage(id, category) {
      if (!Object.hasOwn(MAX_LEVEL, category) || !entry(id)) return false;
      const tune = tuneOf(id);
      return payFor(id, stageCost(entry(id), tune, category), { [category]: tune[category] + 1 });
    },

    buySteerKit(id) {
      if (!entry(id) || tuneOf(id).steerKit) return false;
      return payFor(id, steerKitCost(entry(id)), { steerKit: true });
    },

    /** Gratis, når kittet er købt; holdes mellem 50 og 65°. */
    setSteerDeg(id, deg) {
      if (!owned(id) || !tuneOf(id).steerKit || !Number.isFinite(deg)) return false;
      return payFor(id, 0, { steerDeg: Math.min(STEER_MAX, Math.max(STEER_MIN, Math.round(deg))) });
    },

    convertDrive(id, drive) {
      const car = entry(id);
      if (!car || !car.driveOptions.includes(drive) || tuneOf(id).drive === drive) return false;
      return payFor(id, driveCost(car), { drive });
    },

    paintOf(id) {
      return save.cars[id]?.paint ?? null;
    },

    setPaint(id, paint) {
      save.cars[id] = { ...save.cars[id], paint };
    },
  };
}
