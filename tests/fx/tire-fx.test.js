import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createTireFx } from '../../src/fx/tire-fx.js';
import { CAR_CONCEPT } from '../../src/cars/car-concept.js';

const P = CAR_CONCEPT.physics;
const DEG = Math.PI / 180;
const a = P.frontAxleToCg, b = P.wheelbase - a;

/**
 * Kører bilen ligeud langs +z i 0,6 s med de givne glid (grader) på for- og baghjul.
 * Returnerer de tegnede spor-stykker og antal røgpuffer.
 */
function drive({ frontDeg, rearDeg, speed = 12 }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.6, -8.4);
  const fx = createTireFx(scene, P, { camera, random: () => 0.25 });
  const wheel = deg => ({ slipAngle: deg * DEG, slipRatio: 0, load: 3500 });
  const state = {
    speed, vx: 0, vz: speed,
    wheels: [wheel(frontDeg), wheel(frontDeg), wheel(rearDeg), wheel(rearDeg)],
  };
  const dt = 1 / 60;
  let z = 0;
  for (let f = 0; f < 36; f++) {
    z += speed * dt;
    fx.update(dt, { x: 0, z, yaw: 0 }, state);
  }
  const [skidMesh, smokeMesh] = fx.meshes;
  const pos = skidMesh.geometry.getAttribute('position');
  const skid = skidMesh.geometry.getAttribute('skid');
  const segs = [];
  for (let v = 0; v < pos.count; v += 4) {
    if (skid.getX(v + 2) <= 0) continue;
    segs.push({ x: (pos.getX(v + 2) + pos.getX(v + 3)) / 2, z: (pos.getZ(v + 2) + pos.getZ(v + 3)) / 2 });
  }
  return { segs, puffs: smokeMesh.count, endZ: z };
}

describe('createTireFx', () => {
  it('leaves no marks and no smoke in normal driving', () => {
    const r = drive({ frontDeg: 1, rearDeg: 2 });
    expect(r.segs).toHaveLength(0);
    expect(r.puffs).toBe(0);
  });

  it('marks and smokes behind the rear wheels in a drift', () => {
    const r = drive({ frontDeg: 2, rearDeg: 30 });
    expect(r.segs.length).toBeGreaterThan(10);
    expect(r.puffs).toBeGreaterThan(10);
    for (const s of r.segs) {
      expect(Math.abs(Math.abs(s.x) - P.trackRear / 2)).toBeLessThan(1e-4);   // på baghjulenes spor
      expect(s.z).toBeLessThanOrEqual(r.endZ - b + 1e-4);                     // ikke ved forhjulene
    }
  });

  it('lets the front wheels smoke only when they slide hard', () => {
    const light = drive({ frontDeg: 12, rearDeg: 2 });
    expect(light.segs.length).toBeGreaterThan(0);   // spor: ja
    expect(light.puffs).toBe(0);                    // røg: nej
    const hard = drive({ frontDeg: 30, rearDeg: 2 });
    expect(hard.puffs).toBeGreaterThan(0);
  });

  it('puts the marks where the wheels are when the car is turned', () => {
    const scene = new THREE.Scene();
    const fx = createTireFx(scene, P, { random: () => 0.5 });
    const state = {
      speed: 10, vx: 10, vz: 0,
      wheels: [0, 1, 2, 3].map(i => ({ slipAngle: (i >= 2 ? 30 : 0) * DEG, slipRatio: 0, load: 3500 })),
    };
    const yaw = Math.PI / 2;                    // næsen mod +x; venstre er så −z
    fx.update(1 / 60, { x: 0, z: 0, yaw }, state);
    fx.update(1 / 60, { x: 1, z: 0, yaw }, state);
    const pos = fx.meshes[0].geometry.getAttribute('position');
    const ends = [0, 1].map(s => new THREE.Vector2(
      (pos.getX(s * 4 + 2) + pos.getX(s * 4 + 3)) / 2, (pos.getZ(s * 4 + 2) + pos.getZ(s * 4 + 3)) / 2));
    const want = [[1 - b, -P.trackRear / 2], [1 - b, P.trackRear / 2]];   // bag-venstre, bag-højre
    ends.forEach((e, k) => {
      expect(e.x).toBeCloseTo(want[k][0], 4);
      expect(e.y).toBeCloseTo(want[k][1], 4);
    });
  });
});

describe('setCar', () => {
  it('puts skid marks under the new car’s wheels after setCar', () => {
    const scene = new THREE.Scene();
    const fx = createTireFx(scene, P, { camera: new THREE.PerspectiveCamera(), random: () => 0.25 });
    fx.setCar({ ...P, trackFront: 2.0, trackRear: 2.0 });
    const wheel = deg => ({ slipAngle: deg * DEG, slipRatio: 0, load: 3500 });
    const state = { speed: 12, vx: 0, vz: 12, wheels: [wheel(0), wheel(0), wheel(30), wheel(30)] };
    for (let f = 0, z = 0; f < 30; f++) fx.update(1 / 60, { x: 0, z: (z += 0.2), yaw: 0 }, state);
    const [skidMesh] = fx.meshes;
    const pos = skidMesh.geometry.getAttribute('position');
    const skid = skidMesh.geometry.getAttribute('skid');
    const xs = new Set();
    for (let v = 0; v < pos.count; v += 4) {
      if (skid.getX(v + 2) > 0) xs.add(Math.round(((pos.getX(v + 2) + pos.getX(v + 3)) / 2) * 100) / 100);
    }
    expect([...xs].sort()).toEqual([-1, 1]);
  });
});
