import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { findWheels, fixMaterials, tuneMaterials, hideNodes, stripTextures, seatOnTires, createPaintSwitcher, applyPlate } from '../../src/cars/load-car-model.js';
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

  it('steers a brake caliper that sits beside the wheel group (steerNodes), without spinning it', () => {
    const { root, body } = fakeCar();
    const caliper = mesh('WheelFrontLCaliper');
    caliper.position.set(0.9, 0.384, 1.48);
    body.add(caliper);
    root.updateMatrixWorld(true);
    const before = caliper.getWorldPosition(new THREE.Vector3());
    const { fl } = findWheels(root, { ...CAR_CONCEPT.model, steerNodes: { fl: 'WheelFrontLCaliper' } });
    expect(isInside(caliper, fl.steer)).toBe(true);
    expect(isInside(caliper, fl.spin)).toBe(false);
    expect(fl.steerOnly).toContain(caliper);
    fl.spin.rotation.x = 1;
    root.updateMatrixWorld(true);
    expect(isInside(caliper, fl.spin)).toBe(false);
    expect(before.z).toBeCloseTo(1.48, 6);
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
  it('replaces the car’s named window glass with our tinted glass and leaves other materials alone', () => {
    const root = new THREE.Group();
    const glass = mesh('Window', new THREE.MeshPhysicalMaterial({ name: 'glass', transmission: 1 }));
    const paintMat = new THREE.MeshPhysicalMaterial({ clearcoat: 1 });
    const paint = mesh('Paint', paintMat);
    root.add(glass, paint);
    fixMaterials(root, ['glass']);
    expect(glass.material.transmission).toBe(0);
    expect(glass.material.transparent).toBe(true);
    expect(glass.material.opacity).toBeCloseTo(0.32, 6);
    expect(glass.material.color.getHex()).toBe(0x0e1216);
    expect(paint.material).toBe(paintMat);
  });

  // S13'ens ruder er en uigennemsigtig, metallisk grå flade uden transmission: de skal også blive til tonet glas.
  it('also turns named windows without transmission into our tinted glass', () => {
    const root = new THREE.Group();
    const windows = mesh('Windows', new THREE.MeshPhysicalMaterial({ name: 'Windows', metalness: 0.9, color: 0x8f8f8f }));
    root.add(windows);
    fixMaterials(root, ['Windows']);
    expect(windows.material.transparent).toBe(true);
    expect(windows.material.opacity).toBeCloseTo(0.32, 6);
    expect(windows.material.color.getHex()).toBe(0x0e1216);
  });

  // En model uden interiør (S13) får mørkere glas, så man ikke ser ind i en hul karosse.
  it('can make the glass darker for a car without an interior', () => {
    const root = new THREE.Group();
    const windows = mesh('Windows', new THREE.MeshPhysicalMaterial({ name: 'Windows' }));
    root.add(windows);
    fixMaterials(root, ['Windows'], 0.85);
    expect(windows.material.opacity).toBeCloseTo(0.85, 6);
  });

  // AE86'ens lygteglas har transmission og en rød/orange tekstur: det må ikke blive til mørkt ruder-glas.
  it('keeps the colour of a lamp lens with transmission that is not window glass, without the costly transmission', () => {
    const root = new THREE.Group();
    const map = new THREE.Texture();
    const lensMat = new THREE.MeshPhysicalMaterial({ name: 'LampCovers', transmission: 0.87, map, transparent: true });
    const lens = mesh('Tail light', lensMat);
    const glass = mesh('Window', new THREE.MeshPhysicalMaterial({ name: 'glass', transmission: 1 }));
    root.add(lens, glass);
    fixMaterials(root, ['glass']);
    expect(lens.material.name).toBe('LampCovers');
    expect(lens.material.map).toBe(map);
    expect(lens.material.transmission).toBe(0);
    expect(glass.material.color.getHex()).toBe(0x0e1216);
  });
});

describe('tuneMaterials', () => {
  it('sets the given properties on every material with that name, and leaves the others alone', () => {
    const lens = new THREE.MeshPhysicalMaterial({ name: 'Lens', metalness: 1, opacity: 0.25, transparent: true });
    const reflector = new THREE.MeshStandardMaterial({ name: 'Reflector', emissiveIntensity: 10 });
    const paint = new THREE.MeshStandardMaterial({ name: 'Paint', metalness: 1 });
    const root = new THREE.Group();
    for (const m of [lens, reflector, paint]) root.add(new THREE.Mesh(new THREE.BoxGeometry(), m));
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), [lens, paint]));
    const version = lens.version;

    tuneMaterials(root, { Lens: { metalness: 0, opacity: 0.85 }, Reflector: { emissiveIntensity: 0.3 } });

    expect(lens.metalness).toBe(0);
    expect(lens.opacity).toBe(0.85);
    expect(lens.version).toBeGreaterThan(version);   // needsUpdate
    expect(reflector.emissiveIntensity).toBe(0.3);
    expect(paint.metalness).toBe(1);
  });

  it('does nothing without tweaks', () => {
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: 'Lens' })));
    expect(() => tuneMaterials(root)).not.toThrow();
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

