// Kameraer (C skifter): "near" og "far" bag bilen (drejer med mod kørselsretningen i en drift),
// "hood" på motorhjelmen og "bumper" lavt foran kofangeren. Hold musen nede og træk for at kigge rundt;
// slip, så glider kameraet tilbage. Over 80 km/t ryster kameraet let, og linsen bliver bredere med farten.
// Bruger kun kameraets position/lookAt/fov, så det kan testes uden three.js.

const DEG = Math.PI / 180;
export const CAMERA_MODES = ['near', 'far', 'hood', 'bumper'];
/** Navnet, spilleren ser, når der skiftes kamera. */
export const CAMERA_NAMES = { near: 'Chase', far: 'Far chase', hood: 'Hood', bumper: 'Bumper' };

/** Næste kamera, når man trykker C. Et ukendt (fx det gamle 'chase') starter forfra. */
export function nextCameraMode(mode) {
  const i = CAMERA_MODES.indexOf(mode);
  return CAMERA_MODES[(i + 1) % CAMERA_MODES.length];
}

// Kamera C (2026-12-15): 8,4 m bag bilen og 48° gjorde bilen for lille (ca. 12 % af skærmens bredde).
// "near" er 4,6 m bag og 2,1 m oppe (brugeren 2026-12-17: tættere og lidt højere). Kameraet sigter lavt (0,6 m),
// så bilen står højere i billedet og fri af speedometeret. "far" (2026-12-16) viser mere af banen.
const CHASE = {
  near: { distance: 4.6, height: 2.1, look: 0.6 },
  far: { distance: 7.6, height: 2.9, look: 0.8 },
};
const DRIFT_FOLLOW = 0.5;          // hvor meget kameraet drejer med mod hastigheden (0 = heading, 1 = velocity)
const MAX_DRIFT_FOLLOW_DEG = 80;   // spins svinger ikke kameraet rundt på siden
// Over 90° kører bilen mere baglæns end sidelæns: drejet aftager mod 0 ved 180°, så kameraet står bag
// bilen, når man bakker, og ikke springer fra side til side, når vinklen skifter fra +180° til −180°.

// Fast på bilen. forward = meter foran bilens midte; bumper bruger bilens halve længde (setCar).
const MOUNT = {
  hood: { forward: 1.1, height: 1.08, look: 30, drop: 0.4, fov: 8 },   // ser ikke bilen: bredere linse
  bumper: { ahead: 0.1, height: 0.45, look: 30, drop: 0.1, fov: 10 },
};
const FOV_MIN = 52, FOV_MAX = 65, FOV_SPEED = 200 / 3.6;
const POS_RATE = 6, LOOK_RATE = 12; // fjeder-udglatning (1/s)

// Musen: 0,005 rad pr. pixel ≈ 90° på 300 px. Højst et kig lige bagud; op/ned inden for et lille spænd.
const LOOK_PER_PX = 0.005;
const LOOK_PITCH_MIN = -0.35, LOOK_PITCH_MAX = 0.8;
const LOOK_RETURN = 4;             // 1/s – hvor hurtigt kameraet glider tilbage, når musen slippes
const MIN_CAMERA_Y = 0.35;         // aldrig ned under vejen

// Fartrystelse: starter ved 80 km/t og er fuld ved 200 km/t. Lille, så det føles som fart, ikke som et jordskælv.
const SHAKE_FROM = 80 / 3.6, SHAKE_FULL = 200 / 3.6;
const SHAKE_CHASE = 0.03, SHAKE_MOUNT = 0.012;   // meter

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function fovForSpeed(speed) {
  return FOV_MIN + (FOV_MAX - FOV_MIN) * clamp(speed / FOV_SPEED, 0, 1);
}

/** Hvor kameraet vil være bag bilen. driftAngle i grader (positiv = glider mod venstre). */
export function chaseTarget(carPose, velocity, driftAngle, rig = CHASE.near) {
  const backwards = clamp((180 - Math.abs(driftAngle)) / 90, 0, 1);
  const follow = clamp(driftAngle, -MAX_DRIFT_FOLLOW_DEG, MAX_DRIFT_FOLLOW_DEG) * backwards * DRIFT_FOLLOW * DEG;
  const yaw = carPose.yaw + follow;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  return {
    position: { x: carPose.x - fx * rig.distance, y: rig.height, z: carPose.z - fz * rig.distance },
    lookAt: { x: carPose.x, y: rig.look, z: carPose.z },
  };
}

function mountTarget(carPose, m, halfLength) {
  const fx = Math.sin(carPose.yaw), fz = Math.cos(carPose.yaw);
  const forward = m.forward ?? halfLength + m.ahead;
  return {
    position: { x: carPose.x + fx * forward, y: m.height, z: carPose.z + fz * forward },
    lookAt: { x: carPose.x + fx * m.look, y: m.height - m.drop, z: carPose.z + fz * m.look },
  };
}

