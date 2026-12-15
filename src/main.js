// Opstart og spil-løkke: input → drift-hjælp → fysik (fast 120 Hz) → bil-visning → kamera → render.
import { createRenderer } from './render/renderer.js';
import { createAutoQuality, guessStartLevel, QUALITY_LEVELS } from './render/quality.js';
import { createEnvironment } from './render/environment.js';
import { DRIFT_PAD } from './tracks/drift-pad.js';
import { buildTrack } from './tracks/build-track.js';
import { carById, carDetailFor, modelUrl } from './cars/index.js';
import { loadCarModel } from './cars/load-car-model.js';
import { disposeModel } from './cars/dispose-model.js';
import { createCarView, createPose, copyPose } from './cars/car-view.js';
import { createVehicle } from './physics/vehicle.js';
import { createFixedStepper } from './physics/fixed-step.js';
import { computeAssist } from './physics/assist.js';
import { createInput, speedSteerFactor } from './input/input.js';
import { createCameraRig } from './game/camera-rig.js';
import { createScorer, BANK_AFTER } from './game/scoring.js';
import { loadSave, saveGame } from './game/save.js';
import { createHud } from './ui/hud.js';
import { createPauseMenu } from './ui/pause-menu.js';
import { createTireFx } from './fx/tire-fx.js';
import { skidIntensity } from './fx/skidmarks.js';
import { createAudio } from './audio/audio.js';
import { excludeFromAO } from './render/ao-exclude.js';

const app = document.getElementById('app');
const hud = document.getElementById('hud');

const gfx = createRenderer(app);
// Standarder: 1 s vinduer, fanger også hak (se quality.js). Auto starter på et gæt ud fra computeren,
// så en Chromebook starter på Low i stedet for at hente 4k-himlen og hakke sig ned.
const quality = createAutoQuality({
  startLevel: guessStartLevel({ userAgent: navigator.userAgent, cores: navigator.hardwareConcurrency, memoryGb: navigator.deviceMemory }),
});

const track = buildTrack(DRIFT_PAD, gfx);
gfx.scene.add(track);
const environment = createEnvironment({ ...gfx, track, skyK: () => QUALITY_LEVELS[quality.level].skyK });

const hudView = createHud(hud);

// Gemte penge og indstillinger (ødelagte data giver bare standarder).
const save = loadSave();
const persist = () => saveGame(save);

/**
 * Et kvalitetsniveau gælder billedet, solens skyggekort og gløden. Auto bruger også denne, så den
 * rører ikke himlen: en ny himmel midt i en kørsel ville give et hak.
 */
function applyLevel(level) {
  const q = gfx.applyQuality(level);
  environment.setShadowMapSize(q.shadowMapSize);
  environment.setBloomAllowed(q.bloom);
}

/** Kvalitet fra indstillingerne: 'auto' lader Auto styre, ellers et fast niveau. */
function applyQualitySetting() {
  quality.setManual(save.settings.quality === 'auto' ? null : save.settings.quality);
  applyLevel(quality.level);
  quality.reset(performance.now());
}
applyQualitySetting();

// Indlæsning giver et hak – det må ikke få auto-kvaliteten til at skrue ned.
function setTime(key) {
  return environment.set(key).then(() => quality.reset(performance.now()));
}
setTime(save.settings.time);
environment.setWet(save.settings.wet);

// ---- Bil og kørsel ----
const { spawn } = DRIFT_PAD;
// Bilen, man kører: den valgte i gemningen. `?car=<id>` vælger en anden (kun til udvikling, indtil garagen kommer).
const CAR = carById(new URLSearchParams(location.search).get('car')) ?? carById(save.selectedCar) ?? carById('ae86-trueno');
const P = CAR.physics;
const MAX_STEER = P.steering.maxAngleDeg * Math.PI / 180;
const flat = () => 0;

const vehicle = createVehicle(P, spawn);
const stepper = createFixedStepper({ hz: 120, maxSteps: 8 });
const input = createInput(window, { steerRate: P.steering.keyboardRate, centerRate: P.steering.centerRate });
const rig = createCameraRig(gfx.camera);
const tireFx = createTireFx(gfx.scene, P, { camera: gfx.camera, ambient: environment.ambient, overlay: gfx.overlay });
excludeFromAO(gfx.gtao, tireFx.meshes);   // sporene må ikke kaste AO-skygger (røgen er i overlay-laget, AO ser den ikke)
const prev = copyPose(vehicle.state, createPose());
const curr = copyPose(vehicle.state, createPose());
const ctl = {
  throttle: 0, brake: 0, steerAngle: 0, handbrake: 0, clutch: 0, shiftUp: false, shiftDown: false,
  autoGear: save.settings.gearbox !== 'manual', yawAssistTorque: 0, rearGripFactor: 1,
};
let assistTimer = 0;
let assistPowerCut = false;              // High-hjælpens gas-afbrydelse husker sin tilstand
const scorer = createScorer();            // POINTS_PER_DOLLAR point = $1 (rating.js)
scorer.state.money = save.money;
scorer.state.totalPoints = save.totalPoints;
let carView = null;
let car = null;
let carDetail = null;                   // udgaven, der vises nu: 'high' eller 'light'
let carLoad = 0;                        // tæller: kun den nyeste indlæsning må komme i scenen
let menu = null;                        // pausemenuen laves, når bilen (og dens lakvarianter) er indlæst
let fps = 60;

