import { describe, it, expect } from 'vitest';
import { engineTorque, createDrivetrain } from '../../src/physics/drivetrain.js';
import { CAR_CONCEPT } from '../../src/cars/car-concept.js';

const P = CAR_CONCEPT.physics;
const RPM = 60 / (2 * Math.PI);
const DT = 1 / 480;
const overall = gear => P.gearbox.ratios[gear - 1] * P.gearbox.finalDrive;

describe('engineTorque', () => {
  it('interpolates the torque curve linearly', () => {
    expect(engineTorque(2000, 1, P.engine)).toBeCloseTo(255, 9);      // halfway 210 → 300
    expect(engineTorque(5000, 0.5, P.engine)).toBeCloseTo(180, 9);
    expect(engineTorque(500, 1, P.engine)).toBeCloseTo(210, 9);       // below the curve: first point
  });

  it('gives no torque at zero throttle', () => {
    expect(engineTorque(4000, 0, P.engine)).toBe(0);
  });
});

describe('createDrivetrain', () => {
  it('never revs past redline + 50, even with the wheels forcing it', () => {
    const d = createDrivetrain(P);
    d.gear = 2;
    let max = 0;
    for (let i = 0; i < 480 * 3; i++) {
      d.update(DT, { throttle: 1, clutchPedal: 1, wheelOmegaDriven: 0 });
      max = Math.max(max, d.rpm);
    }
    const tooFast = 10000 / RPM / overall(2);
    for (let i = 0; i < 480; i++) {
      d.update(DT, { throttle: 1, clutchPedal: 0, wheelOmegaDriven: tooFast, drivenInertia: Infinity });
      max = Math.max(max, d.rpm);
    }
    expect(max).toBeLessThanOrEqual(P.engine.redlineRpm + 50);
  });

  it('auto-shifts 1 → 2 above 92 % of redline, not below', () => {
    const at = rpm => {
      const d = createDrivetrain(P);
      d.gear = 1;
      d.rpm = rpm;
      d.update(DT, { throttle: 1, wheelOmegaDriven: rpm / RPM / overall(1), auto: true });
      return d.gear;
    };
    expect(at(0.92 * P.engine.redlineRpm + 100)).toBe(2);
    expect(at(0.92 * P.engine.redlineRpm - 300)).toBe(1);
  });

  it('does not upshift on wheelspin when the road speed is too low for the next gear', () => {
    const d = createDrivetrain(P);
    d.gear = 2;
    d.rpm = 7300;
    const spinning = 7300 / RPM / overall(2);
    const road = 3200 / RPM / overall(3);                  // fine for 2nd (≈4240 rpm), too slow for 3rd
    d.update(DT, { throttle: 1, wheelOmegaDriven: spinning, groundOmega: road, auto: true });
    expect(d.gear).toBe(2);
  });

  it('stays in 2nd in a slow drift where the spinning wheels keep the revs up, but downshifts when slowing down', () => {
    const downRpm = P.gearbox.autoDownRpmFrac * P.engine.redlineRpm;
    const road = 0.8 * downRpm / RPM / overall(2);        // farten over vejen er lav nok til 1. gear
    const drift = createDrivetrain(P);
    drift.gear = 2;
    drift.rpm = 5500;
    drift.update(DT, { throttle: 1, wheelOmegaDriven: 5500 / RPM / overall(2), groundOmega: road, auto: true });
    expect(drift.gear).toBe(2);

    const slowing = createDrivetrain(P);
    slowing.gear = 2;
    slowing.rpm = 0.8 * downRpm;
    slowing.update(DT, { throttle: 0, wheelOmegaDriven: road, groundOmega: road, auto: true });
    expect(slowing.gear).toBe(1);
  });

  it('clutch kick: revs rise with the pedal down, and dumping it gives the wheels > 2× steady torque', () => {
    const wheel = 1500 / RPM / overall(2);                 // wheels at 1500 rpm in 2nd gear
    const held = { wheelOmegaDriven: wheel, drivenInertia: Infinity };

    const steady = createDrivetrain(P);
    steady.gear = 2;
    steady.rpm = 1500;
    let steadyTorque = 0;
    for (let i = 0; i < 48; i++) steadyTorque = steady.update(DT, { ...held, throttle: 1, clutchPedal: 0 }).driveTorque;

    const kick = createDrivetrain(P);
    kick.gear = 2;
    kick.rpm = 1500;
    for (let i = 0; i < 480; i++) kick.update(DT, { ...held, throttle: 1, clutchPedal: 1 });
    expect(kick.rpm).toBeGreaterThan(0.9 * P.engine.redlineRpm);
    const kickTorque = kick.update(DT, { ...held, throttle: 1, clutchPedal: 0 }).driveTorque;

    expect(steadyTorque).toBeGreaterThan(0);
    expect(kickTorque).toBeGreaterThan(2 * steadyTorque);
  });

  it('idles without stalling in gear at a standstill', () => {
    const d = createDrivetrain(P);
    d.gear = 1;
    for (let i = 0; i < 480 * 3; i++) d.update(DT, { throttle: 0, wheelOmegaDriven: 0 });
    expect(d.rpm).toBeGreaterThan(0.8 * P.engine.idleRpm);
    expect(d.rpm).toBeLessThan(1.2 * P.engine.idleRpm);
  });

  it('at full throttle gives the whole torque curve: the curve is already measured after friction', () => {
    const d = createDrivetrain(P);
    d.gear = 3;
    const wheel = 4000 / RPM / overall(3);
    d.rpm = 4000;
    let torque = 0;
    for (let i = 0; i < 480; i++) {
      torque = d.update(DT, { throttle: 1, wheelOmegaDriven: wheel, drivenInertia: Infinity }).driveTorque;
    }
    const full = engineTorque(4000, 1, P.engine) * overall(3) * P.gearbox.efficiency;
    expect(torque).toBeCloseTo(full, 0);
  });

  it('still brakes with the engine at zero throttle', () => {
    const d = createDrivetrain(P);
    d.gear = 3;
    const wheel = 4000 / RPM / overall(3);
    d.rpm = 4000;
    let torque = 0;
    for (let i = 0; i < 480; i++) {
      torque = d.update(DT, { throttle: 0, wheelOmegaDriven: wheel, drivenInertia: Infinity }).driveTorque;
    }
    expect(torque).toBeLessThan(-0.5 * P.engine.frictionTorque * overall(3));
  });

  it('launches at full throttle like a driver: the engine holds about half the redline while the clutch slips', () => {
    const d = createDrivetrain(P);
    d.gear = 1;
    let rpm = 0;
    for (let i = 0; i < 480; i++) { d.update(DT, { throttle: 1, wheelOmegaDriven: 0, drivenInertia: Infinity }); rpm = d.rpm; }
    expect(rpm).toBeGreaterThan(0.4 * P.engine.redlineRpm);
    expect(rpm).toBeLessThan(0.65 * P.engine.redlineRpm);
  });

  it('pulls away gently on a little throttle, without revving up', () => {
    const d = createDrivetrain(P);
    d.gear = 1;
    let out = null;
    for (let i = 0; i < 480; i++) out = d.update(DT, { throttle: 0.25, wheelOmegaDriven: 0, drivenInertia: Infinity });
    expect(d.rpm).toBeLessThan(0.3 * P.engine.redlineRpm);
    expect(out.driveTorque).toBeGreaterThan(0);
  });

  it('rev-matches on a shift, so a downshift does not jerk the rear wheels', () => {
    const d = createDrivetrain(P);
    d.gear = 4;
    const wheel = 3000 / RPM / overall(4);
    d.rpm = 3000;
    d.update(DT, { throttle: 0, wheelOmegaDriven: wheel, shiftDown: true });
    expect(d.gear).toBe(3);
    expect(d.rpm).toBeCloseTo(wheel * overall(3) * RPM, 0);
    for (let i = 0; i < 480; i++) {
      const { driveTorque } = d.update(DT, { throttle: 0, wheelOmegaDriven: wheel });
      expect(Math.abs(driveTorque)).toBeLessThan(P.engine.frictionTorque * overall(3) * 1.5);
    }
  });

  it('drives backwards in reverse', () => {
    const d = createDrivetrain(P);
    d.gear = -1;
    let driveTorque = 0;     // koblingen griber, når motoren er oppe i omdrejninger (som en igangsætning)
    for (let i = 0; i < 120; i++) ({ driveTorque } = d.update(DT, { throttle: 1, wheelOmegaDriven: 0, drivenInertia: Infinity }));
    expect(driveTorque).toBeLessThan(0);
  });
});
