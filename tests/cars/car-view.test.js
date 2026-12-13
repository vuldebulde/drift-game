import { describe, it, expect } from 'vitest';
import { Object3D, Vector3 } from 'three';
import { createCarView, copyPose } from '../../src/cars/car-view.js';
import { CAR_CONCEPT } from '../../src/cars/car-concept.js';

const P = CAR_CONCEPT.physics;
const a = P.frontAxleToCg, b = P.wheelbase - a;
const R = P.wheelRadius;
const staticComp = i => P.mass * 9.81 * (i < 2 ? b : a) / P.wheelbase / 2 / (i < 2 ? P.suspension.springFront : P.suspension.springRear);

function fakeModel() {
  const root = new Object3D();
  const body = new Object3D();
  body.position.y = 0.05;
  root.add(body);
  const hubs = { fl: [P.trackFront / 2, a], fr: [-P.trackFront / 2, a], rl: [P.trackRear / 2, -b], rr: [-P.trackRear / 2, -b] };
  const wheels = {};
  for (const [k, [x, z]] of Object.entries(hubs)) {
    const steer = new Object3D(); steer.position.set(x, R, z);
    const spin = new Object3D(); steer.add(spin); root.add(steer);
    wheels[k] = { steer, spin };
  }
  return { root, body, wheels };
}

function pose(o = {}) {
  const wheels = [0, 1, 2, 3].map(i => ({ omega: 0, steer: 0, compression: staticComp(i), ...(o.wheels?.[i] ?? {}) }));
  return { x: 0, z: 0, yaw: 0, heave: 0, pitch: 0, roll: 0, ...o, wheels };
}

describe('createCarView', () => {
  it('interpolates position and yaw between two physics states', () => {
    const m = fakeModel();
    const view = createCarView(m, P);
    view.sync(pose({ x: 0, z: 0, yaw: 0 }), pose({ x: 2, z: 4, yaw: 0.2 }), 0.25, 1 / 60);
    expect(m.root.position.x).toBeCloseTo(0.5, 12);
    expect(m.root.position.z).toBeCloseTo(1, 12);
    expect(m.root.rotation.y).toBeCloseTo(0.05, 12);
  });

  it('interpolates yaw the short way round', () => {
    const m = fakeModel();
    createCarView(m, P).sync(pose({ yaw: Math.PI - 0.1 }), pose({ yaw: -Math.PI + 0.1 }), 0.5, 1 / 60);
    expect(Math.abs(Math.cos(m.root.rotation.y) + 1)).toBeLessThan(1e-9);   // ≈ ±π, ikke 0
  });

  it('moves the body with heave, pitch (nose down = +) and roll (left side up = +)', () => {
    const m = fakeModel();
    createCarView(m, P).sync(pose(), pose({ heave: 0.02, pitch: 0.03, roll: -0.04 }), 1, 1 / 60);
    expect(m.body.position.y).toBeCloseTo(0.07, 12);
    expect(m.body.rotation.x).toBeCloseTo(0.03, 12);
    expect(m.body.rotation.z).toBeCloseTo(-0.04, 12);
    // næsen (+z) går ned ved positiv pitch, venstre side (+x) ned ved negativ roll
    m.root.updateMatrixWorld(true);
    const nose = m.body.localToWorld(new Vector3(0, 0, 2));
    const left = m.body.localToWorld(new Vector3(1, 0, 0));
    expect(nose.y).toBeLessThan(m.body.position.y);
    expect(left.y).toBeLessThan(m.body.position.y);
  });

  it('steers the front wheels and spins all four forward', () => {
    const m = fakeModel();
    const view = createCarView(m, P);
    const s = pose({ wheels: [{ steer: 0.3, omega: 30 }, { steer: 0.3, omega: 30 }, { omega: 30 }, { omega: 30 }] });
    view.sync(s, s, 1, 0.1);
    expect(m.wheels.fl.steer.rotation.y).toBeCloseTo(0.3, 12);
    expect(m.wheels.rl.steer.rotation.y).toBe(0);
    expect(m.wheels.fl.spin.rotation.x).toBeCloseTo(3, 12);
    view.sync(s, s, 1, 0.1);
    expect(m.wheels.rr.spin.rotation.x).toBeCloseTo(6 - 2 * Math.PI, 9);          // holdes inden for ±π
  });

  it('keeps wheels on the ground and only lifts a wheel whose spring is fully extended', () => {
    const m = fakeModel();
    const view = createCarView(m, P);
    view.sync(pose(), pose({ heave: 0.03 }), 1, 1 / 60);
    for (const k of ['fl', 'fr', 'rl', 'rr']) expect(m.wheels[k].steer.position.y).toBeCloseTo(R, 12);
    // venstre side løftet 0,1 m mere end fjederen kan strække sig: hjulet hænger i luften
    const lift = 0.1;
    const roll = (staticComp(0) + lift) / (P.trackFront / 2);
    view.sync(pose(), pose({ roll, wheels: [{ compression: 0 }, {}, { compression: 0 }, {}] }), 1, 1 / 60);
    expect(m.wheels.fl.steer.position.y).toBeCloseTo(R + lift, 9);
    expect(m.wheels.fr.steer.position.y).toBeCloseTo(R, 12);
  });
});

describe('copyPose', () => {
  it('copies what the view needs into a reusable object', () => {
    const out = pose();
    const src = pose({ x: 1, z: 2, yaw: 3, heave: 4, pitch: 5, roll: 6, wheels: [{ omega: 7, steer: 8, compression: 9 }] });
    expect(copyPose(src, out)).toBe(out);
    expect(out).toMatchObject({ x: 1, z: 2, yaw: 3, heave: 4, pitch: 5, roll: 6 });
    expect(out.wheels[0]).toMatchObject({ omega: 7, steer: 8, compression: 9 });
    expect(out.wheels[0]).not.toBe(src.wheels[0]);
  });
});