// Lyd: browseren tillader den først efter et tastetryk/klik. Den er slukket, når lyd er slået fra,
// menuen er åben eller fanen er skjult (så står spil-løkken stille, men lyden ville ellers brumme videre).
// Bilens optagne motor hentes straks; uden optagelse (eller hvis den ikke kan hentes) bruges syntesen.
const audio = createAudio({ engineSound: CAR.engineSound ?? null });
input.onFirstInteraction(() => audio.start());
let audioMuted = null;
function syncSound() {
  const mute = !save.settings.sound || (menu?.isOpen ?? false) || document.hidden;
  if (mute !== audioMuted) { audioMuted = mute; audio.setMuted(mute); }
}
document.addEventListener('visibilitychange', syncSound);
syncSound();

/** Pausemenuen ændrer en indstilling: gør den til virkelighed med det samme og gem den. */
function applySetting(change) {
  Object.assign(save.settings, change);
  if ('gearbox' in change) ctl.autoGear = change.gearbox !== 'manual';
  if ('quality' in change) {
    applyQualitySetting();
    setTime(save.settings.time);        // spillerens eget valg henter himlen i den nye størrelse (gratis, hvis den er den samme)
  }
  if ('time' in change) setTime(change.time);
  if ('wet' in change) environment.setWet(change.wet);
  if ('paint' in change) {
    save.cars[CAR.id] = { ...save.cars[CAR.id], paint: change.paint };   // lak huskes pr. bil
    delete save.settings.paint;
    car?.setPaint(change.paint);
  }
  if ('carDetail' in change && car) {
    const detail = carDetailFor(save.settings.carDetail, quality.level);
    if (detail === carDetail) carLoad++;  // den viste udgave passer; en igangværende indlæsning må ikke vises
    else loadCar(detail).catch(err => carNotLoaded(err, detail));
  }
  if ('sound' in change) syncSound();
  persist();                            // 'assist' læses hvert fysiktrin
}

/**
 * Sætter en indlæst model ind i stedet for den gamle i samme billede: samme sted, samme lak.
 * Den gamle tages ud og frigives, så der aldrig ligger to biler i scenen.
 */
function showModel(model, detail) {
  const paint = save.cars[CAR.id]?.paint;
  if (paint && model.paintVariants.includes(paint)) model.setPaint(paint);
  const view = createCarView(model, P);
  view.sync(prev, curr, 1);
  const old = car;
  car = model;
  carView = view;
  carDetail = detail;
  gfx.scene.add(model.root);
  if (old) disposeModel(old.root);
  window.__game.car = model;
}

/** Henter bilen i udgaven `detail`. Er et nyere valg kommet imens, kasseres den (resultat null). */
function loadCar(detail) {
  const n = ++carLoad;
  return loadCarModel(CAR, gfx, modelUrl(CAR, detail)).then(model => {
    if (n !== carLoad) { disposeModel(model.root); return null; }
    showModel(model, detail);
    quality.reset(performance.now());     // indlæsningen gav et hak – Auto må ikke skrue ned af den grund
    return model;
  }, err => {
    if (n !== carLoad) return null;       // et nyere valg overtog: fejlen betyder intet
    throw err;
  });
}

function carNotLoaded(err, detail) {
  console.error(`Bilens ${detail}-udgave kunne ikke indlæses:`, err);
  const name = d => (d === 'high' ? 'High' : 'Light');
  hudView.showError(`The ${name(detail)} car could not be loaded. You are still driving the ${name(carDetail)} one.`);
}

loadCar(carDetailFor(save.settings.carDetail, quality.level)).then(model => {
  if (!model) return;
  menu = createPauseMenu(hud, { ...save.settings, paint: save.cars[CAR.id]?.paint ?? null }, applySetting, {
    paints: car.paintVariants,
    onClose: () => quality.reset(performance.now()),
    credits: [
      `Car: ${CAR.credit}`,
      ...(CAR.engineSound ? [`Engine sound: ${CAR.engineSound.credit}`] : []),
      'Skies and asphalt: Poly Haven (CC0)',
      'Font: Archivo by Omnibus-Type (SIL Open Font License 1.1)',
    ],
  });
  window.__game.menu = menu;
}).catch(err => {
  // Uden bil er der intet at køre – sig det i stedet for at vise en tom bane uden forklaring.
  console.error('Bilen kunne ikke indlæses:', err);
  hudView.showError('The car could not be loaded. Reload the page to try again.');
});

