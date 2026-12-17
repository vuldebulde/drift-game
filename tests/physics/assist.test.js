import { describe, it, expect } from 'vitest';
import { ASSIST_LEVELS, computeAssist, powerRatio } from '../../src/physics/assist.js';
import { createVehicle } from '../../src/physics/vehicle.js';
import { CAR_CONCEPT } from '../../src/cars/car-concept.js';
import { DRIVABLE } from '../../src/cars/index.js';
import { AE86_TRUENO } from '../../src/cars/ae86-trueno.js';
import { SUPRA_A80 } from '../../src/cars/supra-a80.js';
import { speedSteerFactor } from '../../src/input/input.js';
import { CATALOG } from '../../src/cars/catalog.js';
import { tunedPhysics, FULL_TUNE } from '../../src/cars/tuned-physics.js';
import { stockTune } from '../../src/game/tuning.js';

const P = CAR_CONCEPT.physics;
const MAX = P.steering.maxAngleDeg * Math.PI / 180;
const RAD = Math.PI / 180;
const DT = 1 / 120;
// Bilen kører mod +z (yaw 0); venstre er +x. Hastigheden lægges ud fra glidevinklen β.
const car = ({ speed = 15, driftAngle = 0, yawRate = 0 } = {}) => ({
  yaw: 0, yawRate, speed, driftAngle,
  vx: speed * Math.sin(driftAngle * RAD), vz: speed * Math.cos(driftAngle * RAD),
});

describe('ASSIST_LEVELS', () => {
  it('has five levels: Medium+ has High\'s steering help but never cuts the power', () => {
    expect(Object.keys(ASSIST_LEVELS)).toEqual(['high', 'mediumPlus', 'medium', 'low', 'off']);
    expect(ASSIST_LEVELS.mediumPlus).toMatchObject({ counterSteer: 0.9, yawDamping: 1400, spinGuardDeg: 55, initiation: 0.25, powerCutDeg: Infinity, tractionControl: true });
    expect(ASSIST_LEVELS.mediumPlus.strongCar).toBeUndefined();
    expect(ASSIST_LEVELS.mediumPlus.sustainCut).toBeUndefined();
    expect(ASSIST_LEVELS.high).toMatchObject({ counterSteer: 0.9, yawDamping: 1400, spinGuardDeg: 55, initiation: 0.25 });
    expect(ASSIST_LEVELS.medium).toMatchObject({ counterSteer: 0.6, yawDamping: 800, spinGuardDeg: 70, initiation: 0.15 });
    expect(ASSIST_LEVELS.low).toMatchObject({ counterSteer: 0.3, yawDamping: 300, spinGuardDeg: 85, initiation: 0 });
    expect(ASSIST_LEVELS.off).toMatchObject({ counterSteer: 0, yawDamping: 0, initiation: 0 });
  });
});

