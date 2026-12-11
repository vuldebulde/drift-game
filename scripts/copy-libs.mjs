// Kopierer three.js' dekodere (KTX2/Basis og Draco) til public/, så Vite kan servere dem.
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const libs = join(root, 'node_modules/three/examples/jsm/libs');
const targets = [
  [join(libs, 'basis'), join(root, 'public/libs/basis')],
  [join(libs, 'draco/gltf'), join(root, 'public/libs/draco')],
];
for (const [from, to] of targets) {
  if (!existsSync(from)) throw new Error(`Mangler ${from} – er three installeret?`);
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}
console.log('copy-libs: basis + draco kopieret til public/libs');
