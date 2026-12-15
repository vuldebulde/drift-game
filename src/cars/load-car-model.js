// Indlæser en bilmodel (glTF med Draco-geometri og KTX2-teksturer) og gør den klar til spillet:
// hjulene bliver selvstændige (styring + rotation), glas og logo rettes, lakvarianter kan skiftes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { splitWheelParts } from './split-wheels.js';
import { plateUVs } from './plate-uv.js';
import { plateMaterial } from './plate-art.js';

const BASE = import.meta.env?.BASE_URL ?? '/';
const UP = new THREE.Vector3(0, 1, 0);
const STRIPPED_COLOR = 0x161616;   // mørk gummi/plast, når en farvetekstur fjernes

/**
 * Flytter de fire hjulgrupper ud af karosseriet og op under `root`, hver i sin egen
 * styre-node (drejer om lodret akse) med en rotations-node indeni (drejer om akslen).
 * Dele hvis navn slutter på `nonRotatingSuffix` (bremsekaliberen) styrer med, men roterer ikke.
 * `steerNodes` ({ fl: 'FL_Caliper', … }) gør det samme for noder, der ligger uden for hjulgruppen.
 * Returnerer { fl, fr, rl, rr }: { steer, spin, steerOnly }.
 */
export function findWheels(root, model) {
  root.updateMatrixWorld(true);
  const wheels = {};
  for (const [key, name] of Object.entries(model.wheelNodes)) {
    const group = root.getObjectByName(name);
    if (!group) throw new Error(`Hjulet "${name}" findes ikke i bilmodellen`);

    const steer = new THREE.Object3D();
    steer.name = `${name}:steer`;
    steer.position.copy(root.worldToLocal(group.getWorldPosition(new THREE.Vector3())));
    const spin = new THREE.Object3D();
    spin.name = `${name}:spin`;
    steer.add(spin);
    root.add(steer);

    const suffix = model.nonRotatingSuffix;
    const steerOnly = suffix ? group.children.filter(c => c.name.endsWith(suffix)) : [];
    const extraName = model.steerNodes?.[key];
    if (extraName) {
      const extra = root.getObjectByName(extraName);
      if (!extra) throw new Error(`Styre-delen "${extraName}" findes ikke i bilmodellen`);
      steerOnly.push(extra);
    }
    spin.attach(group);                                 // attach bevarer placeringen i verden
    for (const part of steerOnly) steer.attach(part);

    // Modellen kan være lavet med hjulene drejet (forhjulene står 30° i Car Concept).
    // Ret dem ud, så akslen peger langs bilens x-akse – ellers står hjulet skævt ved ligeud-kørsel.
    const axle = new THREE.Vector3(1, 0, 0).applyQuaternion(group.quaternion);
    let yaw = Math.atan2(-axle.z, axle.x);
    if (yaw > Math.PI / 2) yaw -= Math.PI;              // akslen må gerne pege mod −x (højre side)
    else if (yaw <= -Math.PI / 2) yaw += Math.PI;
    const straighten = new THREE.Quaternion().setFromAxisAngle(UP, -yaw);
    for (const o of [group, ...steerOnly]) {
      o.position.applyQuaternion(straighten);           // drej om hjulets midte (= styre-nodens origo)
      o.quaternion.premultiply(straighten);
    }

    wheels[key] = { steer, spin, steerOnly };
  }
  root.updateMatrixWorld(true);
  return wheels;
}

/** Glas uden "transmission": transmission tegner hele scenen en ekstra gang pr. billede (55 → 15 ms i grafiktesten). */
export const GLASS_OPACITY = 0.32;

/** opacity: højere end standarden for en model uden interiør, så man ikke ser ind i en hul karosse (`model.glassOpacity`). */
export function makeGlassMaterial(opacity = GLASS_OPACITY) {
  return new THREE.MeshPhysicalMaterial({
    name: 'Glas (tonet)', color: 0x0e1216, metalness: 0, roughness: 0.02,
    transparent: true, opacity, envMapIntensity: 1.4,
  });
}

