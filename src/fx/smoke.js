// Dækrøg: bløde "puffer" (kort, der altid vender mod kameraet), som vokser, stiger og falmer over 2,5 s.
//
// Alle puffer er ét InstancedMesh (ét tegnekald). Røgen får sin farve fra scenens lys – himlen om dagen,
// lygtepælenes orange om natten – men lyset regnes kun i kortenes hjørner (se SMOKE_VERTEX). Kortets
// normaler er bøjet som på en kugle, så toppen lyses af himlen og bunden er lidt mørkere – det giver fylde.
// Gennemsigtige puffer tegnes fjernest først (sorteres hvert billede), ellers ser overlap forkert ud.
import * as THREE from 'three';

const LIFE = 2.5;            // s
const SIZE_START = 0.7;      // m – diameter ved fødslen
const SIZE_END = 3.1;        // m – diameter ved slutningen
const PEAK_ALPHA = 0.42;
const FADE_IN = 0.12;        // s
const DRAG = 1.6;            // 1/s – luften bremser den vandrette fart
const RISE = 0.35;           // m/s opad
const SPREAD = 0.6;          // m/s tilfældig sidefart
const GROUND_RATIO = 0.42;   // midten holdes mindst 0,42 × diameter over jorden (ingen hård kant i asfalten)
const NEAR_FADE = [0.8, 3.3]; // m fra kameraet: puffer helt tæt på forsvinder blødt
const ALBEDO = 0.85;         // dækrøg er næsten hvid
const SOFT_DISTANCE = 0.5;   // m – en puf falmer ud over den sidste halve meter foran asfalt eller bil

// Lyset regnes i pufferns fire hjørner (ikke i hver pixel): røg har ingen skarpe detaljer, og røg dækker
// store dele af skærmen i mange lag – lys pr. pixel kostede ~39 ms pr. billede i Retina, dette næsten intet.
// Himlen kommer fra lysmiljøets SH-koefficienter (uSky), sol og lygtepæle fra scenens egne lys.
const SMOKE_VERTEX = /* glsl */`
#include <common>
#include <fog_pars_vertex>
#include <lights_pars_begin>
attribute float aAlpha;
uniform vec3 uSky[ 9 ];
varying vec3 vLight;
varying float vAlpha;
varying vec2 vUv;
#ifdef SOFT_PARTICLES
varying float vViewZ;
varying vec2 vProj;
#endif

// Lys trænger lidt om på bagsiden af en puf (wrap), og røg mellem kameraet og en lyskilde
// lyser op (fremadspredning) – derfor gløder røgen i modlys.
float smokeNL( vec3 n, vec3 l, vec3 v ) {
  float wrap = max( ( dot( n, l ) + 0.5 ) / 1.5, 0.0 );
  float forward = pow( max( dot( -v, l ), 0.0 ), 6.0 );
  return wrap + 1.2 * forward;
}

void main() {
  vUv = uv;
  vAlpha = aAlpha;
  vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4( position, 1.0 );
  vec3 n = normalize( normalMatrix * ( mat3( instanceMatrix ) * normal ) );
  vec3 v = normalize( -mvPosition.xyz );
  vec3 irradiance = max( getLightProbeIrradiance( uSky, n ), vec3( 0.0 ) ) + ambientLightColor;
  IncidentLight light;
  #if NUM_DIR_LIGHTS > 0
  for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
    getDirectionalLightInfo( directionalLights[ i ], light );
    irradiance += smokeNL( n, light.direction, v ) * light.color;
  }
  #endif
  #if NUM_SPOT_LIGHTS > 0
  for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
    getSpotLightInfo( spotLights[ i ], mvPosition.xyz, light );
    irradiance += smokeNL( n, light.direction, v ) * light.color;
  }
  #endif
  #if NUM_POINT_LIGHTS > 0
  for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
    getPointLightInfo( pointLights[ i ], mvPosition.xyz, light );
    irradiance += smokeNL( n, light.direction, v ) * light.color;
  }
  #endif
  vec3 tint = vec3( 1.0 );
  #ifdef USE_INSTANCING_COLOR
  tint = instanceColor;
  #endif
  vLight = irradiance * RECIPROCAL_PI * tint;     // hvid Lambert-flade, som three's egne materialer
  gl_Position = projectionMatrix * mvPosition;
  #ifdef SOFT_PARTICLES
  vViewZ = mvPosition.z;
  vProj = vec2( projectionMatrix[ 2 ][ 2 ], projectionMatrix[ 3 ][ 2 ] );
  #endif
  #include <fog_vertex>
}
`;

