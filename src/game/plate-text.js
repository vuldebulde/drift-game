// Spillerens nummerplade: én tekst, der sidder på alle bilerne (spec §5.11). Ren logik (ingen three.js).
//
// Tilladt: A–Z, 0–9, mellemrum og bindestreg, højst 8 tegn. Små bogstaver bliver store, alt andet fjernes
// (også japanske tegn og emoji, som spillets skrifttype ikke kan tegne).

export const PLATE_MAX = 8;
export const DEFAULT_PLATE = 'DRIFT';

/** Pladens tekst efter reglerne. Kan blive tom (så bruges DEFAULT_PLATE, se plateOrDefault). */
export function normalizePlate(raw) {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase()
    .replace(/[^A-Z0-9 -]/g, '')
    .replace(/ {2,}/g, ' ')
    .trimStart()
    .slice(0, PLATE_MAX)
    .trimEnd();
}

/** Pladens tekst, eller "DRIFT", hvis intet er tilbage. */
export function plateOrDefault(raw) {
  return normalizePlate(raw) || DEFAULT_PLATE;
}
