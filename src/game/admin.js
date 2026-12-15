// Admin: en kode, der låser admin panel op (penge og alle biler). Ren logik.
//
// Kun kodens SHA-256-fingeraftryk står her, og det tjekkes med browserens crypto.subtle. Det er ikke rigtig
// sikkerhed – alle kan ændre deres egen gemning – men spillet er for venner og har ingen rangliste. Koden må
// derfor ikke være et rigtigt kodeord.

import { CATALOG } from '../cars/catalog.js';

/**
 * Fingeraftrykket af den normaliserede kode (hex). Skift koden: lav fingeraftrykket af det nye ord med små
 * bogstaver og sæt det ind her (det gamle ord holder så op med at virke):
 *   node -e "console.log(require('crypto').createHash('sha256').update('nytord').digest('hex'))"
 */
export const ADMIN_HASH = 'e605527776bcecd81b791a8b54c8a0abd956bbe032abe95d77eb89b537fc0b21';

/** Så mange penge kan admin højst give sig selv. */
export const MAX_ADMIN_MONEY = 10_000_000;

/** Koden tastes uden hensyn til store og små bogstaver og mellemrum før og efter. */
export function normalizeCode(text) {
  return String(text ?? '').trim().toLowerCase();
}

async function sha256Hex(text, subtle) {
  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** true, hvis `text` er admin-koden. */
export async function checkAdminCode(text, subtle = globalThis.crypto?.subtle, hash = ADMIN_HASH) {
  const code = normalizeCode(text);
  if (!hash || !code || !subtle) return false;
  return (await sha256Hex(code, subtle)) === hash;
}

/**
 * Penge fra admin-feltet: et tal eller en tekst som "12,500" eller "$50 000". Holdes mellem 0 og
 * MAX_ADMIN_MONEY og rundes ned til hele dollars. Alt andet giver null.
 */
export function adminMoney(value) {
  let n = value;
  if (typeof value === 'string') {
    const digits = value.replace(/[\s,$]/g, '');
    if (!/^-?\d+(\.\d+)?$/.test(digits)) return null;
    n = Number(digits);
  }
  if (typeof n !== 'number' || Number.isNaN(n)) return null;
  return Math.floor(Math.min(MAX_ADMIN_MONEY, Math.max(0, n)));
}

/** Giver spilleren alle biler i billisten (de uden model kan først køres, når de kommer). */
export function unlockAll(save, catalog = CATALOG) {
  save.ownedCars = [...new Set([...save.ownedCars, ...catalog.map(c => c.id)])];
}
