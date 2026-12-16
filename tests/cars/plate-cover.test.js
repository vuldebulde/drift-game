// Spillets plade skal dække bilens egen plade helt og ligge foran den, ellers stikker den gamle plade frem
// eller flimrer igennem. Facit er E36-modellens egne plader (materialet LicencePlate, som den deler med
// BMW-logoerne og derfor ikke kan skjules), målt med stråler i bilens mount-rum: midte, drejning, hældning,
// størrelse og hvor meget pladens overflade rejser sig over/under sit plan (relief, i meter).
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { DRIVABLE } from '../../src/cars/index.js';

const OWN_PLATES = {
  'm3-e36': [
    { centre: [0.542, 0.321, 1.970], yaw: 15.8, tilt: 5.1, width: 0.27, height: 0.141, relief: [-0.0057, 0.0108] },  // foran
    { centre: [-0.005, 0.736, -2.241], yaw: 0.1, tilt: 12.2, width: 0.26, height: 0.12, relief: [-0.0007, 0.0049] }, // bagpå
  ],
};

const rad = THREE.MathUtils.degToRad;
// Samme drejning som applyPlate i load-car-model.js.
const turn = (z, yaw = 0, tilt = 0) =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(-rad(tilt), (z < 0 ? Math.PI : 0) + rad(yaw), 0, 'YXZ'));

describe.each(Object.entries(OWN_PLATES))('%s', (id, own) => {
  const mounts = DRIVABLE[id].model.plate.mounts;

  it.each(own.map((p, i) => [i === 0 ? 'front' : 'rear', p]))('the %s game plate covers the model’s own plate and lies in front of it', (side, p) => {
    const mount = mounts.find(m => Math.sign(m.z) === Math.sign(p.centre[2]));
    const toMount = turn(mount.z, mount.yaw, mount.tilt).invert();
    const ownTurn = turn(p.centre[2], p.yaw, p.tilt);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const rz of p.relief) {
      const corner = new THREE.Vector3(sx * p.width / 2, sy * p.height / 2, rz).applyQuaternion(ownTurn).add(new THREE.Vector3(...p.centre));
      const local = corner.sub(new THREE.Vector3(mount.x, mount.y, mount.z)).applyQuaternion(toMount);
      expect(Math.abs(local.x), `${side} corner ${sx},${sy} sideways`).toBeLessThanOrEqual(mount.width / 2);
      expect(Math.abs(local.y), `${side} corner ${sx},${sy} up/down`).toBeLessThanOrEqual(mount.height / 2);
      expect(local.z, `${side} corner ${sx},${sy} must stay 2 mm behind`).toBeLessThanOrEqual(-0.002);
      expect(local.z, `${side} corner ${sx},${sy} must not float far off`).toBeGreaterThanOrEqual(-0.03);
    }
  });
});
