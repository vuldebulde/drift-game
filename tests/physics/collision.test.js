import { describe, it, expect } from 'vitest';
import { carCircles, circleVsCapsule, resolveCollisions } from '../../src/physics/collision.js';
import { createVehicle } from '../../src/physics/vehicle.js';
import { CAR_CONCEPT } from '../../src/cars/car-concept.js';
import { DRIFT_PAD } from '../../src/tracks/drift-pad.js';

const P = CAR_CONCEPT.physics;
const COL = P.collision;
const DT = 1 / 120;
const flat = () => 0;
const kmh = v => v / 3.6;
const controls = (o = {}) => ({
  throttle: 0, brake: 0, steerAngle: 0, handbrake: 0, clutch: 0, shiftUp: false, shiftDown: false,
  autoGear: true, yawAssistTorque: 0, rearGripFactor: 1, ...o,
});
const allFinite = s => [s.x, s.z, s.yaw, s.vx, s.vz, s.yawRate, s.heave, s.pitch, s.roll, s.rpm,
  ...s.wheels.flatMap(w => [w.omega, w.load, w.compression])].every(Number.isFinite);

describe('carCircles', () => {
  it('puts 4 circles of half the car width along the centre line, inside the car length', () => {
    const c = carCircles({ x: 1, z: 2, yaw: 0 }, COL);
    expect(c).toHaveLength(4);
    for (const k of c) {
      expect(k.r).toBeCloseTo(COL.width / 2, 12);
      expect(k.x).toBeCloseTo(1, 12);
    }
    expect(c[0].z + c[0].r).toBeCloseTo(2 + COL.length / 2, 9);
    expect(c[3].z - c[3].r).toBeCloseTo(2 - COL.length / 2, 9);
  });

  it('turns with the car', () => {
    const c = carCircles({ x: 0, z: 0, yaw: Math.PI / 2 }, COL);
    expect(c[0].x).toBeGreaterThan(0.5);
    expect(Math.abs(c[0].z)).toBeLessThan(1e-9);
  });
});

describe('circleVsCapsule', () => {
  it('gives the normal pointing out of the barrier and the overlap depth', () => {
    const seg = { a: { x: 0, z: -10 }, b: { x: 0, z: 10 }, radius: 0.35 };
    const hit = circleVsCapsule(0.5, 3, 1, seg, {});
    expect(hit).not.toBeNull();
    expect(hit.nx).toBeCloseTo(1, 12);
    expect(hit.nz).toBeCloseTo(0, 12);
    expect(hit.depth).toBeCloseTo(1 + 0.35 - 0.5, 12);
    expect(circleVsCapsule(2, 3, 1, seg, {})).toBeNull();
  });

  it('uses the rounded end beyond the segment', () => {
    const seg = { a: { x: 0, z: 0 }, b: { x: 10, z: 0 }, radius: 0.5 };
    const hit = circleVsCapsule(-1, 0.5, 1, seg, {});
    const len = Math.hypot(-1, 0.5);
    expect(hit.nx).toBeCloseTo(-1 / len, 12);
    expect(hit.nz).toBeCloseTo(0.5 / len, 12);
    expect(hit.depth).toBeCloseTo(1.5 - len, 12);
  });
});