describe('computeAssist', () => {
  it('off: passes the steering straight through and does nothing else', () => {
    const r = computeAssist(car({ driftAngle: 30, yawRate: -1 }), 0.5, 1, 1, 'off', MAX, 0, DT, P);
    expect(r.steerAngle).toBeCloseTo(0.5 * MAX, 12);
    expect(r.yawAssistTorque).toBe(0);
    expect(r.rearGripFactor).toBe(1);
  });

  it('high: counter-steers into the slide (same sign as β, ≈ 0.9·β)', () => {
    for (const beta of [20, -20]) {
      const r = computeAssist(car({ driftAngle: beta }), 0, 0, 0, 'high', MAX, 0, DT, P);
      expect(Math.sign(r.steerAngle)).toBe(Math.sign(beta));
      expect(r.steerAngle).toBeCloseTo(0.9 * beta * RAD, 9);
    }
  });

  it('keeps the steering within the lock', () => {
    const r = computeAssist(car({ driftAngle: 50 }), 1, 0, 0, 'high', MAX, 0, DT, P);
    expect(r.steerAngle).toBeCloseTo(MAX, 12);
  });

  it('ignores the slide angle below 3 m/s', () => {
    const r = computeAssist(car({ speed: 2, driftAngle: 40 }), 0, 0, 0, 'high', MAX, 0, DT, P);
    expect(r.steerAngle).toBe(0);
  });

  it('leaves grip driving alone: no counter-steer while the rear axle is not sliding', () => {
    // Langsomt sving med greb: baghjulene kører i deres egen retning, men β ved tyngdepunktet er ~8°.
    const v = 8, r = 0.8, b = P.wheelbase - P.frontAxleToCg;
    const beta = Math.atan2(r * b, v) / RAD;
    const s = { yaw: 0, yawRate: r, speed: v, driftAngle: beta, vx: r * b, vz: v };
    const res = computeAssist(s, 0.3, 0.3, 0, 'high', MAX, 0, DT, P);
    expect(beta).toBeGreaterThan(7);
    expect(res.steerAngle).toBeCloseTo(0.3 * MAX, 12);
  });

  it('counter-steers towards where the front axle is going, not the centre of gravity', () => {
    const s = car({ driftAngle: -30, yawRate: 1 });
    const front = Math.atan2(s.vx + s.yawRate * P.frontAxleToCg, s.vz);
    const res = computeAssist(s, 0, 1, 0, 'high', MAX, 0, DT, P);
    expect(front / RAD).toBeGreaterThan(-27);              // forakslen glider mindre end tyngdepunktet
    expect(res.steerAngle).toBeCloseTo(0.9 * front, 9);
  });

  it('spin guard builds up before spinGuardDeg instead of jumping', () => {
    const tq = beta => computeAssist(car({ driftAngle: beta, yawRate: -1 }), 0, 0, 0, 'high', MAX, 0, DT, P).yawAssistTorque;
    expect(tq(45) / tq(30)).toBeGreaterThan(1.5);
    expect(tq(45) / tq(30)).toBeLessThan(3);
    expect(tq(54.9) / tq(55.1)).toBeGreaterThan(0.95);
  });

  it('damps yaw only when the rotation makes the slide bigger', () => {
    // β > 0 grows when the car yaws right (yawRate < 0)
    const growing = computeAssist(car({ driftAngle: 20, yawRate: -1 }), 0, 0, 0, 'high', MAX, 0, DT, P);
    const shrinking = computeAssist(car({ driftAngle: 20, yawRate: 1 }), 0, 0, 0, 'high', MAX, 0, DT, P);
    const small = computeAssist(car({ driftAngle: 5, yawRate: -1 }), 0, 0, 0, 'high', MAX, 0, DT, P);
    expect(growing.yawAssistTorque).toBeCloseTo(1400, 9);
    expect(shrinking.yawAssistTorque).toBe(0);
    expect(small.yawAssistTorque).toBe(0);
  });

  it('spin guard: past 55° on high the damping is at least 3× stronger', () => {
    const at30 = computeAssist(car({ driftAngle: 30, yawRate: -1 }), 0, 0, 0, 'high', MAX, 0, DT, P);
    const at60 = computeAssist(car({ driftAngle: 60, yawRate: -1 }), 0, 0, 0, 'high', MAX, 0, DT, P);
    expect(Math.abs(at60.yawAssistTorque)).toBeGreaterThanOrEqual(3 * Math.abs(at30.yawAssistTorque));
  });

  it('initiation: a handbrake pull loosens the rear for 0.4 s, once per pull', () => {
    let r = computeAssist(car(), 0, 0, 1, 'high', MAX, 0, DT, P);
    expect(r.rearGripFactor).toBeCloseTo(0.75, 12);
    let timer = r.initiationTimer;
    for (let t = DT; t < 0.6; t += DT) { r = computeAssist(car(), 0, 0, 1, 'high', MAX, timer, DT, P); timer = r.initiationTimer; }
    expect(r.rearGripFactor).toBe(1);                       // still held: no second kick
    r = computeAssist(car(), 0, 0, 0, 'high', MAX, timer, DT, P);
    r = computeAssist(car(), 0, 0, 1, 'high', MAX, r.initiationTimer, DT, P);
    expect(r.rearGripFactor).toBeCloseTo(0.75, 12);         // released and pulled again
  });

  it('initiation: throttle with big steering above 30 km/h also kicks the rear', () => {
    const fast = computeAssist(car({ speed: 10 }), 0.8, 1, 0, 'medium', MAX, 0, DT, P);
    const slow = computeAssist(car({ speed: 5 }), 0.8, 1, 0, 'medium', MAX, 0, DT, P);
    expect(fast.rearGripFactor).toBeCloseTo(0.85, 12);
    expect(slow.rearGripFactor).toBe(1);
  });

  it('high: cuts the power when the slide passes 50° on full throttle', () => {
    const r = computeAssist(car({ driftAngle: 52 }), 0, 1, 0, 'high', MAX, 0, DT, P, false);
    expect(r.powerCut).toBe(true);
    expect(r.throttleFactor).toBeLessThanOrEqual(0.25);
    const calm = computeAssist(car({ driftAngle: 40 }), 0, 1, 0, 'high', MAX, 0, DT, P, false);
    expect(calm.powerCut).toBe(false);
    expect(calm.throttleFactor).toBe(1);
  });

  it('high: the cut stays on while the throttle is held, even when the angle drops (no self-driving cycle)', () => {
    const r = computeAssist(car({ driftAngle: 30 }), 0, 1, 0, 'high', MAX, 0, DT, P, true);
    expect(r.powerCut).toBe(true);
    expect(r.throttleFactor).toBeLessThan(1);
  });

  it('high: the cut ends when the player lifts off or the car is straight again', () => {
    expect(computeAssist(car({ driftAngle: 30 }), 0, 0.1, 0, 'high', MAX, 0, DT, P, true).powerCut).toBe(false);
    expect(computeAssist(car({ driftAngle: 3 }), 0, 1, 0, 'high', MAX, 0, DT, P, true).powerCut).toBe(false);
  });

  it('only high cuts the power – the lower levels let the car spin', () => {
    for (const level of ['medium', 'low', 'off']) {
      const r = computeAssist(car({ driftAngle: 80 }), 0, 1, 0, level, MAX, 0, DT, P, false);
      expect(r.throttleFactor).toBe(1);
    }
  });
});