const SMOKE_FRAGMENT = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform sampler2D alphaMap;
uniform float uAlbedo;
varying vec3 vLight;
varying float vAlpha;
varying vec2 vUv;
#ifdef SOFT_PARTICLES
uniform sampler2D tSceneDepth;
varying float vViewZ;
varying vec2 vProj;
#endif

void main() {
  float a = texture2D( alphaMap, vUv ).g * vAlpha;
  #ifdef SOFT_PARTICLES
  // Scenens dybde i netop denne pixel, regnet tilbage til meter foran kameraet (projektionen baglæns).
  // Ligger asfalt eller bil foran pufferen, er den skjult; lige bag pufferen falmer den blødt ud.
  float ndc = texelFetch( tSceneDepth, ivec2( gl_FragCoord.xy ), 0 ).x * 2.0 - 1.0;
  float sceneZ = vProj.y / ( -ndc - vProj.x );
  a *= clamp( ( vViewZ - sceneZ ) / ${SOFT_DISTANCE.toFixed(2)}, 0.0, 1.0 );
  #endif
  if ( a < 0.004 ) discard;
  gl_FragColor = vec4( vLight * uAlbedo, a );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

/** Blød, lidt uregelmæssig "puf" som alpha-tekstur (lavet med kode, så der ikke skal hentes en fil). */
function makePuffTexture(n = 64) {
  const hash = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const smooth = t => t * t * (3 - 2 * t);
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = smooth(x - xi), yf = smooth(y - yi);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n - 0.5, v = (y + 0.5) / n - 0.5;
      const r = Math.hypot(u, v) * 2;
      // Gauss-agtigt fald (ingen synlig kant), der rammer 0 præcis ved kanten af kortet
      const fall = r >= 1 ? 0 : (Math.exp(-3.5 * r * r) - Math.exp(-3.5)) / (1 - Math.exp(-3.5));
      const fbm = 0.5 * noise(u * 6 + 10, v * 6 + 10) + 0.3 * noise(u * 12 + 3, v * 12 + 7) + 0.2 * noise(u * 24, v * 24);
      const a = Math.min(1, fall * (0.3 + 0.95 * fbm));
      data.fill(Math.round(a * 255), (y * n + x) * 4, (y * n + x) * 4 + 4);
    }
  }
  const tex = new THREE.DataTexture(data, n, n);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Et kvadrat på 1 × 1 m, hvis normaler peger udad som på en halvkugle. */
function makePuffGeometry() {
  const g = new THREE.PlaneGeometry(1, 1);
  const pos = g.getAttribute('position'), nor = g.getAttribute('normal');
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i) * 1.6, pos.getY(i) * 1.6, 1).normalize();
    nor.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/**
 * Røg i `scene`. emit(x, y, z, vx, vz, mængde) – mængde er antal puffer (brøker afrundes tilfældigt),
 * update(dt) flytter, sorterer og tegner. `camera` bruges til at vende og sortere pufferne.
 * `overlay` ({ layer, sceneDepth } fra createOverlayPasses): røgen tegnes efter AO og laver selv en
 * blød dybdetest mod scenens dybde. Uden overlay tegnes den med scenen og den almindelige dybdetest.
 */
