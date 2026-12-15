// Lysmiljøer (tidspunkter): himmel-HDRI, sol med skygger, dis, glød og lygtepæle.
// Overført fra grafiktesten (spike-showroom/scene.js), hvor værdierne blev afstemt.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { analyseHDR, skyProbe } from './hdr-analysis.js';

const HDRI = `${import.meta.env.BASE_URL}assets/hdri/`;

// sky: skruer kun ned for himmel/omgivelser/dis – lygtepælene beholder deres styrke.
// bloomThreshold: solnedgangshimlen er lys over et stort område (≈8 % over 1,5), så med den
// almindelige tærskel lægger gløden et slør over hele billedet, når man kører mod solen.
// 20 lader kun lampehoveder (≈34) og blanke solrefleksioner gløde.
// files: himlen i hver størrelse (k), som grafikniveauets skyK vælger imellem. 2k og 1k er skaleret
// ned fra den største af scripts/sky-sizes/make.mjs.
const sky = name => ({ 4: `${name}_4k.hdr`, 2: `${name}_2k.hdr`, 1: `${name}_1k.hdr` });
export const TIMES = {
  day:    { name: 'Day',        files: sky('kloofendal_48d_partly_cloudy_puresky'),   exposure: 0.75, sun: 3.2,  sunColor: 0xfff4e6, sky: 1,
            bloom: 0,    lamps: 0,    fog: [80, 700], minSunDeg: 20, envIntensity: 1.0 },
  sunset: { name: 'Sunset',     files: sky('belfast_sunset_puresky'),                 exposure: 0.55, sun: 2.6,  sunColor: 0xffc58a, sky: 1, fogTint: 0.45,
            bloom: 0.12, bloomThreshold: 20, lamps: 1400, fog: [80, 650], minSunDeg: 9, envIntensity: 1.0 },
  night:  { name: 'Night',      files: { 2: 'qwantani_night_puresky_2k.hdr', 1: 'qwantani_night_puresky_1k.hdr' }, exposure: 1.0,  sun: 0.12, sunColor: 0xa9c4ff, sky: 0.05,
            bloom: 0.35, lamps: 2600, fog: [60, 420], minSunDeg: 35, envIntensity: 1.0 },
  studio: { name: 'Studio',     studio: true,                                        exposure: 1.0,  sun: 1.8,  sunColor: 0xffffff, sky: 1,
            bloom: 0.05, lamps: 0,    fog: [40, 170], minSunDeg: 30, envIntensity: 0.8 },
};

const DEFAULT_BLOOM_THRESHOLD = 1.5;   // samme som i renderer.js
const SHADOW_HALF = 25;         // skyggekameraet dækker ±25 m omkring bilen
const SHADOW_MAP = 2048;         // indtil grafikniveauet sætter sin størrelse
const SUN_DISTANCE = 90;
const GROUND_ALBEDO = 0.12;     // asfalt – hvor meget himmellys jorden kaster op under røgen
const STUDIO_RADIANCE = 0.6;    // studiets rum er jævnt gråt lys (afstemt efter øjemål)

/** Den største himmel ≤ skyK; findes ingen så lille, den mindste. */
export function pickSkyFile(files, skyK) {
  const sizes = Object.keys(files).map(Number).sort((a, b) => b - a);
  return files[sizes.find(k => k <= skyK) ?? sizes.at(-1)];
}

/** Én skygge-pixel i meter. Solen flyttes i hele skygge-pixels, ellers "kravler" skyggekanterne. */
export function shadowTexel(mapSize) {
  return (SHADOW_HALF * 2) / mapSize;
}

/** Gløden er tændt, når tidspunktet vil have den, og grafikniveauet tillader den (Low gør ikke). */
export function bloomOn(timeCfg, allowed) {
  return allowed && timeCfg.bloom > 0;
}

/**
 * Himlen som half floats til grafikkortet. Grafikchips uden OES_texture_float_linear (mange Mali-
 * Chromebooks) kan ikke filtrere float32-teksturer lineært, og så tegnes himlen og dens lys sort.
 * Half floats kan altid filtreres i WebGL2 og fylder det halve. Kaldes efter lysmålingen, som
 * bruger de fulde tal.
 */