function resetCar() {
  vehicle.reset(spawn);
  assistTimer = 0;
  assistPowerCut = false;
  copyPose(vehicle.state, prev);
  copyPose(vehicle.state, curr);
  rig.snap();
}

const view = {};                        // genbruges hvert billede (felterne: se hud.js)
let last = performance.now();
gfx.renderer.setAnimationLoop(() => {
  const now = performance.now();
  const frameDt = (now - last) / 1000;
  last = now;
  const c = input.poll(Math.min(frameDt, 0.1));

  if (c.pause && menu) {
    menu.toggle();
    input.releaseAll();                   // ingen taster "hænger", når spillet fortsætter
  }
  const paused = menu?.isOpen ?? false;
  syncSound();

  if (car && !paused) {
    if (c.reset) resetCar();
    if (c.cameraToggle) { rig.mode = rig.mode === 'chase' ? 'hood' : 'chase'; rig.snap(); }

    let first = true;
    const alpha = stepper.advance(frameDt, dt => {
      const s = vehicle.state;
      copyPose(s, prev);
      const assist = computeAssist(s, c.steer * speedSteerFactor(s.speed), c.throttle, c.handbrake,
        save.settings.assist, MAX_STEER, assistTimer, dt, P, assistPowerCut);
      assistTimer = assist.initiationTimer;
      assistPowerCut = assist.powerCut;
      ctl.throttle = c.throttle * assist.throttleFactor;
      ctl.brake = c.brake;
      ctl.handbrake = c.handbrake;
      ctl.clutch = c.clutch;
      ctl.steerAngle = assist.steerAngle;
      ctl.yawAssistTorque = assist.yawAssistTorque;
      ctl.rearGripFactor = assist.rearGripFactor;
      ctl.shiftUp = first && c.shiftUp;           // kant-udløst: kun i billedets første fysiktrin
      ctl.shiftDown = first && c.shiftDown;
      first = false;
      const hit = vehicle.step(dt, ctl, flat, DRIFT_PAD);
      copyPose(s, curr);
      const events = scorer.update(dt, {
        speedKmh: s.speed * 3.6, driftAngleDeg: s.driftAngle, impactSpeed: hit.impactSpeed, impactRear: hit.impactRear,
      });
      for (const ev of events) {
        hudView.push(ev);
        if (ev.type === 'bank') {
          save.money = scorer.state.money;
          save.totalPoints = scorer.state.totalPoints;
          persist();
        }
      }
    });

    carView.sync(prev, curr, alpha, frameDt);
    const s = vehicle.state;
    const pose = { x: car.root.position.x, z: car.root.position.z, yaw: car.root.rotation.y };
    rig.update(frameDt, pose, { x: s.vx, z: s.vz }, s.speed);
    tireFx.update(Math.min(frameDt, 0.1), pose, s);   // efter kameraet: røgen vendes og sorteres mod det
    let tireSlip = 0;
    for (let i = 0; i < 4; i++) tireSlip = Math.max(tireSlip, skidIntensity(s.wheels[i]));
    audio.update({ rpm: s.rpm, throttle: ctl.throttle, tireSlip, speed: s.speed });
    environment.followTarget(pose.x, pose.z);
  }

  gfx.render();
  // Menuen giver hak (nye shadere ved lakskift, ny himmel) – de må ikke få Auto til at skrue ned.
  const q = paused ? null : quality.tick(performance.now());
  if (q) {
    if (q.changed) applyLevel(q.level);
    fps = q.fps;
  }
  const s = vehicle.state, sc = scorer.state;
  view.comboPoints = sc.comboPoints;
  view.multiplier = sc.multiplier;
  view.multiplierProgress = sc.multiplierProgress;
  view.comboFrac = sc.comboPoints > 0 ? 1 - sc.idleTime / BANK_AFTER : 1;
  view.totalPoints = sc.totalPoints;
  view.money = sc.money;
  view.speedKmh = s.speed * 3.6;
  view.gear = s.gear;
  view.rpmFrac = s.rpm / P.engine.redlineRpm;
  view.fps = fps;
  view.qualityName = QUALITY_LEVELS[quality.level].name + (quality.isAuto ? ' (auto)' : '');
  hudView.update(view);
});

// Til test/udvikling
window.__game = { gfx, quality, environment, track, vehicle, input, rig, scorer, save, hud: hudView, tireFx, audio };
