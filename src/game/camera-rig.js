// Kamera: "chase" bag bilen (drejer med mod kørselsretningen i en drift) eller "hood" på motorhjelmen.
// Bruger kun kameraets position/lookAt/fov, så det kan testes uden three.js.

const DEG = Math.PI / 180;
// Smal linse langt væk: 60–72° på 6,5 m pustede bilens nære ende op ("deform" bil). 48° på 8,4 m
// giver samme bilstørrelse på skærmen med naturlige proportioner.
const DISTANCE = 8.4;
const HEIGHT = 2.6;
const LOOK_HEIGHT = 0.9;
const DRIFT_FOLLOW = 0.5;          // hvor meget kameraet drejer med mod hastigheden (0 = heading, 1 = velocity)
const MAX_DRIFT_FOLLOW_DEG = 80;   // spins svinger ikke kameraet rundt på siden
// Over 90° kører bilen mere baglæns end sidelæns: drejet aftager mod 0 ved 180°, så kameraet står bag
// bilen, når man bakker, og ikke springer fra side til side, når vinklen skifter fra +180° til −180°.
const FOV_MIN = 48, FOV_MAX = 58, FOV_SPEED = 160 / 3.6;
const HOOD_EXTRA_FOV = 12;          // motorhjelmen ser ikke bilen, så den må gerne være vidvinkel
const POS_RATE = 6, LOOK_RATE = 12; // fjeder-udglatning (1/s)
const HOOD = { forward: 1.1, height: 1.08, look: 30 };

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function fovForSpeed(speed) {
  return FOV_MIN + (FOV_MAX - FOV_MIN) * clamp(speed / FOV_SPEED, 0, 1);
}

/** Hvor kameraet vil være bag bilen. driftAngle i grader (positiv = glider mod venstre). */
export function chaseTarget(carPose, velocity, driftAngle) {
  const backwards = clamp((180 - Math.abs(driftAngle)) / 90, 0, 1);
  const follow = clamp(driftAngle, -MAX_DRIFT_FOLLOW_DEG, MAX_DRIFT_FOLLOW_DEG) * backwards * DRIFT_FOLLOW * DEG;
  const yaw = carPose.yaw + follow;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  return {
    position: { x: carPose.x - fx * DISTANCE, y: HEIGHT, z: carPose.z - fz * DISTANCE },
    lookAt: { x: carPose.x, y: LOOK_HEIGHT, z: carPose.z },
  };
}

function hoodTarget(carPose) {
  const fx = Math.sin(carPose.yaw), fz = Math.cos(carPose.yaw);
  return {
    position: { x: carPose.x + fx * HOOD.forward, y: HOOD.height, z: carPose.z + fz * HOOD.forward },
    lookAt: { x: carPose.x + fx * HOOD.look, y: HOOD.height - 0.4, z: carPose.z + fz * HOOD.look },
  };
}

export function createCameraRig(camera) {
  const pos = { x: 0, y: 0, z: 0 };
  const look = { x: 0, y: 0, z: 0 };
  let fresh = true;

  const follow = (cur, to, k) => {
    cur.x += (to.x - cur.x) * k; cur.y += (to.y - cur.y) * k; cur.z += (to.z - cur.z) * k;
  };
  const copy = (cur, to) => { cur.x = to.x; cur.y = to.y; cur.z = to.z; };

  const rig = {
    mode: 'chase',
    /** Næste update hopper direkte på plads (efter reset eller skift af kamera). */
    snap() { fresh = true; },
    update(dt, carPose, velocity, speed) {
      let target;
      if (rig.mode === 'hood') {
        target = hoodTarget(carPose);
        copy(pos, target.position);            // fast på bilen – ingen fjeder
        copy(look, target.lookAt);
      } else {
        const s = Math.sin(carPose.yaw), c = Math.cos(carPose.yaw);
        const vLong = velocity.x * s + velocity.z * c;
        const vLat = velocity.x * c - velocity.z * s;
        const drift = speed > 1 ? Math.atan2(vLat, vLong) / DEG : 0;
        target = chaseTarget(carPose, velocity, drift);
        if (fresh) {
          copy(pos, target.position);
          copy(look, target.lookAt);
        } else {
          follow(pos, target.position, 1 - Math.exp(-POS_RATE * dt));
          follow(look, target.lookAt, 1 - Math.exp(-LOOK_RATE * dt));
        }
      }
      fresh = false;
      camera.position.set(pos.x, pos.y, pos.z);
      camera.lookAt(look.x, look.y, look.z);
      const fov = fovForSpeed(speed) + (rig.mode === 'hood' ? HOOD_EXTRA_FOV : 0);
      if (camera.fov !== fov) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    },
  };
  return rig;
}
