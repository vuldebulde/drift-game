// Bilens fysik med tuning (del 3): en ny kopi, så fabriksbilen i src/cars aldrig ændres.
//
// Tallene kommer fra tunedStats (src/game/tuning.js) og lægges på som forhold til fabrikstallene:
// mere hk = hele momentkurven (og koblingen) ganget op; lettere = massen minus de sparede kilo, med
// inertimomenterne i samme forhold; bedre dæk = μ i forhold til grebet. Styrekittet sætter styrevinklen,
// og en ombygning af trækket tilføjer eller fjerner firehjulstrækket.

import { AWD_STANDARD } from '../physics/awd.js';
import { MAX_LEVEL, STEER_MAX, stockTune, tunedStats } from '../game/tuning.js';

/** Fuld tuning med styrekittet i bund – til tests og til at vise, hvad bilen kan blive. */
export function FULL_TUNE(car) {
  return { ...stockTune(car), ...MAX_LEVEL, steerKit: true, steerDeg: STEER_MAX };
}

/** physics: bilens fysik (src/cars/*.js); car: dens CATALOG-post; tune: som stockTune. */
export function tunedPhysics(physics, car, tune) {
  const p = structuredClone(physics);
  const stats = tunedStats(car, tune);
  const power = stats.powerHp / car.powerHp;
  p.engine.torqueCurve = p.engine.torqueCurve.map(([rpm, nm]) => [rpm, nm * power]);
  p.clutch.maxTorque *= power;

  const mass = physics.mass - (car.weightKg - stats.weightKg);
  const massRatio = mass / physics.mass;
  p.mass = mass;
  p.inertiaYaw *= massRatio;
  p.inertiaPitch *= massRatio;
  p.inertiaRoll *= massRatio;

  p.tire.mu *= stats.grip / car.grip;
  if (tune.steerKit) p.steering.maxAngleDeg = tune.steerDeg;

  if (tune.drive === 'awd') p.awd = structuredClone(physics.awd ?? AWD_STANDARD);
  else delete p.awd;
  return p;
}