/**
 * Fjerner den dyre transmission fra alle materialer. Bilens ruder (`glassNames`, materialenavne fra
 * bil-filen) bliver til vores tonede glas, også når modellen har dem som en uigennemsigtig flade (S13);
 * andet glas med transmission, fx farvede lygteglas, beholder sin farve og tekstur og bliver almindeligt gennemsigtigt.
 */
export function fixMaterials(root, glassNames = [], glassOpacity = GLASS_OPACITY) {
  const glass = makeGlassMaterial(glassOpacity);
  const fix = m => {
    if (m && glassNames.includes(m.name)) return glass;
    if (!m || !(m.transmission > 0)) return m;
    m.transmission = 0;
    m.transparent = true;
    m.needsUpdate = true;
    return m;
  };
  root.traverse(o => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map(fix) : fix(o.material);
  });
}

/**
 * Sætter spillerens nummerplade på bilen (spec §5.11). `plate` siger, hvor pladen er, på én af tre måder:
 * `{ materials: [navne] }` (meshes med det materiale), `{ nodes: [navne] }` (meshes med det navn eller under en
 * node med det navn) eller `{ mounts: [{ x, y, z, width, height, yaw?, tilt? }] }` (en ny plade i bilens rum, der
 * vender udad: z > 0 frem, z < 0 bagud). `yaw` drejer pladen om den lodrette akse og `tilt` hælder den, så toppen
 * læner ind mod bilen (begge i grader), så den ligger fladt på en skæv plade i modellen. `root` er bilens rum: +z
 * frem, y op. Pladerne får nye UV'er (plate-uv.js) og det delte plademateriale. Returnerer antallet af plader.
 */
export function applyPlate(root, plate, materialFor = plateMaterial) {
  if (!plate) return 0;
  const targets = [];
  if (plate.materials) {
    const names = new Set(plate.materials);
    root.traverse(o => { if (o.isMesh && [o.material].flat().some(m => names.has(m?.name))) targets.push(o); });
  } else if (plate.nodes) {
    const names = new Set(plate.nodes.flatMap(n => [n, THREE.PropertyBinding.sanitizeNodeName(n)]));
    const marked = new Set();
    root.traverse(o => { if (names.has(o.name)) o.traverse(c => { if (c.isMesh && !marked.has(c)) { marked.add(c); targets.push(c); } }); });
  } else if (plate.mounts) {
    const parent = root.getObjectByName('body') ?? root;
    root.updateMatrixWorld(true);
    for (const m of plate.mounts) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(m.width, m.height));
      mesh.name = 'GamePlateMount';
      mesh.position.copy(parent.worldToLocal(root.localToWorld(new THREE.Vector3(m.x, m.y, m.z))));
      const rad = THREE.MathUtils.degToRad;
      mesh.rotation.set(-rad(m.tilt ?? 0), (m.z < 0 ? Math.PI : 0) + rad(m.yaw ?? 0), 0, 'YXZ');   // bagpladen vender bagud
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      targets.push(mesh);
    }
  }

  root.updateMatrixWorld(true);
  const toCar = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const mesh of targets) {
    mesh.geometry = mesh.geometry.clone();          // to plader kan dele geometri, men skal have hver sine UV'er
    const pos = mesh.geometry.getAttribute('position');
    m.multiplyMatrices(toCar, mesh.matrixWorld);
    const points = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) v.fromBufferAttribute(pos, i).applyMatrix4(m).toArray(points, 3 * i);
    const { uv, aspect } = plateUVs(points);
    mesh.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    mesh.material = materialFor(aspect);
  }
  return targets.length;
}

/**
 * Retter enkelte egenskaber på navngivne materialer: `tweaks` = { materialnavn: { egenskab: værdi } }. Til det,
 * som omsætningen fra Sketchfab ikke rammer, fx en metallisk baglygte-linse, der skulle have været glas.
 */
