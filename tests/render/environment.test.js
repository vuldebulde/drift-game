import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import * as THREE from 'three';
import { resizeShadowMap, TIMES, pickSkyFile, shadowTexel, bloomOn, createEnvironment } from '../../src/render/environment.js';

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

// Miljøet med falske dele: ingen WebGL, og himlene "hentes" som små billeder, så vi kan se, hvilke filer der bedes om.
// floatLinear: kan grafikkortet filtrere float32-teksturer (OES_texture_float_linear)? Mange Mali-Chromebooks kan ikke.
function fakeEnvironment(skyK, { floatLinear = true, failures = 0 } = {}) {
  const urls = [];
  const bloom = { enabled: true, strength: 0, threshold: 0 };
  const scene = new THREE.Scene();
  const sky = () => new THREE.DataTexture(new Float32Array(16 * 8 * 4).fill(1), 16, 8, THREE.RGBAFormat, THREE.FloatType);
  const env = createEnvironment({
    renderer: { toneMappingExposure: 1, extensions: { has: name => name !== 'OES_texture_float_linear' || floatLinear } },
    scene, bloom, skyK,
    loadSky: async url => {
      urls.push(url.split('/').pop());
      if (failures-- > 0) throw new Error('offline');   // så mange hentninger fejler først
      return sky();
    },
  });
  return { env, urls, bloom, scene };
}

describe('createEnvironment: sky size', () => {
  it('loads each sky at the size the level has when it is loaded, also after Auto stepped down', async () => {
    let k = 4;
    const { env, urls } = fakeEnvironment(() => k);
    await env.set('sunset');
    k = 1;                                          // Auto er gået ned til Low – det henter ingen ny himmel
    expect(urls).toEqual(['belfast_sunset_puresky_4k.hdr']);
    await env.set('day');                           // men det næste tidspunkt hentes i Low's størrelse
    expect(urls.at(-1)).toBe('kloofendal_48d_partly_cloudy_puresky_1k.hdr');
    expect(env.skyFile).toBe('kloofendal_48d_partly_cloudy_puresky_1k.hdr');
  });
});

describe('createEnvironment: glow and fetching', () => {
  it('turns the glow off on Low straight away, before the first sky has arrived', () => {
    const { env, bloom } = fakeEnvironment(() => 1);
    env.setBloomAllowed(false);
    expect(bloom.enabled).toBe(false);
  });

  it('fetches a sky once when it is asked for again before it has arrived', async () => {
    const { env, urls } = fakeEnvironment(() => 4);
    await Promise.all([env.set('day'), env.set('sunset'), env.set('day')]);
    expect(urls.filter(u => u.startsWith('kloofendal'))).toHaveLength(1);
    expect(env.current).toBe('day');                // det sidste valg vinder stadig
  });

  it('tries a sky again after it failed to load', async () => {
    const { env, urls } = fakeEnvironment(() => 1, { failures: 1 });
    await expect(env.set('sunset')).rejects.toThrow('offline');
    await env.set('sunset');
    expect(urls).toHaveLength(2);
    expect(env.current).toBe('sunset');
  });
});

describe('createEnvironment: skies on chips that cannot filter float32', () => {
  it('hands the sky to the GPU as half floats (otherwise it renders black), after the light was measured from the full floats', async () => {
    const { env, scene } = fakeEnvironment(() => 1, { floatLinear: false });
    await env.set('sunset');
    expect(scene.background.type).toBe(THREE.HalfFloatType);
    expect(scene.background.image.data).toBeInstanceOf(Uint16Array);
    expect(THREE.DataUtils.fromHalfFloat(scene.background.image.data[0])).toBeCloseTo(1, 3);
    expect(env.ambient[0].x).toBeGreaterThan(0);
  });

  it('keeps full floats where the chip can filter them (no change on the Mac)', async () => {
    const { env, scene } = fakeEnvironment(() => 4);
    await env.set('sunset');
    expect(scene.background.type).toBe(THREE.FloatType);
    expect(scene.background.image.data).toBeInstanceOf(Float32Array);
  });
});

describe('createEnvironment: preload', () => {
  it('preload builds the sky once and a later set() of the same key uses it without fetching again', async () => {
    const { env, urls, scene } = fakeEnvironment(() => 2);
    await env.set('day');
    const dayBackground = scene.background;
    await env.preload('sunset');
    expect(urls).toEqual(['kloofendal_48d_partly_cloudy_puresky_2k.hdr', 'belfast_sunset_puresky_2k.hdr']);
    expect(env.current).toBe('day');                  // forhåndshentning viser ikke himlen
    expect(scene.background).toBe(dayBackground);
    await env.set('sunset');
    expect(urls).toHaveLength(2);
    expect(env.current).toBe('sunset');
  });

  it('reports download progress of a sky to set()', async () => {
    const seen = [];
    const env = createEnvironment({
      renderer: { toneMappingExposure: 1, extensions: { has: () => true } }, scene: new THREE.Scene(), skyK: () => 1,
      loadSky: async (url, onProgress) => {
        onProgress?.({ loaded: 50, total: 100, lengthComputable: true });
        return new THREE.DataTexture(new Float32Array(16 * 8 * 4).fill(1), 16, 8, THREE.RGBAFormat, THREE.FloatType);
      },
    });
    await env.set('day', { onProgress: (loaded, total) => seen.push([loaded, total]) });
    expect(seen).toEqual([[50, 100]]);
  });

  it('reports download progress of a sky to preload() (the sky fetched behind the menu)', async () => {
    const seen = [];
    const env = createEnvironment({
      renderer: { toneMappingExposure: 1, extensions: { has: () => true } }, scene: new THREE.Scene(), skyK: () => 1,
      loadSky: async (url, onProgress) => {
        onProgress?.({ loaded: 7, total: 0, lengthComputable: false });
        return new THREE.DataTexture(new Float32Array(16 * 8 * 4).fill(1), 16, 8, THREE.RGBAFormat, THREE.FloatType);
      },
    });
    await env.preload('day', (loaded, total) => seen.push([loaded, total]));
    expect(seen).toEqual([[7, 0]]);
  });
});
