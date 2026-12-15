// Deler hjulene ud af en model, hvor de ikke er selvstændige dele.
//
// Modeller, der har været en tur gennem OBJ (fx mange fra Sketchfab), har alle dele med samme materiale
// slået sammen: alle fire dæk er ét mesh, alle fire fælge et andet. Så kan hjulene ikke dreje hver for sig.
// Her findes hjulene ud fra dækkene, og hver sammenhængende del ("ø" af trekanter) i hjulenes materialer
// flyttes over i det hjul, den ligger inden i. Bagefter ser modellen ud, som om den havde hjulgrupper –
// og findWheels kan tage over.
import * as THREE from 'three';

const LATERAL_MARGIN = 0.06;   // m – fælgen stikker lidt ud over dækket
const RADIAL_MARGIN = 0.01;    // m
const KEYS = ['fl', 'fr', 'rl', 'rr'];

/** Hver trekants ø: trekanter, der deler et hjørne, hører til samme del. */
function triangleIslands(geometry) {
  const index = geometry.index;
  const triCount = index ? index.count / 3 : geometry.attributes.position.count / 3;
  const vertexOf = index ? k => index.getX(k) : k => k;
  const parent = new Int32Array(geometry.attributes.position.count).map((_, i) => i);
  const find = a => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  for (let t = 0; t < triCount; t++) {
    const a = find(vertexOf(3 * t));
    for (let k = 1; k < 3; k++) {
      const b = find(vertexOf(3 * t + k));
      if (a !== b) parent[b] = a;
    }
  }
  const island = new Int32Array(triCount);
  for (let t = 0; t < triCount; t++) island[t] = find(vertexOf(3 * t));
  return { island, triCount, vertexOf };
}

/** En ny geometri med kun de valgte trekanter (alle attributter med, hjørnerne nummereret forfra). */
function subsetGeometry(geometry, triangles, vertexOf) {
  const remap = new Map();
  const indices = [];
  for (const t of triangles) {
    for (let k = 0; k < 3; k++) {
      const v = vertexOf(3 * t + k);
      if (!remap.has(v)) remap.set(v, remap.size);
      indices.push(remap.get(v));
    }
  }
  const out = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(geometry.attributes)) {
    const size = attr.itemSize;
    const array = new attr.array.constructor(remap.size * size);
    const src = attr.isInterleavedBufferAttribute ? attr.data.array : attr.array;
    const stride = attr.isInterleavedBufferAttribute ? attr.data.stride : size;
    const offset = attr.isInterleavedBufferAttribute ? attr.offset : 0;
    for (const [from, to] of remap) {
      for (let c = 0; c < size; c++) array[to * size + c] = src[from * stride + offset + c];
    }
    out.setAttribute(name, new THREE.BufferAttribute(array, size, attr.normalized));
  }
  out.setIndex(indices);
  return out;
}

/**
 * parts: { tire, spin: [...], steer: [...] } – materialenavne. `tire` (ét navn eller en liste, hvis dækkene har
 * hver sit materiale) giver hjulenes placering; dele i
 * `spin` drejer med hjulet, dele i `steer` (bremsekaliberen) styrer kun. model.wheelNodes giver gruppernes
 * navne, model.nonRotatingSuffix kaliberens navn. root: bilens rod (+z frem, +x venstre, y op).
 */
