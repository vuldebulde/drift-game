import { describe, it, expect } from 'vitest';
import { CATALOG } from '../../src/cars/catalog.js';
import { DRIVABLE } from '../../src/cars/index.js';
import { tunedPhysics, FULL_TUNE } from '../../src/cars/tuned-physics.js';
import { stockTune } from '../../src/game/tuning.js';
import { AWD_STANDARD } from '../../src/physics/awd.js';
import { createVehicle } from '../../src/physics/vehicle.js';

const entry = id => CATALOG.find(c => c.id === id);
const physicsOf = id => DRIVABLE[id].physics;
const peak = p => Math.max(...p.engine.torqueCurve.map(([, t]) => t));

/** Sekunder fra stilstand til 100 km/t med fuld gas og automatgear (ingen hjælp). */
function zeroTo100(physics) {
  const v = createVehicle(physics, { x: 0, z: 0, yaw: 0 });
  const dt = 1 / 120;
  for (let i = 0; i < 20 * 120; i++) {
    v.step(dt, {
      throttle: 1, brake: 0, steerAngle: 0, handbrake: 0, clutch: 0, shiftUp: false, shiftDown: false,
      autoGear: true, yawAssistTorque: 0, rearGripFactor: 1,
    }, () => 0);
    if (v.state.speed * 3.6 >= 100) return i * dt;
  }
  return Infinity;
}

describe('tunedPhysics', () => {
  it.each(Object.keys(DRIVABLE))('%s: a stock tune changes nothing, and the original is never touched', id => {
    const p = physicsOf(id);
    const before = structuredClone(p);
    expect(tunedPhysics(p, entry(id), stockTune(entry(id)))).toEqual(before);
    tunedPhysics(p, entry(id), FULL_TUNE(entry(id)));
    expect(p).toEqual(before);
  });

  it('engine: the torque curve and the clutch grow with the power (Supra 280 → 800 hp)', () => {
    const p = physicsOf('supra-a80');
    const t = tunedPhysics(p, entry('supra-a80'), { ...stockTune(entry('supra-a80')), engine: 4 });
    expect(peak(t)).toBeCloseTo(peak(p) * 800 / 280, 6);
    expect(t.clutch.maxTorque).toBeCloseTo(p.clutch.maxTorque * 800 / 280, 6);
  });

  it('weight and tires: S13 loses exactly the catalogue kilos and gains the grip ratio', () => {
    const c = entry('s13'), p = physicsOf('s13');
    const t = tunedPhysics(p, c, { ...stockTune(c), weight: 3, tires: 3 });
    expect(t.mass).toBeCloseTo(p.mass - (c.weightKg - c.tuneCap.weightKg), 6);
    expect(t.inertiaYaw).toBeCloseTo(p.inertiaYaw * t.mass / p.mass, 6);
    expect(t.tire.mu).toBeCloseTo(p.tire.mu * c.tuneCap.grip / c.grip, 6);
  });

  it('steering: the kit sets the lock, without the kit the car keeps its own', () => {
    const c = entry('s13'), p = physicsOf('s13');
    expect(tunedPhysics(p, c, { ...stockTune(c), steerKit: true, steerDeg: 62 }).steering.maxAngleDeg).toBe(62);
    expect(tunedPhysics(p, c, { ...stockTune(c), steerKit: false, steerDeg: 62 }).steering.maxAngleDeg).toBe(50);
  });

  it('drivetrain: R34 as RWD has no front drive, E30 as AWD gets the standard system', () => {
    expect('awd' in tunedPhysics(physicsOf('skyline-r34'), entry('skyline-r34'),
      { ...stockTune(entry('skyline-r34')), drive: 'rwd' })).toBe(false);
    expect(tunedPhysics(physicsOf('m3-e30'), entry('m3-e30'),
      { ...stockTune(entry('m3-e30')), drive: 'awd' }).awd).toEqual(AWD_STANDARD);
  });

  it.each(['supra-a80', 'skyline-r34'])('%s: fully tuned is quicker to 100 km/h than stock', id => {
    const stock = zeroTo100(physicsOf(id));
    const tuned = zeroTo100(tunedPhysics(physicsOf(id), entry(id), FULL_TUNE(entry(id))));
    expect(tuned).toBeLessThan(stock);
  });
});