describe('seatOnTires', () => {
  /** Bil, hvis dæk (radius 0,33) svæver `gap` over jorden – som Supra-modellen (1 cm). */
  function floatingCar(gap) {
    const root = new THREE.Group();
    const body = new THREE.Group();
    body.add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 4).translate(0, 0.8, 0)));
    root.add(body);
    const wheels = {};
    for (const [key, x, z] of [['fl', 0.78, 1.25], ['fr', -0.78, 1.25], ['rl', 0.78, -1.3], ['rr', -0.78, -1.3]]) {
      const steer = new THREE.Object3D();
      steer.position.set(x, 0.33 + gap, z);
      const spin = new THREE.Object3D();
      spin.add(new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 32).rotateZ(Math.PI / 2)));
      steer.add(spin);
      root.add(steer);
      wheels[key] = { steer, spin, steerOnly: [] };
    }
    return { root, body, wheels };
  }

  it('lowers the whole car until the tyres touch the road', () => {
    const { root, body, wheels } = floatingCar(0.0096);
    const shift = seatOnTires(root, wheels);
    expect(shift).toBeCloseTo(-0.0096, 4);
    expect(wheels.fl.steer.position.y).toBeCloseTo(0.33, 4);
    expect(body.position.y).toBeCloseTo(-0.0096, 4);
    root.updateMatrixWorld(true);
    expect(new THREE.Box3().setFromObject(wheels.rr.spin, true).min.y).toBeCloseTo(0, 4);
  });

  it('also lifts a car whose tyres were modelled sunk into the road', () => {
    const { root, wheels } = floatingCar(-0.02);
    expect(seatOnTires(root, wheels)).toBeCloseTo(0.02, 4);
  });
});

describe('createPaintSwitcher', () => {
  const PAINT = {
    material: 'carpaint',
    colors: [
      { name: 'Super Red', color: 0xc8102e, metalness: 0, roughness: 0.35 },
      { name: 'Black', color: 0x0a0a0c, metalness: 0.2, roughness: 0.3 },
    ],
  };

  function paintedCar() {
    const root = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({ name: 'carpaint', color: 0xff0000, metalness: 1, roughness: 0.51 });
    const door = mesh('Door', paint);
    const hood = mesh('Hood', paint);
    const tyre = mesh('Tyre', new THREE.MeshStandardMaterial({ name: 'rubber', color: 0x111111 }));
    root.add(door, hood, tyre);
    return { root, paint, tyre };
  }

  it('lists the colours by name in the order of the car file', () => {
    const { root } = paintedCar();
    expect(createPaintSwitcher(root, PAINT).names).toEqual(['Super Red', 'Black']);
  });

  it('repaints every surface that uses the paint material, and only those', () => {
    const { root, paint, tyre } = paintedCar();
    createPaintSwitcher(root, PAINT).set('Black');
    expect(paint.color.getHex()).toBe(0x0a0a0c);
    expect(paint.metalness).toBeCloseTo(0.2, 6);
    expect(paint.roughness).toBeCloseTo(0.3, 6);
    expect(tyre.material.color.getHex()).toBe(0x111111);
  });

  it('refuses a colour the car does not have', () => {
    const { root } = paintedCar();
    expect(() => createPaintSwitcher(root, PAINT).set('Pink')).toThrow(/Pink/);
  });

  it('can paint several materials (a spoiler and mirrors painted apart from the body)', () => {
    const { root, paint, tyre } = paintedCar();
    const spoiler = new THREE.MeshStandardMaterial({ name: 'spoiler_paint', color: 0xff0000 });
    root.add(mesh('Spoiler', spoiler));
    createPaintSwitcher(root, { ...PAINT, material: ['carpaint', 'spoiler_paint'] }).set('Black');
    expect(paint.color.getHex()).toBe(0x0a0a0c);
    expect(spoiler.color.getHex()).toBe(0x0a0a0c);
    expect(tyre.material.color.getHex()).toBe(0x111111);
  });
});