function toHalfFloat(tex) {
  const { data, width, height } = tex.image;
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]);
  tex.image = { data: half, width, height };
  tex.type = THREE.HalfFloatType;
  tex.needsUpdate = true;
}

/**
 * Ny størrelse på et skyggekort. three.js bygger kun et nyt kort, når det gamle er væk, så det
 * gamle (og dets dybdetekstur) frigives her; næste billede tegner skyggerne i den nye størrelse.
 */
export function resizeShadowMap(shadow, size) {
  if (shadow.mapSize.x === size && shadow.mapSize.y === size) return;
  shadow.mapSize.set(size, size);
  if (shadow.map) {
    shadow.map.depthTexture?.dispose();
    shadow.map.dispose();
    shadow.map = null;
  }
}

/**
 * ctx: { renderer, scene, bloom, track, skyK, loadSky } – track er gruppen fra buildTrack (lamper og våd asfalt).
 * skyK() giver grafikniveauets største himmel, og den spørges hver gang en himmel hentes. Så følger et
 * nyt tidspunkt også et niveau, Auto er gået ned til, mens Auto selv aldrig henter en himmel.
 * loadSky(url) → tekstur (kun til tests; ellers three.js' HDRLoader).
 */
export function createEnvironment(ctx) {
  const { renderer, scene, bloom, track, skyK = () => 4, loadSky } = ctx;

  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
  Object.assign(sun.shadow.camera, {
    left: -SHADOW_HALF, right: SHADOW_HALF, top: SHADOW_HALF, bottom: -SHADOW_HALF, near: 1, far: 200,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const fog = new THREE.Fog(0x000000, 80, 700);   // genbruges, så materialerne ikke skal oversættes igen
  scene.fog = fog;

  const hdrLoader = new HDRLoader().setDataType(THREE.FloatType);
  const fetchSky = loadSky ?? (url => hdrLoader.loadAsync(url));
  const floatLinear = renderer.extensions?.has('OES_texture_float_linear') ?? true;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const cache = {};
  let current = null;
  let skyFile = null;
  let bloomAllowed = true;
  let wet = false;
  let request = 0;
  const sunDir = new THREE.Vector3(0.3, 1, 0.4).normalize();
  const center = new THREE.Vector3();
  // Himlens lys som SH-koefficienter (allerede ganget med himlens styrke) – til billigt belyste effekter.
  // Samme array-objekt hele tiden, så et materiale kan holde fast i det som uniform.
  const ambient = Array.from({ length: 9 }, () => new THREE.Vector3());

  // Cachen har filnavnet som nøgle, så et skift tilbage til en himmel, der allerede er hentet, er gratis.
  // Den gemmer løftet, ikke kun den færdige himmel: to hurtige skift til samme himmel deler én hentning.
  // En hentning, der fejler, fjernes igen, så næste forsøg prøver forfra.
  function load(key, onProgress) {
    const cfg = TIMES[key];
    if (!cfg) throw new Error(`Ukendt tidspunkt: ${key}`);
    const file = cfg.studio ? null : pickSkyFile(cfg.files, skyK());
    const id = file ?? 'studio';
    cache[id] ??= build(cfg, file, onProgress).catch(err => {
      delete cache[id];
      throw err;
    });
    return cache[id];
  }

  async function build(cfg, file, onProgress) {
    let result;
    if (cfg.studio) {
      const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      const bg = new THREE.Color(0x15171a);
      const probe = Array.from({ length: 9 }, (_, i) => (i === 0 ? [1, 1, 1].map(v => v * STUDIO_RADIANCE * 3.5449) : [0, 0, 0]));
      result = { env, background: bg, horizon: bg, sunDir: new THREE.Vector3(0.3, 1, 0.4).normalize(), probe, file };
    } else {
      const tex = await fetchSky(HDRI + file, e => onProgress?.(e.loaded, e.lengthComputable ? e.total : 0));
      tex.mapping = THREE.EquirectangularReflectionMapping;
      const a = analyseHDR(tex.image);
      const probe = skyProbe(tex.image, { groundAlbedo: GROUND_ALBEDO });
      if (!floatLinear) toHalfFloat(tex);
      result = {
        env: tex, background: tex,
        horizon: new THREE.Color(a.horizon.r, a.horizon.g, a.horizon.b),
        sunDir: new THREE.Vector3(a.sunDir.x, a.sunDir.y, a.sunDir.z),
        probe,
        file,
      };
    }
    return result;
  }

  // Solen og skyggekameraet står i samme retning, men centreret på bilen.
  // Centret rundes af til hele skygge-pixels set fra solen, så skyggekanterne ikke "kravler", når bilen kører.
  const lx = new THREE.Vector3(), ly = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function placeSun() {
    const texel = shadowTexel(sun.shadow.mapSize.x);
    lx.crossVectors(up, sunDir);
    if (lx.lengthSq() < 1e-8) lx.set(1, 0, 0);   // solen lige over os
    lx.normalize();
    ly.crossVectors(sunDir, lx);
    const u = Math.round(center.dot(lx) / texel) * texel;
    const v = Math.round(center.dot(ly) / texel) * texel;
    const w = center.dot(sunDir);
    sun.target.position.copy(lx).multiplyScalar(u).addScaledVector(ly, v).addScaledVector(sunDir, w);
    sun.position.copy(sun.target.position).addScaledVector(sunDir, SUN_DISTANCE);
  }

  function applyWet() {
    track?.userData.setWet?.(wet);
  }

  /** Viser tidspunktet `key`. onProgress(loaded, total) følger hentningen af en ny himmel (total 0 = ukendt). */
  async function set(key, { onProgress } = {}) {
    const cfg = TIMES[key];
    if (!cfg) throw new Error(`Ukendt tidspunkt: ${key}`);
    const mine = ++request;
    const e = await load(key, onProgress);
    if (mine !== request) return;          // et nyere skift er kommet imellem – det vinder
    current = key;
    skyFile = e.file;

    scene.environment = e.env;
    scene.environmentIntensity = cfg.envIntensity * cfg.sky;
    e.probe.forEach((c, i) => ambient[i].set(c[0], c[1], c[2]).multiplyScalar(scene.environmentIntensity));
    scene.background = e.background;
    scene.backgroundIntensity = cfg.sky;
    scene.backgroundBlurriness = 0;
    fog.color.copy(e.horizon).multiplyScalar(cfg.sky * (cfg.fogTint ?? 1));
    [fog.near, fog.far] = cfg.fog;

    sunDir.copy(e.sunDir);
    const minY = Math.sin(THREE.MathUtils.degToRad(cfg.minSunDeg));
    if (sunDir.y < minY) { sunDir.y = minY; sunDir.normalize(); }
    sun.intensity = cfg.sun;
    sun.color.set(cfg.sunColor);
    placeSun();

    renderer.toneMappingExposure = cfg.exposure;
    if (bloom) {
      bloom.strength = cfg.bloom;
      bloom.threshold = cfg.bloomThreshold ?? DEFAULT_BLOOM_THRESHOLD;
      bloom.enabled = bloomOn(cfg, bloomAllowed);
    }
    track?.userData.setLamps?.(cfg.lamps);
    applyWet();
  }

  return {
    set,
    /**
     * Henter og bygger himlen til `key` i cachen uden at vise den, så et senere set() er øjeblikkeligt.
     * onProgress(loaded, total) følger hentningen (kun hvis den ikke allerede er hentet eller i gang).
     */
    preload(key, onProgress) { return load(key, onProgress).then(() => {}); },
    setWet(value) { wet = !!value; applyWet(); },
    followTarget(x, z) { center.set(x, 0, z); placeSun(); },
    setShadowMapSize(size) { resizeShadowMap(sun.shadow, size); placeSun(); },
    setBloomAllowed(allowed) {
      bloomAllowed = !!allowed;
      // Også før første himmel: ellers gløder Low, mens himlen hentes (og hele tiden, hvis den fejler).
      if (bloom) bloom.enabled = current ? bloomOn(TIMES[current], bloomAllowed) : bloomAllowed;
    },
    get skyFile() { return skyFile; },
    ambient,
    get current() { return current; },
    get wet() { return wet; },
    sun,
  };
}
