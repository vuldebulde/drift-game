import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { findWheels, fixMaterials, hideNodes, stripTextures } from '../../src/cars/load-car-model.js';
import { CAR_CONCEPT } from '../../src/cars/car-concept.js';

const mesh = (name, material = new THREE.MeshStandardMaterial()) => {
  const m = new THREE.Mesh(new THREE.BufferGeometry(), material);
  m.name = name;
  return m;
};

/** Falsk bil med samme opbygning som modellen: forhjulene er modelleret drejet 30°. */
function fakeCar() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.name = 'BodyUnderside';
  root.add(body);
  const wheel = (name, x, z, steerDeg) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, 0.384, z);
    g.rotation.y = THREE.MathUtils.degToRad(steerDeg);
    g.add(mesh(`${name}Rim`), mesh(`${name}BrakeDisc`), mesh(`${name}BrakePad`), mesh(''));
    body.add(g);
  };
  wheel('WheelFrontL', 0.98, 1.48, 30);
  wheel('WheelFrontR', -0.98, 1.48, 30);
  wheel('WheelRearL', 0.98, -1.31, 0);
  wheel('WheelRearR', -0.98, -1.31, 0);
  body.add(mesh('License_Plate'));                    // GLTFLoader erstatter mellemrum med _
  return { root, body };
}

const isInside = (obj, ancestor) => { for (let o = obj; o; o = o.parent) if (o === ancestor) return true; return false; };

describe('findWheels', () => {
  it('finds all four wheel groups', () => {
    const { root } = fakeCar();
    const wheels = findWheels(root, CAR_CONCEPT.model);
    expect(Object.keys(wheels).sort()).toEqual(['fl', 'fr', 'rl', 'rr']);
    for (const w of Object.values(wheels)) {
      expect(w.steer).toBeInstanceOf(THREE.Object3D);
      expect(w.spin).toBeInstanceOf(THREE.Object3D);
    }
  });

  it('puts BrakePad in steerOnly and lets the rest of the wheel spin', () => {
    const { root } = fakeCar();
    const { fl } = findWheels(root, CAR_CONCEPT.model);
    expect(fl.steerOnly.map(o => o.name)).toEqual(['WheelFrontLBrakePad']);
    const pad = fl.steerOnly[0];
    const rim = root.getObjectByName('WheelFrontLRim');
    const disc = root.getObjectByName('WheelFrontLBrakeDisc');
    expect(isInside(pad, fl.steer)).toBe(true);
    expect(isInside(pad, fl.spin)).toBe(false);
    expect(isInside(rim, fl.spin)).toBe(true);
    expect(isInside(disc, fl.spin)).toBe(true);

    root.updateMatrixWorld(true);
    const padBefore = pad.getWorldQuaternion(new THREE.Quaternion());
    const rimBefore = rim.getWorldQuaternion(new THREE.Quaternion());
    fl.spin.rotation.x = 1;
    root.updateMatrixWorld(true);
    expect(pad.getWorldQuaternion(new THREE.Quaternion()).angleTo(padBefore)).toBeLessThan(1e-9);
    expect(rim.getWorldQuaternion(new THREE.Quaternion()).angleTo(rimBefore)).toBeGreaterThan(0.9);
  });

  it('moves the wheels out of the body and pivots them at the wheel centre', () => {
    const { root, body } = fakeCar();
    const wheels = findWheels(root, CAR_CONCEPT.model);
    for (const w of Object.values(wheels)) expect(isInside(w.spin, body)).toBe(false);
    expect(wheels.fl.steer.position.x).toBeCloseTo(0.98, 6);
    expect(wheels.fl.steer.position.y).toBeCloseTo(0.384, 6);
    expect(wheels.fl.steer.position.z).toBeCloseTo(1.48, 6);
  });

  it('straightens front wheels that were modelled turned', () => {
    const { root } = fakeCar();
    findWheels(root, CAR_CONCEPT.model);
    root.updateMatrixWorld(true);
    const rim = root.getObjectByName('WheelFrontLRim');
    const axle = new THREE.Vector3(1, 0, 0).applyQuaternion(rim.getWorldQuaternion(new THREE.Quaternion()));
    expect(Math.abs(axle.z)).toBeLessThan(1e-6);
    expect(Math.abs(axle.x)).toBeCloseTo(1, 6);
  });

  it('throws a clear error when a wheel is missing', () => {
    const { root } = fakeCar();
    root.getObjectByName('WheelRearR').name = 'Something';
    expect(() => findWheels(root, CAR_CONCEPT.model)).toThrow(/WheelRearR/);
  });
});