/** Drejer vektoren (x, y, z) med `yaw` om lodret og hæver/sænker den `pitch` rad (positiv = opad). */
function turn(v, yaw, pitch) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const x = v.x * c + v.z * s, z = -v.x * s + v.z * c;
  const h = Math.hypot(x, z), r = Math.hypot(h, v.y);
  if (r < 1e-9) return;
  const e = Math.atan2(v.y, h) + pitch;
  const k = h > 1e-9 ? r * Math.cos(e) / h : 0;
  v.x = x * k; v.y = r * Math.sin(e); v.z = z * k;
}

export function createCameraRig(camera) {
  const pos = { x: 0, y: 0, z: 0 };
  const look = { x: 0, y: 0, z: 0 };
  const view = { x: 0, y: 0, z: 0 };
  let fresh = true;
  let halfLength = 2.2;
  let lookYaw = 0, lookPitch = 0, held = false;
  let clock = 0;

  const follow = (cur, to, k) => {
    cur.x += (to.x - cur.x) * k; cur.y += (to.y - cur.y) * k; cur.z += (to.z - cur.z) * k;
  };
  const copy = (cur, to) => { cur.x = to.x; cur.y = to.y; cur.z = to.z; };

  const rig = {
    mode: 'near',
    /** Bilens mål (fysikkens collision.length), så kofanger-kameraet sidder lige foran netop denne bil. */
    setCar({ length }) { halfLength = length / 2; },
    /** Næste update hopper direkte på plads (efter reset eller skift af kamera) og glemmer musens kig. */
    snap() { fresh = true; lookYaw = lookPitch = 0; held = false; },
    /** Musen trukket dx, dy pixels (højre/ned er positive): kig til højre/ned. */
    look(dx, dy) {
      held = true;
      lookYaw = clamp(lookYaw - dx * LOOK_PER_PX, -Math.PI, Math.PI);
      lookPitch = clamp(lookPitch + dy * LOOK_PER_PX, LOOK_PITCH_MIN, LOOK_PITCH_MAX);
    },
    /** Musen sluppet: kameraet glider tilbage. */
    releaseLook() { held = false; },
    update(dt, carPose, velocity, speed) {
      const chase = CHASE[rig.mode];
      if (chase) {
        const s = Math.sin(carPose.yaw), c = Math.cos(carPose.yaw);
        const vLong = velocity.x * s + velocity.z * c;
        const vLat = velocity.x * c - velocity.z * s;
        const drift = speed > 1 ? Math.atan2(vLat, vLong) / DEG : 0;
        const target = chaseTarget(carPose, velocity, drift, chase);
        if (fresh) {
          copy(pos, target.position);
          copy(look, target.lookAt);
        } else {
          follow(pos, target.position, 1 - Math.exp(-POS_RATE * dt));
          follow(look, target.lookAt, 1 - Math.exp(-LOOK_RATE * dt));
        }
      } else {
        const target = mountTarget(carPose, MOUNT[rig.mode] ?? MOUNT.hood, halfLength);
        copy(pos, target.position);              // fast på bilen – ingen fjeder
        copy(look, target.lookAt);
      }
      fresh = false;

      if (!held) {
        const back = Math.exp(-LOOK_RETURN * dt);
        lookYaw *= back;
        lookPitch *= back;
      }
      // Musens kig: bag bilen svinger kameraet rundt om sigtepunktet; fast på bilen drejer kun blikket.
      let cx = pos.x, cy = pos.y, cz = pos.z, lx = look.x, ly = look.y, lz = look.z;
      if (lookYaw !== 0 || lookPitch !== 0) {
        if (chase) {
          view.x = cx - lx; view.y = cy - ly; view.z = cz - lz;
          turn(view, lookYaw, lookPitch);
          cx = lx + view.x; cy = Math.max(ly + view.y, MIN_CAMERA_Y); cz = lz + view.z;
        } else {
          view.x = lx - cx; view.y = ly - cy; view.z = lz - cz;
          turn(view, lookYaw, -lookPitch);
          lx = cx + view.x; ly = cy + view.y; lz = cz + view.z;
        }
      }

      clock += dt;
      const shake = clamp((speed - SHAKE_FROM) / (SHAKE_FULL - SHAKE_FROM), 0, 1) * (chase ? SHAKE_CHASE : SHAKE_MOUNT);
      if (shake > 0) {
        cx += shake * (0.6 * Math.sin(clock * 23.1) + 0.4 * Math.sin(clock * 37.7 + 1.3));
        cy += shake * (0.6 * Math.sin(clock * 29.3 + 0.7) + 0.4 * Math.sin(clock * 41.9 + 2.1));
      }

      camera.position.set(cx, cy, cz);
      camera.lookAt(lx, ly, lz);
      const fov = fovForSpeed(speed) + (chase ? 0 : (MOUNT[rig.mode] ?? MOUNT.hood).fov);
      if (camera.fov !== fov) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    },
  };
  return rig;
}
