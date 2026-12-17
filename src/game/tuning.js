// Tuning (del 3): hvad hvert trin gør ved bilens tal, og hvad det koster. Ren logik (ingen three.js).
//
// Motor, vægt og dæk købes i trin, der hver flytter bilen en lige stor del af vejen fra fabrikstallene mod
// dens loft i catalog.js (tuneCap). Fuld tuning giver derfor præcis Potential.
// Et trin koster det, bilens værdi stiger. Salg giver kun 70 % af værdien, så tune-og-sælg giver altid tab.

import { rating, shopValue, roundHundred } from './rating.js';

export const MAX_LEVEL = { engine: 4, weight: 3, tires: 3 };
export const STEER_MIN = 50;
export const STEER_MAX = 65;
export const WEIGHT_STAGES = ['Stripped interior', 'Carbon bonnet & boot', 'Lexan windows & race seat'];
export const TIRE_STAGES = ['Sport tires', 'Semi-slicks', 'Competition tires'];

const MIN_STAGE_COST = 500;
const STEER_KIT_SHARE = 0.08;
const MIN_STEER_KIT_COST = 1000;
const DRIVE_SHARE = 0.15;
const MIN_DRIVE_COST = 2000;

/** En fabriksny bil. */
export function stockTune(car) {
  return { engine: 0, weight: 0, tires: 0, steerKit: false, steerDeg: STEER_MIN, drive: car.drive };
}

const toward = (stock, cap, level, max) => stock + (cap - stock) * level / max;

/** Bilens tal med tuningen: { powerHp, weightKg, grip }. */
export function tunedStats(car, tune) {
  const cap = car.tuneCap;
  return {
    powerHp: Math.round(toward(car.powerHp, cap.powerHp, tune.engine, MAX_LEVEL.engine)),
    weightKg: Math.round(toward(car.weightKg, cap.weightKg, tune.weight, MAX_LEVEL.weight)),
    grip: Math.round(toward(car.grip, cap.grip, tune.tires, MAX_LEVEL.tires) * 100) / 100,
  };
}

export function currentRating(car, tune) {
  return rating(tunedStats(car, tune));
}

/** Prisen for næste trin i category ('engine' | 'weight' | 'tires'); null, når kategorien er fuld. */
export function stageCost(car, tune, category) {
  if (tune[category] >= MAX_LEVEL[category]) return null;
  const next = { ...tune, [category]: tune[category] + 1 };
  const rise = shopValue(car, currentRating(car, next)) - shopValue(car, currentRating(car, tune));
  return Math.max(MIN_STAGE_COST, roundHundred(rise));
}

export function steerKitCost(car) {
  return Math.max(MIN_STEER_KIT_COST, roundHundred(STEER_KIT_SHARE * shopValue(car)));
}

export function driveCost(car) {
  return Math.max(MIN_DRIVE_COST, roundHundred(DRIVE_SHARE * shopValue(car)));
}
