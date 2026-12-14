// Laver mindre udgaver af himlene til Fast (2k) og Low (1k) ud fra de største filer i public/assets/hdri/.
// Kør fra projektmappen: node scripts/sky-sizes/make.mjs
// Kontrollerer selv, at solen og horisontfarven ikke flytter sig, så lyset i spillet bliver det samme.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { analyseHDR } from '../../src/render/hdr-analysis.js';
import { encodeHDR, downscale } from './hdr.js';

const DIR = 'public/assets/hdri';
const TARGETS = [2, 1];            // k
const MAX_SUN_DEG = 1;
const MAX_HORIZON = 0.05;

const decode = b => new HDRLoader().setDataType(THREE.FloatType).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));

// Største udgave af hver himmel er kilden – også når scriptet køres igen, og de små allerede findes.
const sources = new Map();
for (const file of readdirSync(DIR)) {
  const m = file.match(/^(.*)_(\d+)k\.hdr$/);
  if (!m) continue;
  const k = Number(m[2]);
  if (!sources.has(m[1]) || sources.get(m[1]).k < k) sources.set(m[1], { file, k });
}

let failed = false;
for (const [base, { file, k }] of sources) {
  const src = decode(readFileSync(join(DIR, file)));
  const a = analyseHDR(src);
  for (const target of TARGETS.filter(t => t < k)) {
    const small = downscale(src, k / target);
    const name = `${base}_${target}k.hdr`;
    const bytes = encodeHDR(small);
    writeFileSync(join(DIR, name), bytes);
    const b = analyseHDR(decode(bytes));          // læst tilbage, som spillet læser den
    const dot = a.sunDir.x * b.sunDir.x + a.sunDir.y * b.sunDir.y + a.sunDir.z * b.sunDir.z;
    const sunDeg = Math.acos(Math.min(1, dot)) * 180 / Math.PI;
    const horizon = Math.max(...['r', 'g', 'b'].map(c => Math.abs(b.horizon[c] - a.horizon[c]) / Math.max(Math.abs(a.horizon[c]), 1e-6)));
    const ok = sunDeg <= MAX_SUN_DEG && horizon <= MAX_HORIZON;
    if (!ok) failed = true;
    console.log(`${ok ? 'ok  ' : 'FEJL'} ${name}  ${(bytes.length / 1e6).toFixed(2)} MB  sol ${sunDeg.toFixed(2)}°  horisont ${(horizon * 100).toFixed(1)} %`);
  }
}
if (failed) {
  console.error(`Mindst én himmel afviger mere end ${MAX_SUN_DEG}° (sol) eller ${MAX_HORIZON * 100} % (horisont).`);
  process.exit(1);
}
