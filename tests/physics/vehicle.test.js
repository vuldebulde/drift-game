import { describe, it, expect } from 'vitest';
import { createVehicle } from '../../src/physics/vehicle.js';
import { CAR_CONCEPT } from '../../src/cars/car-concept.js';
import { SUPRA_A80 } from '../../src/cars/supra-a80.js';

const P = CAR_CONCEPT.physics;
const G = 9.81;
const DT = 1 / 120;
const flat = () => 0;
const ORIGIN = { x: 0, z: 0, yaw: 0 };
const kmh = v => v / 3.6;

const controls = (o = {}) => ({
  throttle: 0, brake: 0, steerAngle: 0, handbrake: 0, clutch: 0,
  shiftUp: false, shiftDown: false, autoGear: false, yawAssistTorque: 0, ...o,
});

/** Kører `seconds` sekunder. `input` er controls eller en funktion af tiden. */
function run(v, seconds, input, each) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    const t = i * DT;
    v.step(DT, typeof input === 'function' ? input(t) : input, flat);
    if (each && each(v.state, t + DT) === false) break;
  }
}
const speed = s => Math.hypot(s.vx, s.vz);
const staticLoad = i => {
  const a = P.frontAxleToCg, b = P.wheelbase - a;
  return P.mass * G * (i < 2 ? b : a) / P.wheelbase / 2;
};
const maxAbsDrift = (v, seconds, input) => {
  let max = 0;
  run(v, seconds, input, s => { max = Math.max(max, Math.abs(s.driftAngle)); });
  return max;
};