describe('applyPlate', () => {
  /** En bil i bilens rum: root i origo, body flyttet som efter tyngdepunkts-flytningen, og en plade for og bag. */
  function plated({ yaw = 0 } = {}) {
    const root = new THREE.Group();
    const body = new THREE.Group();
    body.name = 'body';
    body.position.set(0.1, 0, -0.3);
    root.add(body);
    const scene = new THREE.Group();
    scene.rotation.y = yaw;
    body.add(scene);
    const plateMat = new THREE.MeshStandardMaterial({ name: 'LicensePlate' });
    const plate = (z, name) => {
      const m = mesh(name, plateMat);
      m.geometry = new THREE.PlaneGeometry(0.4, 0.1);
      m.position.set(0, 0.35, z);
      scene.add(m);
      return m;
    };
    // Med yaw = π peger modellens front mod −z: forpladen ligger så ved lokal z = −2.
    const s = yaw ? -1 : 1;
    const front = plate(s * 2, 'PlateFront'), rear = plate(-s * 2, 'PlateRear');
    scene.add(mesh('Door'));
    return { root, body, front, rear };
  }
  const shared = new THREE.MeshStandardMaterial({ name: 'GamePlate' });
  const stub = aspects => aspect => { aspects.push(aspect); return shared; };
  /** u ved pladens venstre og højre kant i bilens rum (x −0,2 og 0,2 efter body-flytningen). */
  function uAtCarX(root, m) {
    root.updateMatrixWorld(true);
    const pos = m.geometry.getAttribute('position'), uv = m.geometry.getAttribute('uv');
    const pts = [];
    for (let i = 0; i < pos.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      pts.push([p.x, uv.getX(i)]);
    }
    pts.sort((a, b) => a[0] - b[0]);
    return [pts[0][1], pts.at(-1)[1]];
  }

  it('gives meshes with the plate material the shared plate material and new UVs', () => {
    const { root, front, rear } = plated();
    const aspects = [];
    expect(applyPlate(root, { materials: ['LicensePlate'] }, stub(aspects))).toBe(2);
    expect(front.material).toBe(shared);
    expect(rear.material).toBe(shared);
    expect(root.getObjectByName('Door').material).not.toBe(shared);
    expect(aspects[0]).toBeCloseTo(4, 6);
    const [left, right] = uAtCarX(root, front);
    expect(left).toBeCloseTo(0, 6);
    expect(right).toBeCloseTo(1, 6);
    const [rl, rr] = uAtCarX(root, rear);
    expect(rl).toBeCloseTo(1, 6);
    expect(rr).toBeCloseTo(0, 6);
  });

  it('finds plates by node name too', () => {
    const { root, front, rear } = plated();
    expect(applyPlate(root, { nodes: ['PlateRear'] }, stub([]))).toBe(1);
    expect(rear.material).toBe(shared);
    expect(front.material).not.toBe(shared);
  });

  it('adds a plate facing outwards at each mount', () => {
    const { root, body } = plated();
    const n = applyPlate(root, { mounts: [{ x: 0, y: 0.4, z: -2.2, width: 0.52, height: 0.11 }] }, stub([]));
    expect(n).toBe(1);
    const added = body.children.find(o => o.material === shared);
    root.updateMatrixWorld(true);
    expect(added.getWorldPosition(new THREE.Vector3()).toArray().map(v => +v.toFixed(6))).toEqual([0, 0.4, -2.2]);
    expect(added.getWorldDirection(new THREE.Vector3()).z).toBeCloseTo(-1, 6);
    const [left, right] = uAtCarX(root, added);
    expect(left).toBeCloseTo(1, 6);
    expect(right).toBeCloseTo(0, 6);
  });

  it('turns a mount by yaw and tilt (degrees) to lie flat on an angled plate in the model', () => {
    const { root, body } = plated();
    const n = applyPlate(root, { mounts: [
      { x: 0.5, y: 0.32, z: 2.0, width: 0.25, height: 0.135, yaw: 15 },
      { x: 0, y: 0.74, z: -2.25, width: 0.27, height: 0.13, tilt: 12 },
    ] }, stub([]));
    expect(n).toBe(2);
    root.updateMatrixWorld(true);
    const [front, rear] = body.children.filter(o => o.material === shared);
    const deg = d => d * Math.PI / 180;
    const facing = m => m.getWorldDirection(new THREE.Vector3()).toArray();
    facing(front).forEach((v, i) => expect(v).toBeCloseTo([Math.sin(deg(15)), 0, Math.cos(deg(15))][i], 6));
    facing(rear).forEach((v, i) => expect(v).toBeCloseTo([0, Math.sin(deg(12)), -Math.cos(deg(12))][i], 6));
    expect(front.getWorldPosition(new THREE.Vector3()).toArray().map(v => +v.toFixed(6))).toEqual([0.5, 0.32, 2]);
    const [left, right] = uAtCarX(root, front);
    expect(left).toBeCloseTo(0, 6);
    expect(right).toBeCloseTo(1, 6);
  });

  it('works in the car space: a model turned by yawOffset still reads right', () => {
    const { root, front } = plated({ yaw: Math.PI });
    applyPlate(root, { materials: ['LicensePlate'] }, stub([]));
    root.updateMatrixWorld(true);
    expect(front.getWorldPosition(new THREE.Vector3()).z).toBeGreaterThan(0);
    const [left, right] = uAtCarX(root, front);
    expect(left).toBeCloseTo(0, 6);
    expect(right).toBeCloseTo(1, 6);
  });

  it('gives two meshes that share one geometry their own UVs', () => {
    const { root, front, rear } = plated();
    rear.geometry = front.geometry;
    applyPlate(root, { materials: ['LicensePlate'] }, stub([]));
    expect(rear.geometry).not.toBe(front.geometry);
    expect(uAtCarX(root, front)[0]).toBeCloseTo(0, 6);
    expect(uAtCarX(root, rear)[0]).toBeCloseTo(1, 6);
  });
});