describe('fixMaterials', () => {
  it('replaces transmission glass with our tinted glass and leaves other materials alone', () => {
    const root = new THREE.Group();
    const glass = mesh('Window', new THREE.MeshPhysicalMaterial({ transmission: 1 }));
    const paintMat = new THREE.MeshPhysicalMaterial({ clearcoat: 1 });
    const paint = mesh('Paint', paintMat);
    root.add(glass, paint);
    fixMaterials(root);
    expect(glass.material.transmission).toBe(0);
    expect(glass.material.transparent).toBe(true);
    expect(glass.material.opacity).toBeCloseTo(0.32, 6);
    expect(glass.material.color.getHex()).toBe(0x0e1216);
    expect(paint.material).toBe(paintMat);
  });
});

describe('hideNodes', () => {
  it('hides nodes by their glTF name, also after GLTFLoader sanitised it', () => {
    const { root } = fakeCar();
    hideNodes(root, CAR_CONCEPT.model.hideNodes);
    expect(root.getObjectByName('License_Plate').visible).toBe(false);
    expect(root.getObjectByName('WheelFrontL').visible).toBe(true);
  });
});

describe('stripTextures', () => {
  it('removes the logo texture but keeps the mesh visible', () => {
    const logo = new THREE.Texture();
    logo.name = 'Khronos_C.ktx2';
    const rimMat = new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveMap: logo });
    const plateMat = new THREE.MeshStandardMaterial({ map: logo });
    const rim = mesh('Rim', rimMat);
    const plate = mesh('Plate', plateMat);
    const root = new THREE.Group();
    root.add(rim, plate);
    stripTextures(root, CAR_CONCEPT.model.hideTextures);
    expect(rimMat.emissiveMap).toBe(null);
    expect(rimMat.emissive.getHex()).toBe(0x000000);
    expect(plateMat.map).toBe(null);
    expect(rim.visible).toBe(true);
  });

  it('gives a surface a dark colour when its colour texture is removed, so it does not turn white', () => {
    const logo = new THREE.Texture();
    logo.name = 'Khronos_C.ktx2';
    const mat = new THREE.MeshStandardMaterial({ map: logo });   // farvefaktor hvid, som dæksiden i modellen
    const root = new THREE.Group();
    root.add(mesh('Plate', mat));
    stripTextures(root, ['Khronos_C']);
    expect(mat.color.getHex()).toBe(0x161616);
  });

  it('removes the trademark lettering on the tyre sidewalls', () => {
    const sideColour = new THREE.Texture(); sideColour.name = 'Tireside_C.ktx2';
    const sideNormal = new THREE.Texture(); sideNormal.name = 'Tireside_N.ktx2';
    const tread = new THREE.Texture(); tread.name = 'Tiretread_N.ktx2';
    const side = new THREE.MeshStandardMaterial({ map: sideColour, normalMap: sideNormal });
    const treadMat = new THREE.MeshStandardMaterial({ normalMap: tread });
    const root = new THREE.Group();
    root.add(mesh('', side), mesh('', treadMat));
    stripTextures(root, CAR_CONCEPT.model.hideTextures);
    expect(side.map).toBe(null);
    expect(side.normalMap).toBe(null);
    expect(treadMat.normalMap).toBe(tread);
  });
});
