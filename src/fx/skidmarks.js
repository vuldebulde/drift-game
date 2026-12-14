// Dækspor: et mørkt gummibånd på asfalten bag hvert hjul, der glider.
//
// Alle spor ligger i én geometri (ét tegnekald). Hvert stykke er en firkant mellem to punkter på hjulets vej;
// når bufferen er fuld, overskrives det ældste stykke (ringbuffer). Falmningen regnes på grafikkortet ud fra
// stykkets fødselstid, så der kun skal sendes nye data, når et stykke lægges.
import * as THREE from 'three';

const DEG = Math.PI / 180;
const WIDTH = 0.22;          // m – båndets bredde
const LIFT = 0.01;           // m over asfalten (plus polygonOffset mod flimmer)
const FADE = 60;             // s – så længe et spor kan ses
const MIN_STEP = 0.4;        // m – kortere stykker lægges ikke (så bufferen rækker længere)
const MAX_JUMP = 3;          // m – længere spring (fx reset af bilen) starter et nyt bånd

// Hvornår et hjul glider nok til at sætte gummi af. Dækket har sit greb-maksimum ved 7° / 0,1 (car-concept),
// så sporet begynder lige efter og er fuldt ved et tydeligt glid.
const ANGLE_START = 8 * DEG, ANGLE_FULL = 20 * DEG;
const RATIO_START = 0.15, RATIO_FULL = 0.6;

/** 0..1: hvor meget gummi hjulet sætter af. 0 ved normal kørsel og når hjulet er i luften. */
export function skidIntensity(wheel) {
  if (!(wheel.load > 0)) return 0;
  const a = Math.max(0, (Math.abs(wheel.slipAngle) - ANGLE_START) / (ANGLE_FULL - ANGLE_START));
  const r = Math.max(0, (Math.abs(wheel.slipRatio) - RATIO_START) / (RATIO_FULL - RATIO_START));
  return Math.min(1, Math.hypot(a, r));
}

/**
 * Lægger sporene i `scene`. add(hjul, x, z, intensitet) kaldes hvert billede for hvert hjul;
 * intensitet 0 afbryder båndet. update(dt) lader sporene falme.
 */
export function createSkidmarks(scene, { maxSegments = 4000, wheels = 4 } = {}) {
  const verts = maxSegments * 4;
  const position = new THREE.BufferAttribute(new Float32Array(verts * 3), 3);
  const skid = new THREE.BufferAttribute(new Float32Array(verts * 3), 3);   // intensitet, fødselstid, tværs (0..1)
  const normal = new THREE.BufferAttribute(new Float32Array(verts * 3), 3);
  const index = verts > 65535 ? new Uint32Array(maxSegments * 6) : new Uint16Array(maxSegments * 6);
  for (let s = 0; s < maxSegments; s++) {
    const v = s * 4;
    // hjørner: 0 start-venstre, 1 start-højre, 2 slut-venstre, 3 slut-højre
    index.set([v, v + 2, v + 1, v + 1, v + 2, v + 3], s * 6);
    for (let k = 0; k < 4; k++) {
      normal.setXYZ(v + k, 0, 1, 0);
      skid.setZ(v + k, k % 2);
    }
  }
  position.setUsage(THREE.DynamicDrawUsage);
  skid.setUsage(THREE.DynamicDrawUsage);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  geometry.setAttribute('skid', skid);
  geometry.setIndex(new THREE.BufferAttribute(index, 1));

  const time = { value: 0 };
  const material = new THREE.MeshStandardMaterial({
    color: 0x0c0c0c, roughness: 0.6, metalness: 0, opacity: 0.85,
    transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uSkidTime = time;
    shader.vertexShader = 'attribute vec3 skid;\nuniform float uSkidTime;\nvarying vec2 vSkid;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vSkid = vec2(skid.x * clamp(1.0 - (uSkidTime - skid.y) / ${FADE.toFixed(1)}, 0.0, 1.0), skid.z);`);
    shader.fragmentShader = 'varying vec2 vSkid;\n' +
      shader.fragmentShader.replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
  // bløde kanter og svage striber på langs (dækmønstret)
  float edge = smoothstep(0.0, 0.22, vSkid.y) * smoothstep(1.0, 0.78, vSkid.y);
  diffuseColor.a *= vSkid.x * edge * (0.8 + 0.2 * sin(vSkid.y * 31.4));
  if (diffuseColor.a < 0.003) discard;`);
  };

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Skidmarks';
  mesh.frustumCulled = false;      // sporene ligger spredt over hele banen
  mesh.receiveShadow = true;       // ellers lyser sporet op i bilens skygge
  mesh.renderOrder = 1;            // på jorden: før røg og andre gennemsigtige ting
  scene.add(mesh);

  // Hvert hjuls åbne bånd: sidste punkt og sidste kant (så stykkerne hænger sammen uden revner).
  const open = Array.from({ length: wheels }, () => ({
    has: false, edge: false, x: 0, z: 0, k: 0, born: 0, lx: 0, lz: 0, rx: 0, rz: 0,
  }));
  let head = 0;
  let now = 0;

  function writeVertex(v, x, z, k, born) {
    position.setXYZ(v, x, LIFT, z);
    skid.setX(v, k);
    skid.setY(v, born);
  }

  function add(w, x, z, intensity) {
    const o = open[w];
    if (!(intensity > 0)) { o.has = false; return; }
    const dx = x - o.x, dz = z - o.z;
    const d2 = dx * dx + dz * dz;
    if (!o.has || d2 > MAX_JUMP * MAX_JUMP) {
      Object.assign(o, { has: true, edge: false, x, z, k: intensity, born: now });
      return;
    }
    if (d2 < MIN_STEP * MIN_STEP) return;

    const d = Math.sqrt(d2);
    const nx = (-dz / d) * WIDTH / 2, nz = (dx / d) * WIDTH / 2;   // vinkelret på kørselsretningen
    if (!o.edge) {
      o.lx = o.x + nx; o.lz = o.z + nz;
      o.rx = o.x - nx; o.rz = o.z - nz;
    }
    const v = head * 4;
    writeVertex(v, o.lx, o.lz, o.k, o.born);
    writeVertex(v + 1, o.rx, o.rz, o.k, o.born);
    writeVertex(v + 2, x + nx, z + nz, intensity, now);
    writeVertex(v + 3, x - nx, z - nz, intensity, now);
    position.addUpdateRange(v * 3, 12);
    skid.addUpdateRange(v * 3, 12);
    position.needsUpdate = skid.needsUpdate = true;
    head = (head + 1) % maxSegments;

    Object.assign(o, { edge: true, x, z, k: intensity, born: now, lx: x + nx, lz: z + nz, rx: x - nx, rz: z - nz });
  }

  return {
    mesh,
    add,
    update(dt) {
      now += dt;
      time.value = now;
    },
    /** Antal stykker, der stadig kan ses (til test og fejlfinding – gennemløber hele bufferen). */
    get count() {
      let n = 0;
      for (let s = 0; s < maxSegments; s++) {
        const v = s * 4 + 2;
        if (skid.getX(v) > 0 && now - skid.getY(v) < FADE) n++;
      }
      return n;
    },
  };
}
