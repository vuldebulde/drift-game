import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { splitWheelParts } from '../../src/cars/split-wheels.js';
import { findWheels } from '../../src/cars/load-car-model.js';

const HUBS = { fl: [0.78, 0.33, 1.25], fr: [-0.78, 0.33, 1.25], rl: [0.78, 0.33, -1.30], rr: [-0.78, 0.33, -1.30] };
const MODEL = {
  wheelNodes: { fl: 'WheelFL', fr: 'WheelFR', rl: 'WheelRL', rr: 'WheelRR' },
  nonRotatingSuffix: 'Caliper',
  wheelParts: { tire: 'rubber', spin: ['rubber', 'rim'], steer: ['caliper'] },
};

/** Fire ens dele (én pr. hjul) slået sammen til én geometri – som en OBJ-eksport gør. */
function fourOf(make, offset = [0, 0, 0]) {
  return Object.values(HUBS).map(([x, y, z]) => make().translate(x + Math.sign(x) * offset[0], y + offset[1], z + offset[2]));
}
const tire = () => new THREE.CylinderGeometry(0.33, 0.33, 0.24, 24).rotateZ(Math.PI / 2);
const rim = () => new THREE.CylinderGeometry(0.22, 0.22, 0.05, 16).rotateZ(Math.PI / 2);
const caliper = () => new THREE.BoxGeometry(0.06, 0.12, 0.08);

/**
 * En bil som fra Sketchfab: modellen ligger under en node, der vender den fra z-op til y-op og skalerer
 * den. Geometrien er derfor skrevet i "model-enheder" med z op.
 */
function objCar() {
  const root = new THREE.Group();
  const sketchfab = new THREE.Group();
  sketchfab.rotation.x = -Math.PI / 2;        // model-z → verden-y
  sketchfab.scale.setScalar(0.5);
  root.add(sketchfab);
  // tilbage fra verden (y op, meter) til model (z op, ×2)
  const toModel = new THREE.Matrix4().makeScale(2, 2, 2).premultiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  const mk = (name, matName, geos) => {
    const g = mergeGeometries(geos).applyMatrix4(toModel);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: matName }));
    m.name = name;
    sketchfab.add(m);
    return m;
  };
  const bumper = new THREE.BoxGeometry(1.6, 0.3, 0.2).translate(0, 0.4, 2.1);
  const tires = mk('Object_16', 'rubber', fourOf(tire));
  const rims = mk('Object_17', 'rim', [...fourOf(rim, [0.1, 0, 0]), bumper]);
  const calipers = mk('Object_9', 'caliper', fourOf(caliper, [-0.05, 0.12, 0.1]));
  const paint = mk('Object_10', 'paint', [new THREE.BoxGeometry(1.7, 0.8, 4).translate(0, 0.8, 0)]);
  root.updateMatrixWorld(true);
  return { root, tires, rims, calipers, paint };
}

const worldBox = o => new THREE.Box3().setFromObject(o, true);
const near = (v, [x, y, z]) => {
  expect(v.x).toBeCloseTo(x, 2); expect(v.y).toBeCloseTo(y, 2); expect(v.z).toBeCloseTo(z, 2);
};

