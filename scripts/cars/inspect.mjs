// Viser, hvad en rå bilmodel indeholder, så dens config og bil-fil kan skrives (bil-opskriften i plan 2c).
//
//   node scripts/cars/inspect.mjs <fil.glb> [--nodes]
//
// Skriver titel, forfatter, licens og kilde (asset.extras fra Sketchfab), trekanter i alt og for hvert
// materiale: trekanter, grundfarve, om det har en tekstur, og rammen (midte og størrelse) i scenens enheder
// med nodernes transformationer. Dækmaterialets ramme går over alle fire hjul: længden minus en dækdiameter
// er akselafstanden. Med --nodes listes også alle noder med et mesh (navn ← forælder: materialer).
// Kun læsning: værktøjet ændrer intet.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';

const file = process.argv[2];
if (!file) throw new Error('Brug: node scripts/cars/inspect.mjs <fil.glb> [--nodes]');
const listNodes = process.argv.includes('--nodes');

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
const doc = await io.read(file);
const root = doc.getRoot();

const tri = p => (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
const hex = f => '#' + f.slice(0, 3).map(c => Math.round(Math.min(1, c) ** (1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
const fmt = v => v.map(n => n.toFixed(3)).join(', ');

/** Punktet p ganget med en 4×4-matrix (kolonne-orden, som i glTF). */
function transform(m, [x, y, z]) {
  return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
}

const mats = new Map();   // materiale → { tris, min, max }
const meshNodes = [];
for (const node of root.listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  const world = node.getWorldMatrix();
  const names = new Set();
  for (const prim of mesh.listPrimitives()) {
    const mat = prim.getMaterial();
    const name = mat?.getName() ?? '(intet)';
    names.add(name);
    const pos = prim.getAttribute('POSITION');
    const lo = pos.getMin([]), hi = pos.getMax([]);
    const e = mats.get(name) ?? { mat, tris: 0, min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    e.tris += tri(prim);
    for (const c of [[lo[0], lo[1], lo[2]], [hi[0], lo[1], lo[2]], [lo[0], hi[1], lo[2]], [lo[0], lo[1], hi[2]],
      [hi[0], hi[1], lo[2]], [hi[0], lo[1], hi[2]], [lo[0], hi[1], hi[2]], [hi[0], hi[1], hi[2]]]) {
      const w = transform(world, c);
      for (let i = 0; i < 3; i++) { e.min[i] = Math.min(e.min[i], w[i]); e.max[i] = Math.max(e.max[i], w[i]); }
    }
    mats.set(name, e);
  }
  meshNodes.push(`${node.getName()} ← ${node.getParentNode()?.getName() ?? '(rod)'}: ${[...names].join(', ')} (${mesh.listPrimitives().reduce((s, p) => s + tri(p), 0)})`);
}

const extras = root.getAsset().extras ?? {};
console.log(`# ${file.split('/').at(-1)}`);
for (const k of ['title', 'author', 'license', 'source']) if (extras[k]) console.log(`${k}: ${String(extras[k]).replace(/\s+/g, ' ')}`);
console.log(`trekanter: ${[...mats.values()].reduce((s, e) => s + e.tris, 0)}, materialer: ${mats.size}, noder: ${root.listNodes().length}`);
console.log('\nmateriale | trekanter | farve | tekstur | midte (x, y, z) | størrelse (x, y, z)');
for (const [name, e] of [...mats].sort((a, b) => b[1].tris - a[1].tris)) {
  const center = e.min.map((v, i) => (v + e.max[i]) / 2), size = e.min.map((v, i) => e.max[i] - v);
  const color = e.mat ? hex(e.mat.getBaseColorFactor()) : '-';
  const tex = e.mat?.getBaseColorTexture() ? 'ja' : '';
  console.log(`${name} | ${e.tris} | ${color} | ${tex} | ${fmt(center)} | ${fmt(size)}`);
}
if (listNodes) {
  console.log('\nnode ← forælder: materialer (trekanter)');
  for (const line of meshNodes) console.log(line);
}
