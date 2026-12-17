import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { DRIVABLE, creditLines } from '../../src/cars/index.js';
import { ENGINE_SOUNDS } from '../../src/cars/engine-sounds.js';

const PUBLIC = new URL('../../public/', import.meta.url);
const credits = readFileSync(new URL('assets/CREDITS.md', PUBLIC), 'utf8');

// Spec §5.7: én optagelse pr. motortype. Mangler en type, bruges den nærmeste (R6 uden turbo → R6 turbo,
// wankel → R4 turbo, indtil der findes en wankel-optagelse med en tilladt licens).
const TYPE_OF = {
  'ae86-trueno': 'r4', 'mx5-na': 'r4', 'm3-e30': 'r4',
  '180sx': 'r4Turbo', s13: 'r4Turbo', s14: 'r4Turbo', 'rx7-fc': 'r4Turbo', 'rx7-fd': 'r4Turbo',
  sc300: 'r6Turbo', 'm3-e36': 'r6Turbo', 'chaser-jzx100': 'r6Turbo', 'supra-a80': 'r6Turbo', 'skyline-r34': 'r6Turbo',
  'mustang-gt500': 'v8Supercharged',
};

/** Varighed i sekunder ud fra WAV-filens fmt- og data-blok. */
function wavSeconds(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 12, rate = 0, align = 0;
  while (p + 8 <= v.byteLength) {
    const id = String.fromCharCode(...bytes.subarray(p, p + 4)), size = v.getUint32(p + 4, true);
    if (id === 'fmt ') { rate = v.getUint32(p + 12, true); align = v.getUint16(p + 20, true); }
    if (id === 'data') return size / align / rate;
    p += 8 + size + (size & 1);
  }
  return 0;
}

describe('engine sounds', () => {
  it('every drivable car has the recording of its engine type', () => {
    for (const def of Object.values(DRIVABLE)) {
      expect(TYPE_OF[def.id], def.id).toBeDefined();
      expect(def.engineSound, def.id).toBe(ENGINE_SOUNDS[TYPE_OF[def.id]]);
    }
  });

  it.each(Object.entries(ENGINE_SOUNDS))('%s: the WAV exists and every loop lies inside it', (_, sound) => {
    const path = sound.url.replace(/^.*?assets\//, 'assets/');
    const seconds = wavSeconds(readFileSync(new URL(path, PUBLIC)));
    expect(sound.loops.length).toBeGreaterThanOrEqual(6);
    for (const l of sound.loops) {
      expect(['on', 'off']).toContain(l.load);
      expect(l.end).toBeGreaterThan(l.start);
      expect(l.end).toBeLessThanOrEqual(seconds + 1e-3);
    }
    expect(sound.loops.some(l => l.load === 'on')).toBe(true);
  });

  it.each(Object.entries(ENGINE_SOUNDS))('%s: credited in the game and in CREDITS.md', (_, sound) => {
    expect(creditLines()).toContain(`Engine sound: ${sound.credit}`);
    const file = sound.url.replace(/^.*?sounds\//, '');
    expect(credits).toContain(`\`${file}\``);
  });
});
