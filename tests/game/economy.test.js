import { describe, it, expect } from 'vitest';
import { createVehicle } from '../../src/physics/vehicle.js';
import { computeAssist } from '../../src/physics/assist.js';
import { createScorer } from '../../src/game/scoring.js';
import { AE86_TRUENO } from '../../src/cars/ae86-trueno.js';
import { MONEY_PER_MINUTE, POINTS_PER_DOLLAR } from '../../src/game/rating.js';

const DT = 1 / 120;
const car = AE86_TRUENO.physics;
const MAX = car.steering.maxAngleDeg * Math.PI / 180;

/**
 * Ét minut "almindelig drift" med startbilen på High: fire drifts á 11 s (håndbremse-indgang ved 50 km/t,
 * 0,6 s styring, doseret gas som i assist-testene), hver efterfulgt af 4 s uden drift, så combo'en bankes.
 * Returnerer de point, minuttet gav.
 */
function ordinaryMinute() {
  const scorer = createScorer();
  const v = createVehicle(car, { x: 0, z: 0, yaw: 0 });
  for (let round = 0; round < 4; round++) {
    v.reset({ x: 0, z: 0, yaw: 0 }, 50 / 3.6);
    let timer = 0, cut = false;
    for (let i = 0; i < Math.round(11 / DT); i++) {
      const t = i * DT, angle = Math.abs(v.state.driftAngle);
      const throttle = t < 0.4 ? 1 : angle < 30 ? 1 : angle < 40 ? 0.6 : 0.2;
      const a = computeAssist(v.state, t < 0.6 ? 0.6 : 0, throttle, t < 0.4 ? 1 : 0, 'high', MAX, timer, DT, car, cut);
      timer = a.initiationTimer;
      cut = a.powerCut;
      v.step(DT, {
        throttle: throttle * a.throttleFactor, brake: 0, steerAngle: a.steerAngle, handbrake: t < 0.4 ? 1 : 0,
        clutch: 0, shiftUp: false, shiftDown: false, autoGear: true,
        yawAssistTorque: a.yawAssistTorque, rearGripFactor: a.rearGripFactor,
      }, () => 0);
      scorer.update(DT, { speedKmh: v.state.speed * 3.6, driftAngleDeg: v.state.driftAngle });
    }
    for (let i = 0; i < Math.round(4 / DT); i++) scorer.update(DT, { speedKmh: 40, driftAngleDeg: 0 });
  }
  return scorer.state.totalPoints;
}

describe('money per minute', () => {
  const points = ordinaryMinute();
  // En almindelig spiller drifter ikke perfekt hele tiden: halvdelen af den simulerede minut (mit skøn,
  // justeres efter vennernes spil). POINTS_PER_DOLLAR point = $1.
  const measured = (points / POINTS_PER_DOLLAR) * 0.5;

  it('the simulated minute with the AE86 on High earns points', () => {
    expect(points).toBeGreaterThan(5000);
  });

  // ±10 %: tallet skal være det målte, ikke kanten af et bredt bånd, så små fysik-ændringer ikke gør testen rød.
  it('MONEY_PER_MINUTE is the measured rate within ±10 %', () => {
    const msg = `measured ${measured.toFixed(0)} $/min from ${points} points`;
    expect(MONEY_PER_MINUTE, msg).toBeGreaterThan(0.9 * measured);
    expect(MONEY_PER_MINUTE, msg).toBeLessThan(1.1 * measured);
  });
});