export function splitWheelParts(root, parts, model) {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4();
  const rootInverse = root.matrixWorld.clone().invert();
  const meshes = [];
  root.traverse(o => { if (o.isMesh && !Array.isArray(o.material)) meshes.push(o); });
  const steerSet = new Set(parts.steer ?? []);
  const tireNames = [parts.tire].flat();
  const wanted = new Set([...tireNames, ...(parts.spin ?? []), ...steerSet]);

  // 1. Dækkene: deres øer i rodens rum, delt i fire efter side og ende. Hvert hjuls ramme er den største ø
  //    plus de øer, der rører den; løse småstykker andre steder i dækmaterialet (en sort liste, en kofangerdel)
  //    flytter så ikke navet.
  const v = new THREE.Vector3();
  const tireMeshes = meshes.filter(m => tireNames.includes(m.material.name));
  const all = new THREE.Box3();
  const tireIslands = [];
  for (const m of tireMeshes) {
    toRoot.multiplyMatrices(rootInverse, m.matrixWorld);
    const pos = m.geometry.attributes.position;
    const { island, triCount, vertexOf } = triangleIslands(m.geometry);
    const byId = new Map();
    for (let t = 0; t < triCount; t++) {
      let it = byId.get(island[t]);
      if (!it) byId.set(island[t], it = { box: new THREE.Box3(), tris: 0 });
      it.tris++;
      for (let k = 0; k < 3; k++) it.box.expandByPoint(v.fromBufferAttribute(pos, vertexOf(3 * t + k)).applyMatrix4(toRoot));
    }
    for (const it of byId.values()) { tireIslands.push(it); all.union(it.box); }
  }
  const mid = all.getCenter(new THREE.Vector3());
  const quarter = Object.fromEntries(KEYS.map(k => [k, []]));
  for (const it of tireIslands) {
    const c = it.box.getCenter(new THREE.Vector3());
    quarter[(c.z > mid.z ? 'f' : 'r') + (c.x > mid.x ? 'l' : 'r')].push(it);
  }
  const boxes = Object.fromEntries(KEYS.map(k => [k, new THREE.Box3()]));
  for (const k of KEYS) {
    const rest = [...quarter[k]].sort((a, b) => b.tris - a.tris);
    if (!rest.length) continue;
    boxes[k].copy(rest.shift().box);
    for (let grew = true; grew;) {
      grew = false;
      const reach = boxes[k].clone().expandByScalar(RADIAL_MARGIN);
      for (let i = rest.length - 1; i >= 0; i--) {
        if (!reach.intersectsBox(rest[i].box)) continue;
        boxes[k].union(rest[i].box);
        rest.splice(i, 1);
        grew = true;
      }
    }
  }
  const missing = KEYS.filter(k => boxes[k].isEmpty());
  if (missing.length) {
    throw new Error(`Fandt ikke fire dæk med materialet "${tireNames.join('", "')}" (mangler: ${missing.join(', ')})`);
  }

  // 2. Én gruppe pr. hjul, med origo i navet (dækkets midte).
  const groups = {};
  const zones = {};
  for (const k of KEYS) {
    const hub = boxes[k].getCenter(new THREE.Vector3());
    groups[k] = new THREE.Group();
    groups[k].name = model.wheelNodes[k];
    groups[k].position.copy(hub);
    zones[k] = boxes[k].clone().expandByVector(new THREE.Vector3(LATERAL_MARGIN, RADIAL_MARGIN, RADIAL_MARGIN));
  }

  // 3. Hver ø i hjulenes materialer flyttes til det hjul, den ligger helt inden i.
  for (const mesh of meshes.filter(m => wanted.has(m.material.name))) {
    toRoot.multiplyMatrices(rootInverse, mesh.matrixWorld);
    const geometry = mesh.geometry;
    const pos = geometry.attributes.position;
    const { island, triCount, vertexOf } = triangleIslands(geometry);
    const islandBox = new Map();
    for (let t = 0; t < triCount; t++) {
      let box = islandBox.get(island[t]);
      if (!box) islandBox.set(island[t], box = new THREE.Box3());
      for (let k = 0; k < 3; k++) box.expandByPoint(v.fromBufferAttribute(pos, vertexOf(3 * t + k)).applyMatrix4(toRoot));
    }
    const owner = new Map();
    for (const [id, box] of islandBox) owner.set(id, KEYS.find(k => zones[k].containsBox(box)) ?? 'body');

    const byOwner = new Map();
    for (let t = 0; t < triCount; t++) {
      const o = owner.get(island[t]);
      if (!byOwner.has(o)) byOwner.set(o, []);
      byOwner.get(o).push(t);
    }
    for (const k of KEYS) {
      const tris = byOwner.get(k);
      if (!tris) continue;
      const part = new THREE.Mesh(subsetGeometry(geometry, tris, vertexOf), mesh.material);
      part.geometry.applyMatrix4(toRoot).translate(-groups[k].position.x, -groups[k].position.y, -groups[k].position.z);
      part.name = steerSet.has(mesh.material.name)
        ? `${groups[k].name}${model.nonRotatingSuffix}`
        : `${groups[k].name}_${mesh.material.name}`;
      groups[k].add(part);
    }
    const body = byOwner.get('body');
    if (!body) mesh.removeFromParent();
    else if (body.length < triCount) mesh.geometry = subsetGeometry(geometry, body, vertexOf);
  }

  for (const k of KEYS) root.add(groups[k]);
  root.updateMatrixWorld(true);
  return groups;
}
