import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createShowroom, CAR_CENTRE } from '../../src/render/showroom.js';

/** Hvor bilens midte står på skærmen: 0 = venstre kant, 1 = højre kant (og 0 = bund, 1 = top). */
function onScreen(camera) {
  camera.updateMatrixWorld();
  const p = CAR_CENTRE.clone().project(camera);
  return { x: (p.x + 1) / 2, y: (p.y + 1) / 2 };
}

describe('createShowroom', () => {
  it('showroom: frames the car centre 60–70 % across in 16:9 and 4:3, a little closer in the garage', () => {
    const scene = new THREE.Scene();
    const room = createShowroom(scene);
    for (const aspect of [16 / 9, 4 / 3]) {
      const camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 3000);
      const dist = {};
      for (const place of ['menu', 'garage']) {
        room.frame(camera, place);
        const s = onScreen(camera);
        expect(s.x).toBeGreaterThanOrEqual(0.6);
        expect(s.x).toBeLessThanOrEqual(0.7);
        expect(s.y).toBeGreaterThan(0.3);
        expect(s.y).toBeLessThan(0.7);
        expect(camera.up.y).toBe(1);
        // ingen hældning af horisonten: kameraets højre-akse ligger vandret
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
        expect(Math.abs(right.y)).toBeLessThan(1e-9);
        dist[place] = camera.position.distanceTo(CAR_CENTRE);
      }
      expect(dist.garage).toBeLessThan(dist.menu);
      expect(dist.garage).toBeGreaterThan(dist.menu * 0.7);
    }
  });

  it('showroom: a floor whose edge fades out (no hard edge), which can be hidden', () => {
    const scene = new THREE.Scene();
    const room = createShowroom(scene);
    const floor = scene.getObjectByName('showroom-floor');
    expect(floor.receiveShadow).toBe(true);
    const alpha = floor.material.alphaMap;
    expect(floor.material.transparent).toBe(true);
    const { data, width, height } = alpha.image;
    const at = (x, y) => data[(y * width + x) * 4 + 1] / 255;   // alphaMap bruger den grønne kanal
    expect(at(width / 2, height / 2)).toBe(1);                   // midten er helt fast
    expect(at(width - 1, height / 2)).toBe(0);                   // kanten er helt væk
    expect(at(Math.round(width * 0.85), height / 2)).toBeGreaterThan(0);   // og imellem glider den
    expect(at(Math.round(width * 0.85), height / 2)).toBeLessThan(1);
    room.setVisible(false);
    expect(floor.visible).toBe(false);
    room.setVisible(true);
    expect(floor.visible).toBe(true);
  });
});
