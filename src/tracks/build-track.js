// Bygger 3D-banen ud fra banedata (fx DRIFT_PAD): asfalt, malede linjer, autoværn og lygtepæle.
// Overført fra grafiktesten (spike-showroom/scene.js), nu i meter.
import * as THREE from 'three';
import { applyNoTile } from '../render/no-tile.js';

const BASE = import.meta.env.BASE_URL;
const TILE_METERS = 2.5;        // ét asfalt-fliseelement ≈ 2,5 m
const CANVAS_PX = 2048;         // lærredets bredde i pixels
const MARGIN = 8;               // lærredet går 8 m ud over de malede kanter

/** Seedet tilfældighed, så banen ser ens ud hver gang. */
function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function makeTextureLoader(renderer) {
  const loader = new THREE.TextureLoader();
  const aniso = renderer.capabilities.getMaxAnisotropy();
  return (file, repeat, srgb) => {
    const t = loader.load(`${BASE}assets/textures/${file}`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
}

function makeGround(pad, tiled) {
  const repeat = (pad.groundRadius * 2) / TILE_METERS;
  const material = new THREE.MeshStandardMaterial({
    map: tiled('asphalt_track_diff_2k.jpg', repeat, true),
    normalMap: tiled('asphalt_track_nor_gl_2k.jpg', repeat, false),
    roughnessMap: tiled('asphalt_track_rough_2k.jpg', repeat, false),
    roughness: 1.0,
  });
  applyNoTile(material);   // ellers ses fliserne som firkanter/bånd ud over banen
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(pad.groundRadius, 128), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}

/** Malede linjer og slid, tegnet på et lærred der ligger lige over asfalten. */
function makeMarkings(pad, renderer) {
  const { circle, boundary } = pad.markings;
  const W = (boundary.hx + MARGIN) * 2, D = (boundary.hz + MARGIN) * 2;   // meter
  const k = CANVAS_PX / W;                                                // pixels pr. meter
  const c = document.createElement('canvas');
  c.width = CANVAS_PX;
  c.height = Math.round(D * k);
  const g = c.getContext('2d');
  const X = x => (x + W / 2) * k, Z = z => (z + D / 2) * k;
  const rnd = seeded(7);

  function line(x1, z1, x2, z2, color, w = 0.16) {
    g.beginPath(); g.moveTo(X(x1), Z(z1)); g.lineTo(X(x2), Z(z2));
    g.strokeStyle = color; g.lineWidth = w * k; g.stroke();
  }
  const white = 'rgba(235,235,228,0.85)', yellow = 'rgba(230,180,40,0.85)';

  // stiplet drift-cirkel
  g.setLineDash([1.2 * k, 0.8 * k]);
  g.beginPath(); g.arc(X(circle.x), Z(circle.z), circle.r * k, 0, Math.PI * 2);
  g.strokeStyle = white; g.lineWidth = 0.18 * k; g.stroke();
  g.setLineDash([]);

  // banens kant
  const { hx, hz } = boundary;
  line(-hx, -hz, hx, -hz, white); line(hx, -hz, hx, hz, white);
  line(hx, hz, -hx, hz, white);   line(-hx, hz, -hx, -hz, white);

  // gule bokse langs startsiden
  const boxDepth = 6, boxHalf = 36;
  for (let x = -boxHalf; x <= boxHalf; x += 4) line(x, -hz, x, -hz + boxDepth, yellow, 0.14);
  line(-boxHalf, -hz + boxDepth, boxHalf, -hz + boxDepth, yellow, 0.14);

  // Slid: små huller i malingen, så den ikke ser helt ny ud
  g.globalCompositeOperation = 'destination-out';
  const holes = Math.round(26000 * (c.width * c.height) / (2048 * 2048));
  for (let i = 0; i < holes; i++) {
    g.fillStyle = `rgba(0,0,0,${0.3 + rnd() * 0.6})`;
    g.fillRect(rnd() * c.width, rnd() * c.height, 1 + rnd() * 2.5, 1 + rnd() * 2.5);
  }
  g.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({
    map: tex, transparent: true, depthWrite: false, roughness: 0.85,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}

/** Betonautoværn (jersey barriers) som én InstancedMesh langs banens linjestykker. */
function makeBarriers(pad, tiled) {
  const profile = new THREE.Shape([
    [-0.38, 0], [0.38, 0], [0.38, 0.08], [0.2, 0.3], [0.1, 0.95], [-0.1, 0.95], [-0.2, 0.3], [-0.38, 0.08],
  ].map(([x, y]) => new THREE.Vector2(x, y)));
  const LEN = 3.4, GAP = 0.12, step = LEN + GAP;
  const geo = new THREE.ExtrudeGeometry(profile, { depth: LEN, bevelEnabled: false });
  geo.translate(0, 0, -LEN / 2);
  const mat = new THREE.MeshStandardMaterial({
    map: tiled('brushed_concrete_diff_1k.jpg', 0.6, true),
    normalMap: tiled('brushed_concrete_nor_gl_1k.jpg', 0.6, false),
    roughnessMap: tiled('brushed_concrete_rough_1k.jpg', 0.6, false),
    color: 0xd8d4cc,
  });

  const places = [];
  for (const { a, b } of pad.barriers) {
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    const n = Math.floor(len / step);
    const start = (len - n * step) / 2 + step / 2;
    const ry = Math.atan2(dx, dz);
    for (let i = 0; i < n; i++) {
      const t = (start + i * step) / len;
      places.push([a.x + dx * t, a.z + dz * t, ry]);
    }
  }

  const inst = new THREE.InstancedMesh(geo, mat, places.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
  const rnd = seeded(3);
  places.forEach(([x, z, ry], i) => {
    q.setFromAxisAngle(up, ry + (rnd() - 0.5) * 0.03);           // lidt skæve, som i virkeligheden
    pos.set(x + (rnd() - 0.5) * 0.15, 0, z + (rnd() - 0.5) * 0.15);
    inst.setMatrixAt(i, m.compose(pos, q, one));
  });
  inst.castShadow = inst.receiveShadow = true;
  return inst;
}

/** Lygtepæle med SpotLights. Returnerer en funktion, der tænder/slukker dem. */
function makeLamps(pad, group) {
  const headMat = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, emissive: 0xffd7a0, emissiveIntensity: 0 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x55585c, metalness: 0.8, roughness: 0.45 });
  const H = pad.lampHeight, armLen = 3;
  const poleGeo = new THREE.CylinderGeometry(0.12, 0.18, H, 12);
  const armGeo = new THREE.BoxGeometry(0.12, 0.12, armLen);
  const headGeo = new THREE.BoxGeometry(1.4, 0.25, 0.6);
  const spots = [];

  for (const { x, z } of pad.lamps) {
    const toCenter = new THREE.Vector3(-x, 0, -z).normalize();
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(x, H / 2, z);
    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(x + toCenter.x * armLen / 2, H - 0.1, z + toCenter.z * armLen / 2);
    arm.lookAt(x + toCenter.x * armLen, H - 0.1, z + toCenter.z * armLen);
    const headPos = new THREE.Vector3(x + toCenter.x * armLen, H - 0.3, z + toCenter.z * armLen);
    // Kun undersiden af lampehovedet lyser (side 3 = -y)
    const head = new THREE.Mesh(headGeo, [poleMat, poleMat, poleMat, headMat, poleMat, poleMat]);
    head.position.copy(headPos);
    head.lookAt(headPos.x + toCenter.x, headPos.y, headPos.z + toCenter.z);
    for (const o of [pole, arm, head]) { o.castShadow = true; group.add(o); }

    const spot = new THREE.SpotLight(0xffd7a0, 0, 0, 0.85, 0.7, 2);
    spot.position.copy(headPos).add(new THREE.Vector3(0, -0.2, 0));
    spot.target.position.set(headPos.x + toCenter.x * 8, 0, headPos.z + toCenter.z * 8);
    spot.visible = false;
    group.add(spot, spot.target);
    spots.push(spot);
  }

  return function setLamps(intensity) {
    const on = intensity > 0;
    headMat.emissiveIntensity = on ? 40 : 0;
    for (const s of spots) { s.intensity = intensity; s.visible = on; }   // slukkede lys koster intet
  };
}

/**
 * Bygger banen. Gruppen har `userData.setLamps(intensity)` og `userData.setWet(bool)`,
 * som lysmiljøet (environment.js) bruger, når tidspunkt eller vejr skifter.
 */
export function buildTrack(pad, ctx) {
  const tiled = makeTextureLoader(ctx.renderer);
  const group = new THREE.Group();
  group.name = pad.name ?? 'track';

  const ground = makeGround(pad, tiled);
  group.add(ground, makeMarkings(pad, ctx.renderer), makeBarriers(pad, tiled));
  const setLamps = makeLamps(pad, group);

  group.userData.setLamps = setLamps;
  group.userData.setWet = wet => {
    ground.material.roughness = wet ? 0.15 : 1.0;
    ground.material.color.set(wet ? 0x6f6f6f : 0xffffff);
  };
  return group;
}
