// Opstart og spil-løkke: input → drift-hjælp → fysik (fast 120 Hz) → bil-visning → kamera → render.
import { createRenderer } from './render/renderer.js';
import { createAutoQuality, QUALITY_LEVELS } from './render/quality.js';
import { createEnvironment } from './render/environment.js';
import { DRIFT_PAD } from './tracks/drift-pad.js';
import { buildTrack } from './tracks/build-track.js';
import { CAR_CONCEPT } from './cars/car-concept.js';
import { loadCarModel } from './cars/load-car-model.js';
import { createCarView, createPose, copyPose } from './cars/car-view.js';
import { createVehicle } from './physics/vehicle.js';
import { createFixedStepper } from './physics/fixed-step.js';
import { computeAssist } from './physics/assist.js';
import { createInput, speedSteerFactor } from './input/input.js';
import { createCameraRig } from './game/camera-rig.js';

const app = document.getElementById('app');
const hud = document.getElementById('hud');

const gfx = createRenderer(app);
const quality = createAutoQuality({ thresholdFps: 50, windowMs: 2000, slowWindowsToDrop: 2 });

const track = buildTrack(DRIFT_PAD, gfx);
gfx.scene.add(track);
const environment = createEnvironment({ ...gfx, track });

const fpsEl = document.createElement('div');
fpsEl.className = 'fps';
fpsEl.textContent = '– fps';
hud.append(fpsEl);

gfx.applyQuality(quality.level);
quality.reset(performance.now());

// Indlæsning giver et hak – det må ikke få auto-kvaliteten til at skrue ned.
function setTime(key) {
  return environment.set(key).then(() => quality.reset(performance.now()));
}
setTime('sunset');

// MIDLERTIDIGT indtil pausemenuen (Opgave 10): tidspunkt på tasterne 1-4, våd asfalt på 5.
const TIME_KEYS = { Digit1: 'day', Digit2: 'sunset', Digit3: 'night', Digit4: 'studio' };
addEventListener('keydown', e => {
  if (TIME_KEYS[e.code]) setTime(TIME_KEYS[e.code]);
  if (e.code === 'Digit5') environment.setWet(!environment.wet);
});

// ---- Bil og kørsel ----
const { spawn } = DRIFT_PAD;
const P = CAR_CONCEPT.physics;
const MAX_STEER = P.steering.maxAngleDeg * Math.PI / 180;
const ASSIST_LEVEL = 'high';            // MIDLERTIDIGT – vælges i pausemenuen (Opgave 10)
const flat = () => 0;

const vehicle = createVehicle(P, spawn);
const stepper = createFixedStepper({ hz: 120, maxSteps: 8 });
const input = createInput(window, { steerRate: P.steering.keyboardRate, centerRate: P.steering.centerRate });
const rig = createCameraRig(gfx.camera);
const prev = copyPose(vehicle.state, createPose());
const curr = copyPose(vehicle.state, createPose());
const ctl = {
  throttle: 0, brake: 0, steerAngle: 0, handbrake: 0, clutch: 0, shiftUp: false, shiftDown: false,
  autoGear: true, yawAssistTorque: 0, rearGripFactor: 1,
};
let assistTimer = 0;
let carView = null;
let car = null;

loadCarModel(CAR_CONCEPT, gfx).then(model => {
  car = model;
  carView = createCarView(model, P);
  carView.sync(prev, curr, 1);
  gfx.scene.add(model.root);
  window.__game.car = model;
  quality.reset(performance.now());
});

function resetCar() {
  vehicle.reset(spawn);
  assistTimer = 0;
  copyPose(vehicle.state, prev);
  copyPose(vehicle.state, curr);
  rig.snap();
}

let last = performance.now();
gfx.renderer.setAnimationLoop(() => {
  const now = performance.now();
  const frameDt = (now - last) / 1000;
  last = now;
  const c = input.poll(Math.min(frameDt, 0.1));

  if (car) {
    if (c.reset) resetCar();
    if (c.cameraToggle) { rig.mode = rig.mode === 'chase' ? 'hood' : 'chase'; rig.snap(); }

    let first = true;
    const alpha = stepper.advance(frameDt, dt => {
      const s = vehicle.state;
      copyPose(s, prev);
      const assist = computeAssist(s, c.steer * speedSteerFactor(s.speed), c.throttle, c.handbrake,
        ASSIST_LEVEL, MAX_STEER, assistTimer, dt, P);
      assistTimer = assist.initiationTimer;
      ctl.throttle = c.throttle;
      ctl.brake = c.brake;
      ctl.handbrake = c.handbrake;
      ctl.clutch = c.clutch;
      ctl.steerAngle = assist.steerAngle;
      ctl.yawAssistTorque = assist.yawAssistTorque;
      ctl.rearGripFactor = assist.rearGripFactor;
      ctl.shiftUp = first && c.shiftUp;           // kant-udløst: kun i billedets første fysiktrin
      ctl.shiftDown = first && c.shiftDown;
      first = false;
      vehicle.step(dt, ctl, flat, DRIFT_PAD);
      copyPose(s, curr);
    });

    carView.sync(prev, curr, alpha, frameDt);
    const s = vehicle.state;
    const pose = { x: car.root.position.x, z: car.root.position.z, yaw: car.root.rotation.y };
    rig.update(frameDt, pose, { x: s.vx, z: s.vz }, s.speed);
    environment.followTarget(pose.x, pose.z);
  }

  gfx.render();
  const q = quality.tick(performance.now());
  if (q) {
    if (q.changed) gfx.applyQuality(q.level);
    const s = vehicle.state;
    // MIDLERTIDIG køre-info indtil HUD'en (Opgave 10).
    const gear = s.gear === -1 ? 'R' : s.gear === 0 ? 'N' : s.gear;
    fpsEl.textContent = `${Math.round(q.fps)} fps · ${QUALITY_LEVELS[q.level].name}${quality.isAuto ? ' (auto)' : ''}`
      + ` · ${Math.round(s.speed * 3.6)} km/t · gear ${gear} · ${Math.round(s.rpm)} rpm · ${Math.round(Math.abs(s.driftAngle))}°`;
  }
});

// Til test/udvikling
window.__game = { gfx, quality, environment, track, vehicle, input, rig };