describe('splitWheelParts', () => {
  it('makes one group per wheel, placed on the hub that the tyres show', () => {
    const { root } = objCar();
    splitWheelParts(root, MODEL.wheelParts, MODEL);
    for (const [key, hub] of Object.entries(HUBS)) {
      const group = root.getObjectByName(MODEL.wheelNodes[key]);
      expect(group, key).toBeDefined();
      near(group.getWorldPosition(new THREE.Vector3()), hub);
    }
  });

  it('moves every wheel part into its own wheel without moving it in the world', () => {
    const { root } = objCar();
    splitWheelParts(root, MODEL.wheelParts, MODEL);
    root.updateMatrixWorld(true);
    const fl = root.getObjectByName('WheelFL');
    const box = worldBox(fl);
    const c = box.getCenter(new THREE.Vector3());
    expect(c.y).toBeCloseTo(0.33, 2);
    expect(c.z).toBeCloseTo(1.25, 2);
    expect(c.x).toBeGreaterThan(0.7);                       // venstre forhjul (fælgen stikker lidt ud)
    expect(c.x).toBeLessThan(0.9);
    expect(box.min.y).toBeCloseTo(0, 2);                    // dækket står stadig på jorden
    expect(box.max.y).toBeCloseTo(0.66, 2);
    expect(fl.children.filter(c => c.isMesh)).toHaveLength(3);   // dæk, fælg, bremsekaliber
  });

  it('leaves parts outside the wheels in the body (a bumper sharing the rim material)', () => {
    const { root, rims } = objCar();
    const bumperTris = 12;
    splitWheelParts(root, MODEL.wheelParts, MODEL);
    expect(rims.parent).not.toBeNull();
    const tris = rims.geometry.index ? rims.geometry.index.count / 3 : rims.geometry.attributes.position.count / 3;
    expect(tris).toBe(bumperTris);
    root.updateMatrixWorld(true);
    near(worldBox(rims).getCenter(new THREE.Vector3()), [0, 0.4, 2.1]);
  });

  it('removes a mesh that only held wheel parts, and never touches other materials', () => {
    const { root, tires, paint } = objCar();
    const paintGeometry = paint.geometry;
    splitWheelParts(root, MODEL.wheelParts, MODEL);
    expect(tires.parent).toBeNull();
    expect(paint.geometry).toBe(paintGeometry);
  });

  it('names the brake calipers so findWheels lets them steer without spinning', () => {
    const { root } = objCar();
    splitWheelParts(root, MODEL.wheelParts, MODEL);
    const wheels = findWheels(root, MODEL);
    expect(wheels.fl.steerOnly.map(o => o.name)).toEqual(['WheelFLCaliper']);
    root.updateMatrixWorld(true);
    near(wheels.fl.steer.getWorldPosition(new THREE.Vector3()), HUBS.fl);
  });

  it('keeps the shared material, so paint and glass fixes still reach the wheels', () => {
    const { root, rims } = objCar();
    const material = rims.material;
    splitWheelParts(root, MODEL.wheelParts, MODEL);
    const rimPart = root.getObjectByName('WheelRR').children.find(c => c.material === material);
    expect(rimPart).toBeDefined();
  });

  it('accepts several tyre materials (a model whose front tyres each have their own)', () => {
    const root = new THREE.Group();
    const add = (matName, geos) => root.add(new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ name: matName })));
    const [fl, fr, rl, rr] = fourOf(tire);
    add('tire.l', [fl]);
    add('tire.r', [fr]);
    add('tire.back', [rl, rr]);
    add('rim', fourOf(rim, [0.1, 0, 0]));
    root.updateMatrixWorld(true);
    const parts = { tire: ['tire.l', 'tire.r', 'tire.back'], spin: ['tire.l', 'tire.r', 'tire.back', 'rim'], steer: [] };
    splitWheelParts(root, parts, MODEL);
    for (const [key, hub] of Object.entries(HUBS)) {
      const group = root.getObjectByName(MODEL.wheelNodes[key]);
      near(group.getWorldPosition(new THREE.Vector3()), hub);
      expect(group.children.length).toBe(2);       // dækket og fælgen
    }
  });

  it('finds the hubs from the tyres alone when the tyre material also holds small parts elsewhere on the car', () => {
    const root = new THREE.Group();
    const add = (matName, geos) => root.add(new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ name: matName })));
    const strayRear = new THREE.BoxGeometry(0.3, 0.1, 0.05).translate(0.5, 0.9, -2.2);    // et sort stykke på bagkofangeren
    const strayHigh = new THREE.BoxGeometry(0.05, 0.4, 0.05).translate(-0.3, 1.1, 2.0);   // en sort liste højt oppe foran
    add('rubber', [...fourOf(tire), strayRear, strayHigh]);
    const tires = root.children.at(-1);
    add('rim', fourOf(rim, [0.1, 0, 0]));
    root.updateMatrixWorld(true);
    splitWheelParts(root, MODEL.wheelParts, MODEL);
    for (const [key, hub] of Object.entries(HUBS)) {
      near(root.getObjectByName(MODEL.wheelNodes[key]).getWorldPosition(new THREE.Vector3()), hub);
    }
    expect(tires.parent).toBe(root);                 // de løse stykker bliver i karosseriet
    expect(tires.geometry.index.count / 3).toBe(24);   // 2 kasser à 12 trekanter
  });

  it('explains what is missing when the model does not have four tyres', () => {
    const { root, tires } = objCar();
    tires.material.name = 'not-rubber';
    expect(() => splitWheelParts(root, MODEL.wheelParts, MODEL)).toThrow(/rubber/);
  });
});
