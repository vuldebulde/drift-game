// De biler, der kan køres (har en model og fysik). Resten af bilerne står i catalog.js og kommer i del 2c.

import { AE86_TRUENO } from './ae86-trueno.js';
import { SUPRA_A80 } from './supra-a80.js';
import { MX5_NA } from './mx5-na.js';
import { NISSAN_180SX } from './180sx.js';
import { M3_E30 } from './m3-e30.js';
import { RX7_FC } from './rx7-fc.js';
import { RX7_FD } from './rx7-fd.js';
import { SKYLINE_R34 } from './skyline-r34.js';
import { SC300 } from './sc300.js';
import { M3_E36 } from './m3-e36.js';
import { S13 } from './s13.js';
import { S14 } from './s14.js';
import { MUSTANG_GT500 } from './mustang-gt500.js';
import { CHASER_JZX100 } from './chaser-jzx100.js';

/** id → bil-definition, billigste først. */
export const DRIVABLE = {
  [AE86_TRUENO.id]: AE86_TRUENO,
  [MX5_NA.id]: MX5_NA,
  [NISSAN_180SX.id]: NISSAN_180SX,
  [M3_E30.id]: M3_E30,
  [RX7_FC.id]: RX7_FC,
  [SC300.id]: SC300,
  [M3_E36.id]: M3_E36,
  [S13.id]: S13,
  [S14.id]: S14,
  [CHASER_JZX100.id]: CHASER_JZX100,
  [RX7_FD.id]: RX7_FD,
  [SKYLINE_R34.id]: SKYLINE_R34,
  [SUPRA_A80.id]: SUPRA_A80,
  [MUSTANG_GT500.id]: MUSTANG_GT500,
};

/** Bilen med dette id, eller null hvis den ikke kan køres (endnu). */
export function carById(id) {
  return Object.hasOwn(DRIVABLE, id) ? DRIVABLE[id] : null;
}

/** Grafikniveauer, hvor Auto vælger bilernes Light-udgave. */
const LIGHT_LEVELS = new Set(['low', 'fast']);

/**
 * Bilens udgave ud fra indstillingen Car detail ('auto' | 'high' | 'light') og det grafikniveau, der
 * gælder, når bilen hentes. Kaldes kun ved indlæsning: Auto-grafik, der skruer ned, skifter ikke bilen.
 */
export function carDetailFor(setting, qualityLevel) {
  if (setting === 'high' || setting === 'light') return setting;
  return LIGHT_LEVELS.has(qualityLevel) ? 'light' : 'high';
}

/** Filen til bilens udgave ('high' | 'light'). */
export function modelUrl(def, detail) {
  return def.model.files[detail] ?? def.model.files.high;
}

/**
 * Linjerne til credits i Settings og pausemenuen: hver bil, hver motoroptagelse én gang (to biler kan
 * dele en), og til sidst himlene og skrifttypen. Hele listen står også i public/assets/CREDITS.md.
 */
export function creditLines(defs = Object.values(DRIVABLE)) {
  const sounds = [...new Set(defs.filter(d => d.engineSound).map(d => d.engineSound.credit))];
  return [
    ...defs.map(d => `Car: ${d.credit}`),
    ...sounds.map(credit => `Engine sound: ${credit}`),
    'Skies and asphalt: Poly Haven (CC0)',
    'Font: Archivo by Omnibus-Type (SIL Open Font License 1.1)',
  ];
}
