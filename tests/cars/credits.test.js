import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { DRIVABLE } from '../../src/cars/index.js';

// Licenserne (CC BY og CC BY-NC) kræver kredit for hver bilmodel, spillet har med.
const credits = readFileSync(new URL('../../public/assets/CREDITS.md', import.meta.url), 'utf8');

describe('CREDITS.md', () => {
  it.each(Object.values(DRIVABLE))('credits $name with author and licence in its own row', def => {
    const row = credits.split('\n').find(line => line.startsWith(`| \`${def.id}/\``));
    expect(row, `no row for ${def.id}/`).toBeDefined();
    const [, author, licence] = def.credit.match(/ by (.+) \((.+)\)$/);
    expect(row).toContain(author);
    expect(row).toContain(licence);
  });

  // CC BY kræver også, at man siger, hvad man har ændret: én punktlinje pr. bil under "Ændringer pr. bil".
  it.each(Object.values(DRIVABLE))('says what the game changes in $name', def => {
    const section = credits.split('### Ændringer pr. bil')[1]?.split('\n## ')[0] ?? '';
    const line = section.split('\n').find(l => l.startsWith(`- \`${def.id}/\``));
    expect(line, `no change line for ${def.id}/`).toBeDefined();
  });
});