export function tuneMaterials(root, tweaks = {}) {
  root.traverse(o => {
    if (!o.isMesh) return;
    for (const m of [o.material].flat()) {
      const t = m && Object.hasOwn(tweaks, m.name) ? tweaks[m.name] : null;
      if (!t) continue;
      Object.assign(m, t);
      m.needsUpdate = true;
    }
  });
}

/** Skjuler noder ud fra deres glTF-navn (GLTFLoader erstatter fx mellemrum med _). */
export function hideNodes(root, names = []) {
  const wanted = new Set(names.flatMap(n => [n, THREE.PropertyBinding.sanitizeNodeName(n)]));
  root.traverse(o => { if (wanted.has(o.name)) o.visible = false; });
}

/**
 * Fjerner teksturer, hvis navn indeholder et af `names`, fra alle materialer – fx et logo, der
 * ligger som selvlysende tekstur på fælge og paneler, eller skrift på dæksiden. Meshet bliver stående.
 */
export function stripTextures(root, names = []) {
  const matches = tex => tex?.isTexture && names.some(n => tex.name.includes(n));
  root.traverse(o => {
    if (!o.isMesh) return;
    for (const m of [o.material].flat()) {
      if (!m) continue;
      for (const key of Object.keys(m)) {
        if (!matches(m[key])) continue;
        m[key] = null;
        if (key === 'emissiveMap') m.emissive.setRGB(0, 0, 0);   // ellers lyser hele fladen hvidt
        if (key === 'map') m.color.setHex(STRIPPED_COLOR);       // ellers bliver fladen hvid (farvefaktor 1)
        m.needsUpdate = true;
      }
    }
  });
}

/**
 * Flytter hele bilen op eller ned, så dækkenes laveste punkt rører jorden (y = 0) – nogle modeller har
 * hjulene en smule over eller under. Returnerer flytningen i meter.
 */
export function seatOnTires(root, wheels) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const w of Object.values(wheels)) box.union(new THREE.Box3().setFromObject(w.spin, true));
  box.applyMatrix4(root.matrixWorld.clone().invert());
  const shift = -box.min.y;
  for (const child of root.children) child.position.y += shift;
  root.updateMatrixWorld(true);
  return shift;
}

/**
 * Lak for modeller uden lakvarianter: paint = { material, colors: [{ name, color, metalness, roughness }] }.
 * Alle flader med materialet `paint.material` males om. Returnerer { names, set(name) }.
 */
export function createPaintSwitcher(root, paint) {
  const names = new Set([paint.material].flat());    // ét lak-materiale eller flere (spoiler, spejle …)
  const materials = new Set();
  root.traverse(o => {
    if (!o.isMesh) return;
    for (const m of [o.material].flat()) if (names.has(m?.name)) materials.add(m);
  });
  return {
    names: paint.colors.map(c => c.name),
    set(name) {
      const c = paint.colors.find(p => p.name === name);
      if (!c) throw new Error(`Ukendt lak: ${name}`);
      for (const m of materials) {
        m.color.setHex(c.color);
        m.metalness = c.metalness;
        m.roughness = c.roughness;
      }
    },
  };
}

let loader = null;
function getLoader(renderer) {
  if (loader) return loader;
  const draco = new DRACOLoader().setDecoderPath(`${BASE}libs/draco/`);
  const ktx2 = new KTX2Loader().setTranscoderPath(`${BASE}libs/basis/`).detectSupport(renderer);
  loader = new GLTFLoader().setDRACOLoader(draco).setKTX2Loader(ktx2);
  return loader;
}

