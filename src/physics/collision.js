// Sammenstød mellem bilen (4 cirkler langs midterlinjen) og banens autoværn (kapsler) og pæle (cirkler).
// Bilen skubbes ud langs normalen, og der gives en impuls i kontaktpunktet (restitution + friktion),
// så et skævt stød også drejer bilen. Ingen three.js – ren matematik.

const RESTITUTION = 0.2;
const FRICTION = 0.3;

/** Bilens kollisionscirkler i verden. `out` genbruges, hvis den gives. */
export function carCircles(state, col, out = null) {
  const n = col.circles;
  const r = col.width / 2;
  const half = col.length / 2 - r;
  const fx = Math.sin(state.yaw), fz = Math.cos(state.yaw);
  const list = out ?? Array.from({ length: n }, () => ({ x: 0, z: 0, r: 0 }));
  for (let i = 0; i < n; i++) {
    const off = n === 1 ? 0 : half - (2 * half * i) / (n - 1);   // forreste først
    list[i].x = state.x + fx * off;
    list[i].z = state.z + fz * off;
    list[i].r = r;
  }
  return list;
}

/** Cirkel mod kapsel. Giver { nx, nz, depth } (normal ud af autoværnet) eller null. */
export function circleVsCapsule(cx, cz, r, seg, out) {
  const ax = seg.a.x, az = seg.a.z;
  const dx = seg.b.x - ax, dz = seg.b.z - az;
  const len2 = dx * dx + dz * dz;
  let t = len2 > 0 ? ((cx - ax) * dx + (cz - az) * dz) / len2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const px = ax + dx * t, pz = az + dz * t;
  return circleVsPoint(cx, cz, r, px, pz, seg.radius, dx, dz, out);
}

function circleVsPoint(cx, cz, r, px, pz, radius, tx, tz, out) {
  let nx = cx - px, nz = cz - pz;
  const d = Math.hypot(nx, nz);
  const depth = r + radius - d;
  if (depth <= 0) return null;
  if (d > 1e-9) { nx /= d; nz /= d; }
  else {                                     // midt på linjen: brug linjens vinkelret
    const tl = Math.hypot(tx, tz) || 1;
    nx = -tz / tl; nz = tx / tl;
  }
  out.nx = nx; out.nz = nz; out.depth = depth;
  return out;
}

const circles = Array.from({ length: 8 }, () => ({ x: 0, z: 0, r: 0 }));
const hit = { nx: 0, nz: 0, depth: 0 };
const MAX_CONTACTS = 16;
const ITERATIONS = 12;
const contacts = Array.from({ length: MAX_CONTACTS }, () => ({
  nx: 0, nz: 0, depth: 0, rx: 0, rz: 0, tx: 0, tz: 0, target: 0, effN: 0, effT: 0, jn: 0, jt: 0,
}));

/**
 * Løser alle sammenstød for bilens nuværende position (ændrer state.x/z/vx/vz/yawRate).
 * Returnerer { impactSpeed, impactRear }: den største fart (m/s) bilen ramte med langs normalen,
 * og om det stød var med bagenden (til "Wall Tap").
 *
 * 1) Find alle kontakter. 2) Skub bilen ud – kun det der mangler langs hver normal, så fire
 * cirkler mod samme væg ikke skubber fire gange. 3) Løs impulserne for alle kontakter sammen over
 * nogle gennemløb (projected Gauss-Seidel), så de ikke giver ekstra energi.
 */
export function resolveCollisions(state, col, track, def, out = { impactSpeed: 0, impactRear: false }) {
  out.impactSpeed = 0;
  out.impactRear = false;
  if (!track) return out;
  const n = col.circles;
  const list = carCircles(state, col, circles.length >= n ? circles : null);
  const barriers = track.barriers ?? [];
  const poles = track.poles ?? [];
  let count = 0;

  for (let i = 0; i < n; i++) {
    const c = list[i];
    for (let k = 0; k < barriers.length + poles.length && count < MAX_CONTACTS; k++) {
      const pole = k >= barriers.length ? poles[k - barriers.length] : null;
      const found = pole
        ? circleVsPoint(c.x, c.z, c.r, pole.x, pole.z, pole.radius, 1, 0, hit)
        : circleVsCapsule(c.x, c.z, c.r, barriers[k], hit);
      if (found) addContact(contacts[count++], state, c, def);
    }
  }
  if (count === 0) return out;

  let pushX = 0, pushZ = 0;
  for (let i = 0; i < count; i++) {
    const k = contacts[i];
    const missing = k.depth - (pushX * k.nx + pushZ * k.nz);
    if (missing > 0) { pushX += k.nx * missing; pushZ += k.nz * missing; }
  }
  state.x += pushX;
  state.z += pushZ;

  const invM = 1 / def.mass, invI = 1 / def.inertiaYaw;
  for (let i = 0; i < count; i++) {
    const k = contacts[i];
    const vn = pointVel(state, k, k.nx, k.nz);
    if (-vn > out.impactSpeed) {
      out.impactSpeed = -vn;
      // Bagenden: kontaktpunktet ligger bag tyngdepunktet langs bilens næse.
      out.impactRear = k.rx * Math.sin(state.yaw) + k.rz * Math.cos(state.yaw) < 0;
    }
    k.target = vn < 0 ? -RESTITUTION * vn : 0;
  }
  for (let it = 0; it < ITERATIONS; it++) {
    for (let i = 0; i < count; i++) {
      const k = contacts[i];
      // Normal: nå mål-farten, men aldrig trække bilen ind mod væggen (samlet impuls ≥ 0).
      const vn = pointVel(state, k, k.nx, k.nz);
      const jn = Math.max(0, k.jn + (k.target - vn) / k.effN);
      push(state, k, k.nx, k.nz, jn - k.jn, invM, invI);
      k.jn = jn;
      // Friktion langs væggen, højst FRICTION × normal-impulsen.
      const vt = pointVel(state, k, k.tx, k.tz);
      const lim = FRICTION * k.jn;
      const jt = Math.min(lim, Math.max(-lim, k.jt - vt / k.effT));
      push(state, k, k.tx, k.tz, jt - k.jt, invM, invI);
      k.jt = jt;
    }
  }
  return out;
}

function addContact(k, state, c, def) {
  const invM = 1 / def.mass, invI = 1 / def.inertiaYaw;
  k.nx = hit.nx; k.nz = hit.nz; k.depth = hit.depth;
  k.tx = -hit.nz; k.tz = hit.nx;
  // Kontaktpunktet på bilens kant, målt fra tyngdepunktet.
  k.rx = c.x - hit.nx * c.r - state.x;
  k.rz = c.z - hit.nz * c.r - state.z;
  const rn = k.rz * k.nx - k.rx * k.nz;
  const rt = k.rz * k.tx - k.rx * k.tz;
  k.effN = invM + rn * rn * invI;
  k.effT = invM + rt * rt * invI;
  k.jn = 0; k.jt = 0;
}

/** Kontaktpunktets fart langs (dx, dz): v + ω × r, med ω om +y → (vx + ω·rz, vz − ω·rx). */
function pointVel(state, k, dx, dz) {
  return (state.vx + state.yawRate * k.rz) * dx + (state.vz - state.yawRate * k.rx) * dz;
}

function push(state, k, dx, dz, j, invM, invI) {
  state.vx += dx * j * invM;
  state.vz += dz * j * invM;
  state.yawRate += (k.rz * dx - k.rx * dz) * j * invI;
}