describe('resolveCollisions', () => {
  it('pushes the car out and reverses the approach speed with restitution 0.2', () => {
    const track = { barriers: [{ a: { x: 5, z: -10 }, b: { x: 5, z: 10 }, radius: 0.35 }], poles: [] };
    const s = { x: 5 - 0.35 - COL.width / 2 + 0.05, z: 0, yaw: 0, vx: 10, vz: 0, yawRate: 0 };
    const r = resolveCollisions(s, COL, track, P);
    expect(r.impactSpeed).toBeCloseTo(10, 9);
    expect(s.x).toBeLessThanOrEqual(5 - 0.35 - COL.width / 2 + 1e-9);
    expect(s.vx).toBeGreaterThan(-10 * 0.2 * 1.01);         // iterativ løser: inden for 1 %
    expect(s.vx).toBeLessThan(-10 * 0.2 * 0.99);
    expect(Math.abs(s.yawRate)).toBeLessThan(0.01);          // lige ind fra siden: ingen drejning
  });

  it('a hit off the centre of gravity also turns the car', () => {
    const track = { barriers: [{ a: { x: 5, z: 0.5 }, b: { x: 5, z: 10 }, radius: 0.35 }], poles: [] };
    // kun den forreste cirkel rører autoværnet
    const s = { x: 5 - 0.35 - COL.width / 2 + 0.05, z: 0, yaw: 0, vx: 10, vz: 0, yawRate: 0 };
    resolveCollisions(s, COL, track, P);
    expect(Math.abs(s.yawRate)).toBeGreaterThan(0.05);
  });

  it('tells whether the hit was with the rear or the front of the car', () => {
    const wallBehind = { barriers: [{ a: { x: -10, z: -3 }, b: { x: 10, z: -3 }, radius: 0.35 }], poles: [] };
    const rear = { x: 0, z: -3 + 0.35 + COL.length / 2 - 0.05, yaw: 0, vx: 0, vz: -3, yawRate: 0 };
    expect(resolveCollisions(rear, COL, wallBehind, P)).toMatchObject({ impactRear: true });
    const wallAhead = { barriers: [{ a: { x: -10, z: 3 }, b: { x: 10, z: 3 }, radius: 0.35 }], poles: [] };
    const front = { x: 0, z: 3 - 0.35 - COL.length / 2 + 0.05, yaw: 0, vx: 0, vz: 3, yawRate: 0 };
    expect(resolveCollisions(front, COL, wallAhead, P)).toMatchObject({ impactRear: false });
    // drejet bil: bagenden peger mod +x
    const turned = { x: 5 - 0.35 - COL.length / 2 + 0.05, z: 0, yaw: -Math.PI / 2, vx: 3, vz: 0, yawRate: 0 };
    const wallRight = { barriers: [{ a: { x: 5, z: -10 }, b: { x: 5, z: 10 }, radius: 0.35 }], poles: [] };
    expect(resolveCollisions(turned, COL, wallRight, P)).toMatchObject({ impactRear: true });
  });

  it('reports nothing when the car is clear', () => {
    const s = { x: 0, z: 0, yaw: 0, vx: 10, vz: 0, yawRate: 0 };
    expect(resolveCollisions(s, COL, DRIFT_PAD, P).impactSpeed).toBe(0);
  });
});

describe('vehicle with a track', () => {
  it('without a track there is no collision and step still returns { impactSpeed: 0 }', () => {
    const v = createVehicle(P, { x: 0, z: 0, yaw: 0 });
    expect(v.step(DT, controls(), flat)).toEqual({ impactSpeed: 0, impactRear: false });
  });

  it('250 km/h head-on into the barrier: stays inside, one big impact, all numbers finite', () => {
    const v = createVehicle(P, { x: 30, z: 0, yaw: Math.PI / 2 });       // mod +x, autoværnet ved x = 56
    v.reset({ x: 30, z: 0, yaw: Math.PI / 2 }, kmh(250));
    let big = 0, maxX = -Infinity;
    for (let i = 0; i < 240; i++) {
      const { impactSpeed } = v.step(DT, controls({ throttle: 1 }), flat, DRIFT_PAD);
      if (impactSpeed > 60) big++;
      maxX = Math.max(maxX, v.state.x);
      expect(allFinite(v.state)).toBe(true);
    }
    expect(big).toBe(1);
    expect(maxX).toBeLessThan(56);
    expect(Math.abs(v.state.x)).toBeLessThan(56);
  });

  it('sliding along a barrier at 10° loses speed but does not get stuck', () => {
    const yaw = 10 * Math.PI / 180;                                     // næsten langs autoværnet ved x = 56
    const v = createVehicle(P, { x: 53, z: -30, yaw });
    v.reset({ x: 53, z: -30, yaw }, kmh(100));
    let hit = false;
    for (let i = 0; i < 120; i++) if (v.step(DT, controls({ throttle: 0.2 }), flat, DRIFT_PAD).impactSpeed > 0) hit = true;
    expect(hit).toBe(true);
    expect(v.state.speed).toBeLessThan(kmh(100));
    expect(v.state.speed).toBeGreaterThan(0.3 * kmh(100));
    expect(v.state.x).toBeLessThan(56);
  });

  it('a lamp post pushes the car away instead of letting it through', () => {
    const track = { barriers: [], poles: [{ x: 0.3, z: 10, radius: 0.2 }] };
    const v = createVehicle(P, { x: 0, z: 0, yaw: 0 });
    v.reset({ x: 0, z: 0, yaw: 0 }, kmh(60));
    let hit = false, worst = Infinity;
    for (let i = 0; i < 240; i++) {                     // triller ind i pælen (ingen gas efter stødet)
      if (v.step(DT, controls(), flat, track).impactSpeed > 0) hit = true;
      for (const c of carCircles(v.state, COL)) worst = Math.min(worst, Math.hypot(c.x - 0.3, c.z - 10) - c.r - 0.2);
    }
    expect(hit).toBe(true);
    expect(worst).toBeGreaterThan(-0.05);
    expect(v.state.z).toBeLessThan(10);
  });
});