/** Læser lakvarianterne (KHR_materials_variants) og forbereder alle materialer, så skift er øjeblikkeligt. */
async function prepareVariants(gltf, root, model) {
  const ext = gltf.userData.gltfExtensions?.KHR_materials_variants;
  const names = ext ? ext.variants.map(v => v.name) : [];
  const entries = [];
  root.traverse(o => {
    const v = o.isMesh && o.userData.gltfExtensions?.KHR_materials_variants;
    if (v) entries.push({ mesh: o, original: o.material, mappings: v.mappings });
  });
  const indices = [...new Set(entries.flatMap(e => e.mappings.map(mp => mp.material)))];
  const materials = new Map(await Promise.all(
    indices.map(async i => [i, await gltf.parser.getDependency('material', i)]),
  ));

  return {
    names,
    set(name) {
      const vi = names.indexOf(name);
      if (vi < 0) throw new Error(`Ukendt lak: ${name}`);
      for (const e of entries) {
        const mapping = e.mappings.find(mp => mp.variants.includes(vi));
        e.mesh.material = mapping ? materials.get(mapping.material) : e.original;
        gltf.parser.assignFinalMaterial(e.mesh);
      }
      stripTextures(root, model.hideTextures);
      fixMaterials(root, model.glassMaterials, model.glassOpacity);
      tuneMaterials(root, model.materialTweaks);
    },
  };
}

/**
 * Indlæser bilen fra `url` (standard: High-udgaven). `root` har origo i tyngdepunktet ved jorden (x = midten, z = tyngdepunktet),
 * og fronten peger mod +z. `body` er karosseriet, som kan rulle/nikke uafhængigt af hjulene.
 */
export async function loadCarModel(def, ctx, url = def.model.files.high, onProgress) {
  const { model, physics } = def;
  const gltf = await getLoader(ctx.renderer).loadAsync(url, e => onProgress?.(e.loaded, e.lengthComputable ? e.total : 0));
  const scene = gltf.scene;
  scene.scale.setScalar(model.scale);
  scene.rotation.y += model.yawOffset;

  hideNodes(scene, model.hideNodes);
  stripTextures(scene, model.hideTextures);
  fixMaterials(scene, model.glassMaterials, model.glassOpacity);
  tuneMaterials(scene, model.materialTweaks);

  const root = new THREE.Group();
  root.name = def.id;
  const body = new THREE.Group();
  body.name = 'body';
  body.add(scene);
  root.add(body);
  if (model.wheelParts) splitWheelParts(root, model.wheelParts, model);   // hjul slået sammen i modellen
  const wheels = findWheels(root, model);

  // Flyt alt, så origo ligger i tyngdepunktet (ved jorden).
  const p = name => wheels[name].steer.position;
  const front = (p('fl').z + p('fr').z) / 2, rear = (p('rl').z + p('rr').z) / 2;
  const centerX = (p('fl').x + p('fr').x + p('rl').x + p('rr').x) / 4;
  const cgZ = front - physics.frontAxleToCg * (front - rear) / physics.wheelbase;
  for (const child of root.children) { child.position.x -= centerX; child.position.z -= cgZ; }
  seatOnTires(root, wheels);

  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const plates = applyPlate(root, model.plate);
  if (model.plate && plates === 0) console.warn(`${def.id}: fandt ingen nummerplade (model.plate)`);

  const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  const measured = {
    length: size.z,
    wheelbase: front - rear,
    trackFront: Math.abs(p('fl').x - p('fr').x),
    trackRear: Math.abs(p('rl').x - p('rr').x),
    wheelRadius: (p('fl').y + p('fr').y + p('rl').y + p('rr').y) / 4,
  };
  for (const key of ['wheelbase', 'trackFront', 'trackRear', 'wheelRadius']) {
    if (Math.abs(measured[key] - physics[key]) > 0.03 * physics[key]) {
      console.warn(`${def.id}: modellens ${key} er ${measured[key].toFixed(3)} m, fysikken siger ${physics[key]} m`);
    }
  }

  const variants = model.paint ? createPaintSwitcher(root, model.paint) : await prepareVariants(gltf, root, model);
  if (model.paint) variants.set(variants.names[0]);
  return {
    root, body, wheels, measured, plates,
    paintVariants: variants.names,
    setPaint: variants.set,
  };
}