describe('help for cars too weak to hold a slide on their own', () => {
  const AE86 = AE86_TRUENO.physics, SUPRA = SUPRA_A80.physics;
  const weak = powerRatio(AE86) / 1.2;

  it('measures the pull in 2nd gear against the rear grip: the Supra has power to spare, the AE86 does not', () => {
    expect(powerRatio(SUPRA)).toBeGreaterThan(1.2);
    expect(powerRatio(SUPRA)).toBeLessThan(1.35);
    expect(powerRatio(CAR_CONCEPT.physics)).toBeGreaterThan(1.2);
    expect(powerRatio(AE86)).toBeGreaterThan(0.9);
    expect(powerRatio(AE86)).toBeLessThan(0.97);
    expect(powerRatio({ frontAxleToCg: 0, wheelbase: 0 })).toBe(Infinity);   // ingen motor: ingen hjælp
  });

  it('high: loosens the rear of a weak car while it slides on the throttle', () => {
    const r = computeAssist(car({ driftAngle: 20 }), 0, 1, 0, 'high', MAX, 0, DT, AE86, false);
    expect(r.rearGripFactor).toBeCloseTo(weak, 9);
    const supra = computeAssist(car({ driftAngle: 20 }), 0, 1, 0, 'high', MAX, 0, DT, SUPRA, false);
    expect(supra.rearGripFactor).toBe(1);
  });

  it('leaves a weak car alone in a grip corner, off the throttle and below High', () => {
    expect(computeAssist(car({ driftAngle: 3 }), 0, 1, 0, 'high', MAX, 0, DT, AE86, false).rearGripFactor).toBe(1);
    expect(computeAssist(car({ driftAngle: 20 }), 0, 0.3, 0, 'high', MAX, 0, DT, AE86, false).rearGripFactor).toBe(1);
    for (const level of ['medium', 'low', 'off']) {
      expect(computeAssist(car({ driftAngle: 20 }), 0, 1, 0, level, MAX, 0, DT, AE86, false).rearGripFactor).toBe(1);
    }
  });

  it('high: the handbrake kick is stronger in a weak car', () => {
    const r = computeAssist(car(), 0, 1, 1, 'high', MAX, 0, DT, AE86, false);
    expect(r.rearGripFactor).toBeCloseTo(0.75 * weak, 9);
  });

  it('high: cuts the power of a weak car at 45° instead of 50°, so holding the throttle cannot drift forever', () => {
    expect(computeAssist(car({ driftAngle: 47 }), 0, 1, 0, 'high', MAX, 0, DT, AE86, false).powerCut).toBe(true);
    expect(computeAssist(car({ driftAngle: 47 }), 0, 1, 0, 'high', MAX, 0, DT, SUPRA, false).powerCut).toBe(false);
    expect(computeAssist(car({ driftAngle: 43 }), 0, 1, 0, 'high', MAX, 0, DT, AE86, false).powerCut).toBe(false);
  });

  // Del 3: en tunet bil med meget kraft finder ellers en ligevægt lige under 50° og drifter af sig selv på fuld gas.
  it('high: cuts the power of a strong (tuned) car at 40°, a stock Supra still at 50°', () => {
    const supra = CATALOG.find(c => c.id === 'supra-a80');
    const strong = tunedPhysics(SUPRA, supra, FULL_TUNE(supra));
    expect(powerRatio(strong)).toBeGreaterThan(1.3);
    expect(powerRatio(SUPRA)).toBeLessThan(1.3);
    expect(computeAssist(car({ driftAngle: 42 }), 0, 1, 0, 'high', MAX, 0, DT, strong, false).powerCut).toBe(true);
    expect(computeAssist(car({ driftAngle: 42 }), 0, 1, 0, 'high', MAX, 0, DT, SUPRA, false).powerCut).toBe(false);
    expect(computeAssist(car({ driftAngle: 38 }), 0, 1, 0, 'high', MAX, 0, DT, strong, false).powerCut).toBe(false);
  });

  // Del 3: en fast vinkel flytter bare ligevægten ned under grænsen (anmeldelsen fandt 278 delvist tunede biler, der
  // drev af sig selv). Holdes et glid på fuld gas uden at spilleren styrer, tages kraften efter 4 s – uanset vinkel.
  it('high: a slide held on full throttle without steering loses the power after 4 s, whatever its angle', () => {
    const s = car({ driftAngle: 35 });
    let time = 0, r;
    const run = (seconds, { steer = 0, throttle = 1, level = 'high' } = {}) => {
      for (let i = 0; i < Math.round(seconds / DT); i++) {
        r = computeAssist(s, steer, throttle, 0, level, MAX, 0, DT, SUPRA, false, 1, time);
        time = r.slideTime;
      }
      return r;
    };
    expect(run(3.9).powerCut).toBe(false);
    expect(run(0.2).powerCut).toBe(true);
    time = 0;
    expect(run(6, { steer: 0.5 }).powerCut).toBe(false);          // spilleren styrer selv: han kører bilen
    time = 0;
    run(3.9);
    expect(run(0.1, { throttle: 0.6 }).slideTime).toBe(0);        // at dosere gassen starter forfra
    time = 0;
    expect(run(6, { level: 'medium' }).powerCut).toBe(false);     // kun High
  });
});