describe('vehicle', () => {
  it('at rest stays at rest', () => {
    const v = createVehicle(P, ORIGIN);
    run(v, 5, controls());
    expect(speed(v.state)).toBeLessThan(0.01);
    expect(Math.abs(v.state.yaw)).toBeLessThan(1e-9);
  });

  it('settles to static loads', () => {
    const v = createVehicle(P, ORIGIN);
    run(v, 2, controls());
    v.state.wheels.forEach((w, i) => {
      expect(Math.abs(w.load - staticLoad(i)) / staticLoad(i)).toBeLessThan(0.02);
    });
  });

  it('accelerates plausibly: 0-100 km/h in 4-9 s', () => {
    const v = createVehicle(P, ORIGIN);
    let t100 = Infinity;
    run(v, 12, controls({ throttle: 1, autoGear: true }), (s, t) => {
      if (speed(s) >= kmh(100)) { t100 = t; return false; }
    });
    expect(t100).toBeGreaterThanOrEqual(4);
    expect(t100).toBeLessThanOrEqual(9);
  });

  it('transfers load rearward under acceleration', () => {
    const v = createVehicle(P, ORIGIN);
    run(v, 1, controls({ throttle: 1, autoGear: true }));
    const rear = v.state.wheels[2].load + v.state.wheels[3].load;
    expect(rear).toBeGreaterThan(staticLoad(2) + staticLoad(3));
  });

  it('steer left turns left (towards +x when facing +z)', () => {
    const v = createVehicle(P, ORIGIN);
    v.reset(ORIGIN, kmh(60));
    run(v, 1, controls({ steerAngle: 0.1 }));
    expect(v.state.yaw).toBeGreaterThan(0);
    expect(v.state.x).toBeGreaterThan(0);
  });

  it('rolls outward in a left turn: the right wheels carry more load', () => {
    const v = createVehicle(P, ORIGIN);
    v.reset(ORIGIN, kmh(60));
    run(v, 1, controls({ steerAngle: 0.1 }));
    const [fl, fr, rl, rr] = v.state.wheels.map(w => w.load);
    expect(fr + rr).toBeGreaterThan(fl + rl);
  });

  it('handbrake at speed induces yaw', () => {
    const v = createVehicle(P, ORIGIN);
    v.reset(ORIGIN, kmh(70));
    const drift = maxAbsDrift(v, 2, t => controls({ steerAngle: 0.08, handbrake: t < 0.5 ? 1 : 0, autoGear: true }));
    expect(drift).toBeGreaterThan(15);
  });

  it('a feint (weight shift) starts a drift', () => {
    const v = createVehicle(P, ORIGIN);
    v.reset(ORIGIN, kmh(70));
    const full = P.steering.maxAngleDeg * Math.PI / 180;
    const drift = maxAbsDrift(v, 1.5, t => (
      t < 0.4 ? controls({ steerAngle: 0.15, throttle: 0.3, autoGear: true })
        : t < 0.7 ? controls({ steerAngle: -full, throttle: 0, autoGear: true })
          : controls({ steerAngle: -full, throttle: 1, autoGear: true })
    ));
    expect(drift).toBeGreaterThan(15);
  });

  it('power-over drift is possible in 2nd gear', () => {
    const v = createVehicle(P, ORIGIN);
    v.reset(ORIGIN, kmh(50), 2);
    const drift = maxAbsDrift(v, 2, controls({ steerAngle: 0.3, throttle: 1 }));
    expect(drift).toBeGreaterThan(20);
  });

  it('rearGripFactor loosens only the rear tyres', () => {
    const corner = grip => {
      const v = createVehicle(P, ORIGIN);
      v.reset(ORIGIN, kmh(60));
      return maxAbsDrift(v, 1.5, controls({ steerAngle: 0.1, throttle: 0.3, autoGear: true, rearGripFactor: grip }));
    };
    const normal = corner(1), loose = corner(0.6);
    expect(normal).toBeLessThan(5);
    expect(loose).toBeGreaterThan(normal + 10);
  });

  it('the automatic gearbox does not shift down just because the car is sideways (48° slide at 66 km/h)', () => {
    const v = createVehicle(P, ORIGIN);
    v.reset(ORIGIN, kmh(66), 2);
    const slide = 48 * Math.PI / 180;           // fremad er +z; farten peger 48° ud til siden
    v.state.vx = kmh(66) * Math.sin(slide);
    v.state.vz = kmh(66) * Math.cos(slide);
    v.step(DT, controls({ throttle: 1, autoGear: true }), flat);
    expect(v.drivetrain.gear).toBe(2);
  });

  it('reset picks a gear the automatic gearbox keeps (no shift on the first step)', () => {
    for (const k of [30, 50, 80, 120]) {
      const v = createVehicle(P, ORIGIN);
      v.reset(ORIGIN, kmh(k));
      const gear = v.drivetrain.gear;
      v.step(DT, controls({ throttle: 0.3, autoGear: true }), flat);
      expect(v.drivetrain.gear, `${k} km/h`).toBe(gear);
      expect(v.drivetrain.shiftTimer, `${k} km/h`).toBe(0);
    }
  });

  it('fuzz: 60 s of random input stays finite and below 120 m/s', () => {
    let seed = 1;
    const rnd = () => {                                   // mulberry32
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const full = P.steering.maxAngleDeg * Math.PI / 180;
    const v = createVehicle(P, ORIGIN);
    let c = controls({ throttle: 1, handbrake: 1, steerAngle: full, autoGear: true });
    const n = Math.round(60 / DT);
    const finite = [];
    for (let i = 0; i < n; i++) {
      if (i > 240 && i % 30 === 0) {
        c = controls({
          throttle: rnd() < 0.3 ? 1 : rnd(), brake: rnd() < 0.2 ? rnd() : 0,
          steerAngle: (rnd() * 2 - 1) * full, handbrake: rnd() < 0.2 ? 1 : 0, clutch: rnd() < 0.1 ? 1 : 0,
          shiftUp: rnd() < 0.1, shiftDown: rnd() < 0.1, autoGear: rnd() < 0.5,
          yawAssistTorque: (rnd() * 2 - 1) * 3000,
        });
      } else if (i % 30 === 1) c = { ...c, shiftUp: false, shiftDown: false };
      v.step(DT, c, flat);
      expect(speed(v.state)).toBeLessThan(120);
    }
    const walk = (o, path) => {
      if (typeof o === 'number') { if (!Number.isFinite(o)) finite.push(path); }
      else if (o && typeof o === 'object') for (const [k, x] of Object.entries(o)) walk(x, `${path}.${k}`);
    };
    walk(v.state, 'state');
    expect(finite).toEqual([]);
  });

  it('is fast: 1200 steps of 1/120 s in under 120 ms', () => {
    const v = createVehicle(P, ORIGIN);
    v.reset(ORIGIN, kmh(60));
    const c = controls({ throttle: 0.6, steerAngle: 0.1, autoGear: true });
    run(v, 2, c);                                           // varm JIT'en op
    const t0 = performance.now();
    for (let i = 0; i < 1200; i++) v.step(DT, c, flat);
    expect(performance.now() - t0).toBeLessThan(120);
  });
});

describe('four-wheel drive', () => {
  const RWD = SUPRA_A80.physics;
  const AWD = { ...RWD, awd: { maxFront: 0.5, fullAtSlip: 0.1 } };
  const launch = controls({ throttle: 1, autoGear: true });

  it('rear drive: the front wheels only roll (frontShare stays 0)', () => {
    const v = createVehicle(RWD, ORIGIN);
    let most = 0;
    run(v, 1.5, launch, s => { most = Math.max(most, s.frontShare ?? 0); });
    expect(most).toBe(0);
  });

  it('four-wheel drive pulls away faster from a standstill on full throttle', () => {
    const rwd = createVehicle(RWD, ORIGIN), awd = createVehicle(AWD, ORIGIN);
    run(rwd, 1.5, launch);
    run(awd, 1.5, launch);
    expect(speed(awd.state)).toBeGreaterThan(speed(rwd.state) * 1.02);
  });

  it('four-wheel drive never sends more than maxFront forward', () => {
    const v = createVehicle(AWD, ORIGIN);
    let most = 0;
    run(v, 3, launch, s => { most = Math.max(most, s.frontShare); });
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(0.5);
  });
});
