import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { resizeShadowMap } from '../../src/render/environment.js';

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