describe('Medium+ assist', () => {
  it('never takes the power, not even past 60° on full throttle or in a weak car', () => {
    for (const physics of [SUPRA_A80.physics, AE86_TRUENO.physics]) {
      const a = computeAssist(car({ driftAngle: 70, yawRate: -0.5 }), 0, 1, 0, 'mediumPlus', MAX, 0, DT, physics);
      expect(a.powerCut).toBe(false);
      expect(a.throttleFactor).toBe(1);
    }
  });

  it('loosens the rear of a weak car while it slides on the throttle, like High', () => {
    const a = computeAssist(car({ driftAngle: 20 }), 0, 1, 0, 'mediumPlus', MAX, 0, DT, AE86_TRUENO.physics);
    expect(a.rearGripFactor).toBeLessThan(1);
  });
});

const controls = (o = {}) => ({
  throttle: 0, brake: 0, steerAngle: 0, handbrake: 0, clutch: 0, shiftUp: false, shiftDown: false,
  autoGear: true, yawAssistTorque: 0, rearGripFactor: 1, ...o,
});

/**
 * 0,4 s håndbremse og 0,6 s styring ind i svinget, derefter ingen styring. Gassen: 'hold' = fuld gas hele tiden,
 * 'ease' = spilleren doserer (fuld gas under 30°, mindre over). Returnerer glidevinkler og længste drift.
 */