export function createSmoke(scene, {
  maxParticles = 600, camera = null, random = Math.random,
  ambient = Array.from({ length: 9 }, () => new THREE.Vector3()),
  overlay = null,
} = {}) {
  const max = maxParticles;
  // Partiklernes tilstand (struktur af arrays – ingen objekter pr. puf).
  const px = new Float32Array(max), py = new Float32Array(max), pz = new Float32Array(max);
  const vx = new Float32Array(max), vy = new Float32Array(max), vz = new Float32Array(max);
  const age = new Float32Array(max), life = new Float32Array(max);
  const grow = new Float32Array(max), spin = new Float32Array(max), angle = new Float32Array(max);
  const shade = new Float32Array(max);
  let next = 0;                          // ringbuffer: den ældste overskrives først

  const geometry = makePuffGeometry();
  const alphaAttr = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  alphaAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aAlpha', alphaAttr);

  const material = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog, {
      alphaMap: { value: null }, uSky: { value: [] }, uAlbedo: { value: ALBEDO },
    }]),
    vertexShader: SMOKE_VERTEX,
    fragmentShader: SMOKE_FRAGMENT,
    lights: true, fog: true, transparent: true, depthWrite: false,
  });
  material.uniforms.alphaMap.value = makePuffTexture();
  material.uniforms.uSky.value = ambient;   // samme array som lysmiljøets – følger med, når tidspunktet skifter
  if (overlay) {
    material.uniforms.tSceneDepth = overlay.sceneDepth;   // samme objekt – peger på dette billedes dybde
    material.defines = { SOFT_PARTICLES: '' };
    material.depthTest = false;                           // dybdetesten sker i shaderen
  }

  const mesh = new THREE.InstancedMesh(geometry, material, max);
  mesh.name = 'TireSmoke';
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;                  // efter dæksporene
  if (overlay) mesh.layers.set(overlay.layer);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);

  function spawn(x, y, z, svx, svz) {
    const i = next;
    next = (next + 1) % max;
    px[i] = x + (random() - 0.5) * 0.3;
    py[i] = y;
    pz[i] = z + (random() - 0.5) * 0.3;
    vx[i] = svx + (random() - 0.5) * 2 * SPREAD;
    vy[i] = RISE * (0.7 + 0.6 * random());
    vz[i] = svz + (random() - 0.5) * 2 * SPREAD;
    age[i] = 0;
    life[i] = LIFE * (0.9 + 0.2 * random());
    grow[i] = 0.85 + 0.3 * random();
    angle[i] = random() * Math.PI * 2;
    spin[i] = (random() - 0.5) * 0.8;
    shade[i] = 0.82 + 0.18 * random();
  }

  function emit(x, y, z, svx, svz, amount) {
    if (!(amount > 0)) return;
    const whole = Math.floor(amount);
    const n = whole + (random() < amount - whole ? 1 : 0);
    for (let k = 0; k < n; k++) spawn(x, y, z, svx, svz);
  }

  // Genbrugte hjælpere til update (ingen nye objekter pr. billede).
  const order = new Uint16Array(max);
  const depth = new Float32Array(max);
  const byDepth = (a, b) => depth[b] - depth[a];        // fjernest først
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), roll = new THREE.Quaternion();
  const p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const Z = new THREE.Vector3(0, 0, 1);
  const camQ = new THREE.Quaternion();
  const camP = new THREE.Vector3();

  function sizeOf(i) {
    const t = Math.min(1, age[i] / life[i]);
    const eased = 1 - (1 - t) * (1 - t);
    return (SIZE_START + (SIZE_END - SIZE_START) * eased) * grow[i];
  }

  function update(dt) {
    let live = 0;
    const drag = Math.exp(-DRAG * dt);
    if (camera) { camQ.copy(camera.quaternion); camP.copy(camera.position); }
    for (let i = 0; i < max; i++) {
      if (life[i] <= 0) continue;
      age[i] += dt;
      if (age[i] >= life[i]) { life[i] = 0; continue; }
      px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
      vx[i] *= drag; vz[i] *= drag;
      angle[i] += spin[i] * dt;
      const dx = px[i] - camP.x, dy = py[i] - camP.y, dz = pz[i] - camP.z;
      depth[i] = dx * dx + dy * dy + dz * dz;
      order[live++] = i;
    }
    const sorted = order.subarray(0, live);
    if (camera) sorted.sort(byDepth);

    for (let k = 0; k < live; k++) {
      const i = sorted[k];
      const size = sizeOf(i);
      p.set(px[i], Math.max(py[i], GROUND_RATIO * size), pz[i]);
      roll.setFromAxisAngle(Z, angle[i]);
      q.multiplyQuaternions(camQ, roll);
      s.setScalar(size);
      mesh.setMatrixAt(k, m.compose(p, q, s));
      mesh.setColorAt(k, c.setScalar(shade[i]));

      const t = age[i] / life[i];
      const fadeIn = Math.min(1, age[i] / FADE_IN);
      const fadeOut = Math.pow(1 - t, 1.5);
      const near = camera
        ? THREE.MathUtils.clamp((Math.sqrt(depth[i]) - NEAR_FADE[0]) / (NEAR_FADE[1] - NEAR_FADE[0]), 0, 1)
        : 1;
      alphaAttr.array[k] = PEAK_ALPHA * fadeIn * fadeOut * near;
    }
    mesh.count = live;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    alphaAttr.needsUpdate = true;
  }

  return {
    mesh,
    emit,
    update,
    get count() { return mesh.count; },
  };
}
