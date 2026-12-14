import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import * as THREE from 'three';
import { resizeShadowMap, TIMES, pickSkyFile, shadowTexel, bloomOn } from '../../src/render/environment.js';

// three.js bygger kun et nyt skyggekort, når det gamle er væk (shadow.map === null) –
// en ny mapSize alene ændrer intet på skærmen.
function sunWithMap(size) {
  const sun = new THREE.DirectionalLight();
  sun.shadow.mapSize.set(size, size);
  const disposed = [];
  sun.shadow.map = { dispose: () => disposed.push('map'), depthTexture: { dispose: () => disposed.push('depth') } };
  return { sun, disposed };
}

describe('resizeShadowMap', () => {
  it('sets the new size and frees the old map, so three.js builds a sharper one', () => {
    const { sun, disposed } = sunWithMap(2048);
    resizeShadowMap(sun.shadow, 4096);
    expect(sun.shadow.mapSize.toArray()).toEqual([4096, 4096]);
    expect(sun.shadow.map).toBe(null);
    expect(disposed).toEqual(['depth', 'map']);
  });

  it('keeps the map when the size is unchanged (no needless rebuild)', () => {
    const { sun, disposed } = sunWithMap(2048);
    const map = sun.shadow.map;
    resizeShadowMap(sun.shadow, 2048);
    expect(sun.shadow.map).toBe(map);
    expect(disposed).toEqual([]);
  });

  it('works before the first frame, when no map exists yet', () => {
    const sun = new THREE.DirectionalLight();
    resizeShadowMap(sun.shadow, 4096);
    expect(sun.shadow.mapSize.toArray()).toEqual([4096, 4096]);
    expect(sun.shadow.map).toBe(null);
  });
});

describe('sky sizes', () => {
  it('picks the biggest sky the level allows', () => {
    const f = TIMES.day.files;
    expect(pickSkyFile(f, 4)).toBe(f[4]);
    expect(pickSkyFile(f, 2)).toBe(f[2]);
    expect(pickSkyFile(f, 1)).toBe(f[1]);
    expect(pickSkyFile(TIMES.night.files, 4)).toBe(TIMES.night.files[2]);   // natten findes kun op til 2k
  });

  it('every sky has a 1k version, and every listed file exists', () => {
    for (const [key, t] of Object.entries(TIMES)) {
      if (t.studio) continue;
      expect(t.files[1], key).toMatch(/_1k\.hdr$/);
      for (const f of Object.values(t.files)) expect(existsSync(`public/assets/hdri/${f}`), f).toBe(true);
    }
  });
});

describe('bloomOn', () => {
  it('glows only when the time of day wants it and the level allows it', () => {
    expect(bloomOn(TIMES.sunset, true)).toBe(true);
    expect(bloomOn(TIMES.sunset, false)).toBe(false);
    expect(bloomOn(TIMES.day, true)).toBe(false);
  });
});

describe('shadowTexel', () => {
  it('follows the shadow map in use, so shadows on Low (1024) do not crawl', () => {
    expect(shadowTexel(1024)).toBeCloseTo(50 / 1024);
    expect(shadowTexel(1024)).toBe(2 * shadowTexel(2048));
  });
});