function handbrakeDrift(car, level, { seconds = 4.4, gas = 'hold' } = {}) {
  const v = createVehicle(car, { x: 0, z: 0, yaw: 0 });
  v.reset({ x: 0, z: 0, yaw: 0 }, 50 / 3.6);
  let timer = 0, cut = false, traction = 1, slideTime = 0, max = 0, run = 0, longest = 0, gap = 0;
  const samples = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const t = i * DT;
    const entry = t < 0.4;
    const angle = Math.abs(v.state.driftAngle);
    const raw = t < 0.6 ? 0.6 : 0, handbrake = entry ? 1 : 0;
    const throttle = gas === 'ease' && !entry ? (angle < 30 ? 1 : angle < 40 ? 0.6 : 0.2) : 1;
    const lock = car.steering.maxAngleDeg * RAD;   // bilens egen styrevinkel (styrekittet giver op til 65°)
    const a = computeAssist(v.state, raw, throttle, handbrake, level, lock, timer, DT, car, cut, traction, slideTime);
    timer = a.initiationTimer;
    cut = a.powerCut;
    traction = a.traction;
    slideTime = a.slideTime;
    v.step(DT, controls({
      steerAngle: a.steerAngle, throttle: throttle * a.throttleFactor, handbrake,
      yawAssistTorque: a.yawAssistTorque, rearGripFactor: a.rearGripFactor,
    }), () => 0);
    max = Math.max(max, angle);
    if (t > 1.4 && t < 4.4) samples.push(angle);
    // Som pointsystemet (LONG_DRIFT_BREAK): et dyk på under 0,5 s afbryder ikke en lang drift.
    const drifting = t > 1 && angle >= 10 && angle <= 110 && v.state.speed * 3.6 > 20;
    gap = drifting ? 0 : gap + DT;
    run = drifting || (run > 0 && gap < 0.5) ? run + DT : 0;
    longest = Math.max(longest, run);
  }
  return { max, samples, longest, last: Math.abs(v.state.driftAngle) };
}

/** En bil fra DRIVABLE med tuning: makeTune(catalog-post) → tune. */
function tuned(id, makeTune) {
  const entry = CATALOG.find(c => c.id === id);
  return tunedPhysics(DRIVABLE[id].physics, entry, makeTune(entry));
}

