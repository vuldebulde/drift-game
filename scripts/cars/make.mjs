// Slanker en rå Sketchfab-bil til spillets to udgaver: High og Light (se docs/specs §5.5).
//
//   node scripts/cars/make.mjs <id>        læser scripts/cars/<id>.config.js
//
// Kører kun på Mac'en, fordi de rå filer (mockups/sketchfab-raw/) ikke er i git. De færdige filer
// (public/assets/cars/<id>/<id>-high.glb og -light.glb) committes. Nodenavne, materialer og
// placeringer bevares, så bilens definition (hjul, kalibre, lak) passer til begge udgaver.
//
// Trin: dedup (ikke materialer) og prune → weld (så trekanterne hænger sammen) → slankning pr. mesh efter planRatios
// (meshoptimizer; fejlgrænsen hæves trinvis, til budgettet holder) → teksturer som WebP, skaleret ned
// (sharp) → Draco-geometri.
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplifyPrimitive, textureCompress, draco } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import draco3d from 'draco3dgltf';
import { mkdir, stat } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { planRatios } from './plan.js';

const ERRORS = [0.0005, 0.001, 0.002, 0.004, 0.008, 0.016, 0.03, 0.06];   // meshoptimizers fejlgrænse (andel af meshets størrelse)

const triangleCount = prim => (prim.getIndices()?.getCount() ?? prim.getAttribute('POSITION').getCount()) / 3;
const meshTriangles = mesh => mesh.listPrimitives().reduce((sum, p) => sum + triangleCount(p), 0);
/** Hvor mange noder hvert mesh tegnes af: fire ens hjul er ét mesh, der tegnes fire gange. */
function instances(doc) {
  const count = new Map();
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (mesh) count.set(mesh, (count.get(mesh) ?? 0) + 1);
  }
  return count;
}
/** Trekanterne, som de tegnes (et mesh tælles én gang pr. node, der bruger det). */
const meshCost = (mesh, inst) => meshTriangles(mesh) * (inst.get(mesh) ?? 1);
const docTriangles = doc => { const inst = instances(doc); return doc.getRoot().listMeshes().reduce((sum, m) => sum + meshCost(m, inst), 0); };

async function makeIO() {
  return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'draco3d.encoder': await draco3d.createEncoderModule(),
  });
}

/**
 * meshoptimizer med flaget 'Permissive': må også slanke hen over skarpe kanter (hvor normalerne knækker). Uden det
 * står en model med mange skarpe kanter fast langt over budgettet, uanset fejlgrænsen. Kun til udgaver, der beder om
 * det (permissive: true i bilens config), for kanterne kan blive lidt bløde.
 */
const permissiveSimplifier = {
  ...MeshoptSimplifier,
  simplify: (indices, positions, stride, target, error, flags = []) =>
    MeshoptSimplifier.simplify(indices, positions, stride, target, error, [...flags, 'Permissive']),
};

/** Slanker hvert mesh efter planen med den givne fejlgrænse. */
function simplifyAll(doc, ratios, error, permissive) {
  const simplifier = permissive ? permissiveSimplifier : MeshoptSimplifier;
  for (const mesh of doc.getRoot().listMeshes()) {
    const ratio = ratios.get(mesh.getName()) ?? 1;
    if (ratio >= 1) continue;
    for (const prim of mesh.listPrimitives()) {
      simplifyPrimitive(prim, { simplifier, ratio, error, lockBorder: false });
    }
  }
}

async function makeVariant(io, cfg, name, variant) {
  const read = async () => {
    const doc = await io.read(cfg.src);
    // Materialerne slås ikke sammen: bilens fil peger på dem ved navn (lak, hjul, plade), og to ens sorte
    // materialer (fx dæk og viskergummi) ville ellers blive til ét med det ene navn.
    const shared = [PropertyType.ACCESSOR, PropertyType.MESH, PropertyType.TEXTURE];
    await doc.transform(dedup({ propertyTypes: shared }), prune({ keepLeaves: true, keepAttributes: false }), weld());
    return doc;
  };

  let doc = await read();
  const inst0 = instances(doc);
  const meshes = doc.getRoot().listMeshes().map(m => ({
    name: m.getName(),
    materials: m.listPrimitives().map(p => p.getMaterial()?.getName() ?? ''),
    triangles: meshCost(m, inst0),
  }));
  const before = docTriangles(doc);
  if (before > variant.budget) {
    // Nogle meshes kan ikke slankes så langt som planlagt (sømme i UV'erne låser dem). De står fast på
    // det, de nåede, og resten af budgettet fordeles mellem de andre i en ny runde.
    const stuck = new Map();
    for (let round = 0; ; round++) {
      const room = variant.budget * 0.98 - [...stuck.values()].reduce((a, b) => a + b, 0);   // luft: hvert mesh runder lidt op
      const ratios = planRatios(meshes.filter(m => !stuck.has(m.name)), room, cfg.weights);
      for (const m of meshes) if (stuck.has(m.name)) ratios.set(m.name, stuck.get(m.name) / m.triangles);
      for (const error of ERRORS) {
        doc = await read();
        simplifyAll(doc, ratios, error, variant.permissive);
        if (docTriangles(doc) <= variant.budget) break;
      }
      if (docTriangles(doc) <= variant.budget) break;
      if (round === 3) throw new Error(`${name}: ${docTriangles(doc)} trekanter, budgettet er ${variant.budget}`);
      const inst = instances(doc);
      for (const mesh of doc.getRoot().listMeshes()) {
        const m = meshes.find(x => x.name === mesh.getName());
        const got = meshCost(mesh, inst);
        if (!stuck.has(m.name) && got > m.triangles * ratios.get(m.name) * 1.05) stuck.set(m.name, got);
      }
    }
  }

  await doc.transform(
    prune({ keepLeaves: true }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [variant.maxTexture, variant.maxTexture], quality: 88 }),
    draco({ method: 'edgebreaker' }),
  );

  const out = `${cfg.out}/${cfg.id}-${name}.glb`;
  await io.write(out, doc);
  const mb = (await stat(out)).size / 1e6;
  console.log(`${out}: ${before} → ${docTriangles(doc)} trekanter, ${mb.toFixed(2)} MB`);
}

const id = process.argv[2];
if (!id) throw new Error('Brug: node scripts/cars/make.mjs <id>');
const cfg = { id, ...(await import(pathToFileURL(`${import.meta.dirname}/${id}.config.js`).href)).default };
await MeshoptSimplifier.ready;
await mkdir(cfg.out, { recursive: true });
const io = await makeIO();
for (const name of ['high', 'light']) await makeVariant(io, cfg, name, cfg[name]);
