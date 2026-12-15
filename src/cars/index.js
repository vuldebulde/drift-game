// De biler, der kan køres (har en model og fysik). Resten af bilerne står i catalog.js og kommer i del 2c.

import { AE86_TRUENO } from './ae86-trueno.js';
import { SUPRA_A80 } from './supra-a80.js';

/** id → bil-definition, billigste først. */
export const DRIVABLE = {
  [AE86_TRUENO.id]: AE86_TRUENO,
  [SUPRA_A80.id]: SUPRA_A80,
};

/** Bilen med dette id, eller null hvis den ikke kan køres (endnu). */
export function carById(id) {
  return Object.hasOwn(DRIVABLE, id) ? DRIVABLE[id] : null;
}