describe.each([
  ['Concept Car', CAR_CONCEPT.physics],
  ...Object.values(DRIVABLE).map(c => [c.name, c.physics]),
  // Del 3: fuldt tunet (mest kraft, mindst vægt, bedste dæk, styrekit på 68°) skal køre lige så godt.
  ...Object.values(DRIVABLE).map(c => [`${c.name} (full tune)`, tuned(c.id, FULL_TUNE)]),
  ['Nissan Skyline R34 converted to RWD', tuned('skyline-r34', e => ({ ...stockTune(e), drive: 'rwd' }))],
  ['BMW M3 E30 converted to AWD', tuned('m3-e30', e => ({ ...stockTune(e), drive: 'awd' }))],
])('assist with the car: %s', (_, car) => {

  it('high: catches a handbrake drift at full throttle without spinning', () => {
    const { max } = handbrakeDrift(car, 'high');
    expect(max).toBeLessThan(90);
  });

  it('high: holding only the throttle does not drift forever – the slide ends within 10 s', () => {
    const { longest, max } = handbrakeDrift(car, 'high', { seconds: 30 });
    expect(longest).toBeLessThan(10);
    expect(max).toBeLessThan(90);
  });

  it('high: easing off the throttle keeps the drift going for 30 s', () => {
    // 32 s: en bil med bedre dæk (del 3) kommer først sidelæns ~1 s senere på det samme korte håndbremse-tryk.
    // Kravet er det samme: driften holder sammenhængende i over 29 s.
    const { longest } = handbrakeDrift(car, 'high', { seconds: 32, gas: 'ease' });
    expect(longest).toBeGreaterThan(29);
  });

  // Fuld gas fra stilstand, et sving (3–5 s) og så ligeud, som i spillet. Før: Mustangen fandt en løkke af
  // hjulspin i 1. gear → gas-afbrydelse → op ad igen og kørte 30 km/t i resten af tiden.
  it('high: full throttle after a corner gets the car going, it is not stuck spinning in 1st gear', () => {
    const v = createVehicle(car, { x: 0, z: 0, yaw: 0 });
    let timer = 0, cut = false, traction = 1;
    for (let i = 0; i < 20 / DT; i++) {
      const raw = i * DT > 3 && i * DT < 5 ? 0.6 : 0;
      const a = computeAssist(v.state, raw * speedSteerFactor(v.state.speed), 1, 0, 'high', car.steering.maxAngleDeg * Math.PI / 180, timer, DT, car, cut, traction);
      timer = a.initiationTimer;
      cut = a.powerCut;
      traction = a.traction;
      v.step(DT, controls({
        steerAngle: a.steerAngle, throttle: a.throttleFactor,
        yawAssistTorque: a.yawAssistTorque, rearGripFactor: a.rearGripFactor,
      }), () => 0);
    }
    expect(v.state.speed * 3.6).toBeGreaterThan(100);
  });

  it('medium+: easing off the throttle keeps the drift going for 30 s', () => {
    const { longest } = handbrakeDrift(car, 'mediumPlus', { seconds: 32, gas: 'ease' });
    expect(longest).toBeGreaterThan(29);
  });

  it('off: the same input spins or straightens instead of holding', () => {
    const { max, samples } = handbrakeDrift(car, 'off');
    const held = samples.every(d => d >= 15 && d <= 60);
    expect(max > 90 || !held).toBe(true);
  });
});

// Del 3: spillerne kører mest med delvis tuning. Hver kategori alene på hvert trin, og styrekittet alene.
const PARTIAL = [
  ...[1, 2, 3, 4].map(engine => ({ engine })), ...[1, 2, 3].map(weight => ({ weight })),
  ...[1, 2, 3].map(tires => ({ tires })), { steerKit: true, steerDeg: 68 },
];

describe.each(Object.keys(DRIVABLE))('High assist with a partly tuned %s', id => {
  it.each(PARTIAL.map(p => [JSON.stringify(p), p]))('%s: holding only the throttle ends the drift within 10 s', (_, part) => {
    const { longest, max } = handbrakeDrift(tuned(id, e => ({ ...stockTune(e), ...part })), 'high', { seconds: 30 });
    expect(longest).toBeLessThan(10);
    expect(max).toBeLessThan(90);
  });
});
