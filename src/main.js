// Opstart og spil-løkke. Skærmene `menu`, `garage` og `freestyle` deler én scene og én render-løkke:
// menuen og garagen viser den valgte (eller viste) bil på udstillingsgulvet i studielyset, og Freestyle
// kører den på drift-pladsen: input → drift-hjælp → fysik (fast 120 Hz) → bil-visning → kamera → render.
import { createRenderer } from './render/renderer.js';
import { createAutoQuality, guessStartLevel, QUALITY_LEVELS } from './render/quality.js';
import { createEnvironment } from './render/environment.js';
import { createShowroom } from './render/showroom.js';
import { DRIFT_PAD } from './tracks/drift-pad.js';
import { buildTrack } from './tracks/build-track.js';
import { DRIVABLE, carById, carDetailFor, modelUrl, creditLines } from './cars/index.js';
import { loadCarModel } from './cars/load-car-model.js';
import { setPlateText } from './cars/plate-art.js';
import { disposeModel } from './cars/dispose-model.js';
import { createModelSlot } from './cars/model-slot.js';
import { createCarStage } from './cars/car-stage.js';
import { createCarView, createPose, copyPose } from './cars/car-view.js';
import { createVehicle } from './physics/vehicle.js';
import { createFixedStepper } from './physics/fixed-step.js';
import { computeAssist } from './physics/assist.js';
import { createInput, speedSteerFactor } from './input/input.js';
import { createCameraRig, nextCameraMode, CAMERA_NAMES } from './game/camera-rig.js';
import { createScorer, BANK_AFTER } from './game/scoring.js';
import { createDriveSession } from './game/drive-session.js';
import { loadSave, saveGame, STARTER_CAR } from './game/save.js';
import { createGarage } from './game/garage-state.js';
import { checkAdminCode, unlockAll } from './game/admin.js';
import { createScreens } from './game/screens.js';
import { createTurntable } from './game/turntable.js';
import { createHud } from './ui/hud.js';
import { createPauseMenu, createSettingsMenu } from './ui/pause-menu.js';
import { createMainMenu } from './ui/main-menu.js';
import { createGarageView, garageModel } from './ui/garage.js';
import { tuningModel } from './ui/tuning-panel.js';
import { tunedPhysics } from './cars/tuned-physics.js';
import { createAdminPanel } from './ui/admin-panel.js';
import { createGearButton } from './ui/gear-button.js';
import { createLoadingBar } from './ui/loading-bar.js';
import { createTireFx } from './fx/tire-fx.js';
import { skidIntensity } from './fx/skidmarks.js';
import { createAudio } from './audio/audio.js';
import { excludeFromAO } from './render/ao-exclude.js';

const app = document.getElementById('app');
const hudRoot = document.getElementById('hud');

const gfx = createRenderer(app);
// Standarder: 1 s vinduer, fanger også hak (se quality.js). Auto starter på et gæt ud fra computeren,
// så en Chromebook starter på Low i stedet for at hente 4k-himlen og hakke sig ned.
const quality = createAutoQuality({
  startLevel: guessStartLevel({ userAgent: navigator.userAgent, cores: navigator.hardwareConcurrency, memoryGb: navigator.deviceMemory }),
});

const track = buildTrack(DRIFT_PAD, gfx);
gfx.scene.add(track);
const environment = createEnvironment({ ...gfx, track, skyK: () => QUALITY_LEVELS[quality.level].skyK });
const showroom = createShowroom(gfx.scene);
const turntable = createTurntable();

const hudView = createHud(hudRoot);
const loading = createLoadingBar(hudRoot);

// Gemningen: penge, ejede biler, lak pr. bil og indstillinger (ødelagte data giver bare standarder).
const save = loadSave();
setPlateText(save.plate);               // spillerens nummerplade på alle bilerne
const persist = () => saveGame(save);
const garage = createGarage(save, { drivable: new Set(Object.keys(DRIVABLE)) });
const selectedDef = () => carById(save.selectedCar) ?? carById(STARTER_CAR);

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

// ---- Himlen: kun i Freestyle. Menuerne bruger studielyset, som ikke skal hentes. ----

const isDriving = () => screens.current === 'freestyle';

/** Viser tidspunktet `key` med indlæsningsbjælken. Hakket må ikke få Auto til at skrue ned. */
function setTime(key) {
  const job = loading.track('Loading the sky');
  return environment.set(key, { onProgress: (l, t) => job.progress(l, t) })
    .then(() => quality.reset(performance.now()))
    .catch(err => {
      console.error('Himlen kunne ikke hentes:', err);
      hudView.showNotice('The sky could not be loaded. Check your connection and try again.');
    })
    .finally(() => job.done());
}

/** Henter Freestyle-himlen bag menuen, så Freestyle starter med det samme. Fejl prøves igen ved start. */
function preloadSky() {
  const job = loading.track('Loading the sky');
  environment.preload(save.settings.time, (l, t) => job.progress(l, t))
    .catch(err => console.warn('Himlen kunne ikke forhåndshentes (prøves igen i Freestyle):', err))
    .finally(() => job.done());
}

// ---- Bilen, der vises (den eneste bilmodel i hukommelsen) ----

const otherDetail = d => (d === 'high' ? 'light' : 'high');
const detailName = d => (d === 'high' ? 'High' : 'Light');

const slot = createModelSlot({
  load(key, onProgress) {
    const [id, detail] = key.split('|');
    const def = carById(id);
    return loadCarModel(def, gfx, modelUrl(def, detail), onProgress);
  },
  dispose(model) {
    model.root.removeFromParent();
    disposeModel(model.root);
    if (placed?.model === model) placed = null;
  },
});
let placed = null;                      // { model, def, view }: bilen i scenen
const REST = createPose();              // bilen i hvile (udstillingsgulvet)

/** Sætter en hentet model i scenen: lak, bil-visning og placering (udstillingsgulvet eller fysikken). */
function place(model, def) {
  if (model.root.parent !== gfx.scene) gfx.scene.add(model.root);
  const paint = save.cars[def.id]?.paint;
  if (paint && model.paintVariants.includes(paint)) model.setPaint(paint);
  if (placed?.model !== model) placed = { model, def, view: createCarView(model, def.physics) };
  if (isDriving()) placed.view.sync(prev, curr, 1);
  else placed.view.sync(REST, REST, 1);
  quality.reset(performance.now());     // indlæsningen gav et hak – Auto må ikke skrue ned af den grund
}

// Hvilken bil og udgave der hentes, når man klikker, går videre eller skifter Car detail (car-stage.js).
const stage = createCarStage({
  slot,
  carById,
  detailFor: () => carDetailFor(save.settings.carDetail, quality.level),
  track: label => loading.track(label),
  place,
});
const shown = () => stage.shown();
const showCar = (id, opts) => stage.show(id, opts);

/** Den valgte bil. Fejler den ønskede udgave, prøves den anden én gang, før fejlen vises. */
function showSelected() {
  const def = selectedDef();
  const want = carDetailFor(save.settings.carDetail, quality.level);
  return showCar(def.id).catch(err => {
    console.warn(`${def.name} kunne ikke hentes; prøver den anden udgave:`, err);
    return showCar(def.id, { detail: otherDetail(want) });
  });
}

/** Bilen kunne ikke hentes. Er den stadig den ønskede, tømmes gulvet: ellers stod en anden bil under dens navn. */
function carFailed(def, err) {
  console.error(`${def.name} kunne ikke hentes:`, err);
  hudView.showNotice(`${def.name} could not be loaded. Check your connection and try again.`);
  if (stage.wanted === def.id && shown()?.id !== def.id) slot.clear();
}

// ---- Kørsel ----

const { spawn } = DRIFT_PAD;
const flat = () => 0;
let def = selectedDef();                 // bilen, der køres (sættes, når Freestyle starter)
let P = def.physics;
let maxSteer = P.steering.maxAngleDeg * Math.PI / 180;
let vehicle = createVehicle(P, spawn);
const stepper = createFixedStepper({ hz: 120, maxSteps: 8 });
const input = createInput(window, { steerRate: P.steering.keyboardRate, centerRate: P.steering.centerRate });
input.setActive(false);                  // spillet starter i menuen: tasterne tilhører menuerne
let inputPending = false;                // slås til i første kørselsbillede (se freestyle.enter)
const rig = createCameraRig(gfx.camera);
rig.mode = save.settings.camera;         // det kamera, spilleren valgte sidst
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
let assistTraction = 1;                  // og antispinnens gasniveau
let assistSlideTime = 0;                 // og hvor længe et glid er holdt på fuld gas (High)
const scorer = createScorer();           // POINTS_PER_DOLLAR point = $1 (rating.js)
const session = createDriveSession(save, scorer);   // pengene ind i Freestyle og ud igen
let fps = 60;

function resetCar() {
  vehicle.reset(spawn);
  assistTimer = 0;
  assistPowerCut = false;
  assistTraction = 1;
  assistSlideTime = 0;
  copyPose(vehicle.state, prev);
  copyPose(vehicle.state, curr);
  rig.snap();
}

/** Combo'en bankes (når man forlader banen) og pengene gemmes – kun hvis kørslen faktisk startede. */
function bankAndSave() {
  if (session.end()) persist();
}

// ---- Lyd ----
// Browseren tillader den først efter et tastetryk/klik. Den er slukket i menuerne, når lyd er slået fra,
// pausemenuen er åben eller fanen er skjult. Bilens optagne motor hentes, når Freestyle starter.
const audio = createAudio({ engineSound: null });
input.onFirstInteraction(() => audio.start());
let audioMuted = null;
function syncSound() {
  const mute = !save.settings.sound || !isDriving() || pauseMenu.isOpen || document.hidden;
  if (mute !== audioMuted) { audioMuted = mute; audio.setMuted(mute); }
}
document.addEventListener('visibilitychange', () => syncSound());

// ---- Menuerne ----

const CREDITS = creditLines();

/** En indstilling er ændret (pausemenuen eller Settings): gør den til virkelighed og gem den. */
function applySetting(change) {
  const { paint, ...settings } = change;
  const before = { ...save.settings };
  Object.assign(save.settings, settings);
  for (const [key, value] of Object.entries(settings)) {   // de to paneler viser de samme indstillinger
    pauseMenu.setValue(key, value);
    settingsMenu.setValue(key, value);
  }
  if ('gearbox' in settings) ctl.autoGear = settings.gearbox !== 'manual';
  if ('quality' in settings) {
    applyQualitySetting();
    if (isDriving()) setTime(save.settings.time);   // himlen i den nye størrelse (gratis, hvis den er den samme)
    else preloadSky();
  }
  if ('time' in settings) {                         // i menuerne huskes tidspunktet blot (studielyset bliver)
    if (isDriving()) setTime(settings.time);
    else preloadSky();
  }
  if ('wet' in settings && isDriving()) environment.setWet(settings.wet);
  if (paint !== undefined && isDriving()) {
    garage.setPaint(def.id, paint);                 // lak huskes pr. bil
    placed?.model.setPaint(paint);
  }
  if ('carDetail' in settings) changeDetail(before.carDetail);
  if ('sound' in settings) syncSound();
  persist();                                        // 'assist' læses hvert fysiktrin
}

/**
 * Car detail er skiftet: bilen, man sidst bad om (også én, der stadig hentes), hentes i den nye udgave.
 * Fejler det, beholdes den viste bil, og valget sættes tilbage.
 */
function changeDetail(previous) {
  const def = carById(stage.wanted);
  if (!def) return;                     // tomt gulv (en bil uden model): intet at hente igen
  const detail = carDetailFor(save.settings.carDetail, quality.level);
  stage.reload(detail).catch(err => {
    console.error(`Bilens ${detail}-udgave kunne ikke hentes:`, err);
    const cur = shown();
    if (cur?.id === def.id) {
      hudView.showNotice(`The ${detailName(detail)} car could not be loaded. You still have the ${detailName(cur.detail)} one.`);
    } else carFailed(def, err);         // bilen var ikke kommet frem endnu: som et mislykket klik
    save.settings.carDetail = previous;
    pauseMenu.setValue('carDetail', previous);
    settingsMenu.setValue('carDetail', previous);
    persist();
  });
}

const pauseMenu = createPauseMenu(hudRoot, { ...save.settings, paint: null }, applySetting, {
  credits: CREDITS,
  onClose: () => quality.reset(performance.now()),
  onGarage: () => go('garage'),
  onMainMenu: () => go('menu'),
});

const mainMenu = createMainMenu(hudRoot, {
  onFreestyle: () => startFreestyle(),
  onGarage: () => go('garage'),
  onSettings: () => openSettings(),
  onAdmin: () => openAdmin(),
});
const showMainMenu = () => mainMenu.show({ money: save.money, carName: selectedDef().name, admin: save.admin });

// Garagen: viewed er bilen, der står på gulvet (og kan være en, man ikke ejer).
let viewed = save.selectedCar;
const hex = c => `#${c.toString(16).padStart(6, '0')}`;
const paintsOf = id => (carById(id)?.model.paint?.colors ?? []).map(c => ({ name: c.name, color: hex(c.color) }));
const garageNow = () => garageModel(garage, viewed, paintsOf(viewed), save.plate);
const refreshGarage = () => garageView.update(garageNow());

// Tune-skærmen (del 3): hvert køb gemmes med det samme og viser den nye Rating og de nye penge.
let tuneId = null;
function afterTune(ok) {
  if (!ok) return;
  persist();
  garageView.updateTuning(tuningModel(garage, tuneId));
  refreshGarage();
}

const garageView = createGarageView(hudRoot, {
  onBack: () => go('menu'),
  onView(id) {
    driveRequest++;                     // et nyt klik afløser et Drive, der venter på sin bil
    viewed = id;
    refreshGarage();
    showCar(id).catch(err => carFailed(carById(id), err));
  },
  onBuy(id) {
    if (garage.buy(id)) { persist(); refreshGarage(); }
  },
  onSell(id) {
    if (garage.sell(id)) { persist(); refreshGarage(); }
  },
  onDrive(id) {
    if (garage.select(id)) { persist(); startFreestyle(); }
  },
  onPaint(id, paint) {
    garage.setPaint(id, paint);
    persist();
    if (shown()?.id === id) placed?.model.setPaint(paint);
    refreshGarage();
  },
  onPlate(text) {
    save.plate = text;                  // én plade for alle bilerne
    persist();
    setPlateText(text);
    refreshGarage();
  },
  onTune(id) {
    tuneId = id;
    garageView.showTuning(tuningModel(garage, id));
  },
  tuning: {
    onBuyStage: category => afterTune(garage.buyStage(tuneId, category)),
    onBuySteerKit: () => afterTune(garage.buySteerKit(tuneId)),
    onSteer: deg => afterTune(garage.setSteerDeg(tuneId, deg)),
    onConvert: drive => afterTune(garage.convertDrive(tuneId, drive)),
    onClose() {
      garageView.hideTuning();
      refreshGarage();
    },
  },
});

// Settings og admin ligger over menuen/garagen; den underliggende skærm skjules imens, så dens taster
// (pile, Enter, Esc) ikke virker bag panelet. De laves efter menuen og garagen, så deres Esc kommer sidst.
function reshowScreen() {
  if (screens.current === 'menu') showMainMenu();
  else if (screens.current === 'garage') garageView.show(garageNow());
}
const settingsMenu = createSettingsMenu(hudRoot, { ...save.settings }, applySetting, {
  credits: CREDITS,
  onClose: reshowScreen,
  onAdminCode: text => checkAdminCode(text).then(ok => {
    if (ok) { save.admin = true; persist(); }
    return ok;
  }),
});
function openSettings() {
  mainMenu.hide();
  garageView.hide();
  settingsMenu.open();
}

const adminPanel = createAdminPanel(hudRoot, {
  onSetMoney(n) {
    save.money = n;
    persist();
    adminPanel.show({ money: n });
  },
  onUnlockAll() {
    unlockAll(save);
    persist();
  },
  onLeave() {
    save.admin = false;
    persist();
    adminPanel.close();
  },
  onClose: reshowScreen,
});
function openAdmin() {
  mainMenu.hide();
  adminPanel.show({ money: save.money });
}

// ⚙: Settings i menuerne, pausemenuen under kørsel (ligesom Esc).
createGearButton(hudRoot, () => {
  if (isDriving()) {
    pauseMenu.toggle();
    input.releaseAll();
  } else if (settingsMenu.isOpen) settingsMenu.close();
  else if (adminPanel.isOpen) adminPanel.close();
  else openSettings();
});

// ---- Skærmene ----

/** Menuen og garagen: studielys, udstillingsgulvet og bilen på drejeskiven. Banen og sporene er skjult. */
function showroomMode() {
  input.setActive(false);
  inputPending = false;
  hudView.setVisible(false);
  track.visible = false;
  for (const m of tireFx.meshes) m.visible = false;
  showroom.setVisible(true);
  environment.set('studio');
  environment.followTarget(0, 0);
  if (placed) placed.view.sync(REST, REST, 1);
  canvas.style.cursor = 'grab';         // bilen kan drejes med musen
  syncSound();
}

const screens = createScreens({
  menu: {
    enter() {
      showroomMode();
      showMainMenu();
      // Himlen hentes først, når bilen står der: så kommer menuen hurtigt, også på skolens wifi.
      showSelected().then(model => { if (model) preloadSky(); }, err => carFailed(selectedDef(), err));
    },
    leave() {
      settingsMenu.close();             // først: når Settings lukker, vises den underliggende skærm igen
      adminPanel.hide();
      mainMenu.hide();
    },
  },
  garage: {
    enter() {
      showroomMode();
      viewed = save.selectedCar;
      garageView.show(garageNow());
      showCar(viewed).catch(err => carFailed(carById(viewed), err));
    },
    leave() {
      settingsMenu.close();
      garageView.hide();
    },
  },
  freestyle: {
    enter() {
      const car = shown();
      def = selectedDef();
      if (!car || car.id !== def.id) { screens.go('menu'); return; }   // startFreestyle sørger for bilen
      P = tunedPhysics(def.physics, garage.entry(def.id), garage.tuneOf(def.id));   // bilen med sin tuning
      maxSteer = P.steering.maxAngleDeg * Math.PI / 180;
      vehicle = createVehicle(P, spawn);
      resetCar();
      input.setSteerRates(P.steering.keyboardRate, P.steering.centerRate);
      tireFx.setCar(P);
      rig.setCar(P.collision);
      audio.setEngineSound(def.engineSound ?? null);
      ctl.autoGear = save.settings.gearbox !== 'manual';
      session.begin();
      pauseMenu.setPaints(car.model.paintVariants, save.cars[def.id]?.paint ?? null);

      showroom.setVisible(false);
      track.visible = true;
      for (const m of tireFx.meshes) m.visible = true;
      hudView.setVisible(true);
      canvas.style.cursor = '';
      placed.view.sync(prev, curr, 1);
      setTime(save.settings.time);
      environment.setWet(save.settings.wet);
      // Tasterne slås først til i næste billede: tastetrykket, der startede Freestyle (Enter), er så færdigt.
      inputPending = true;
      quality.reset(performance.now());
      syncSound();
    },
    leave() {
      pauseMenu.close();
      bankAndSave();                    // en combo i gang bankes, før man forlader banen
    },
  },
});

let driveRequest = 0;                   // kun det nyeste Drive/Freestyle-tryk starter kørslen
function go(name) {
  driveRequest++;
  screens.go(name);
}

/** Freestyle med den valgte bil. Hentes den stadig, startes kørslen, når den er klar (med bjælken). */
function startFreestyle() {
  const mine = ++driveRequest;
  const target = selectedDef();
  showSelected().then(model => {
    if (!model || mine !== driveRequest || shown()?.id !== target.id) return;
    screens.go('freestyle');
  }, err => carFailed(target, err));
}

// Træk med musen eller touchpad'en: i menuerne drejer det bilen på drejeskiven, under kørsel kigger
// kameraet rundt (og glider tilbage, når man slipper).
const canvas = gfx.renderer.domElement;
let dragX = null;
let lookFrom = null;
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture?.(e.pointerId);
  if (isDriving()) { lookFrom = { x: e.clientX, y: e.clientY }; return; }
  dragX = e.clientX;
});
canvas.addEventListener('pointermove', e => {
  if (lookFrom) {
    rig.look(e.clientX - lookFrom.x, e.clientY - lookFrom.y);
    lookFrom.x = e.clientX;
    lookFrom.y = e.clientY;
    return;
  }
  if (dragX === null) return;
  turntable.drag(e.clientX - dragX);
  dragX = e.clientX;
});
const endDrag = () => {
  if (lookFrom) { lookFrom = null; rig.releaseLook(); }
  if (dragX === null) return;
  dragX = null;
  turntable.release();
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

// ---- Render-løkken ----

const view = {};                        // genbruges hvert billede (felterne: se hud.js)

function drive(frameDt) {
  if (inputPending) { input.setActive(true); inputPending = false; }
  const c = input.poll(Math.min(frameDt, 0.1));

  if (c.pause) {
    pauseMenu.toggle();
    input.releaseAll();                 // ingen taster "hænger", når spillet fortsætter
  }
  const paused = pauseMenu.isOpen;
  if (!placed || paused) return paused;

  if (c.reset) resetCar();
  if (c.cameraToggle) {
    rig.mode = save.settings.camera = nextCameraMode(rig.mode);
    persist();
    rig.snap();
    hudView.showNotice(`Camera: ${CAMERA_NAMES[rig.mode]}`, 1500);
  }

  let first = true;
  const alpha = stepper.advance(frameDt, dt => {
    const s = vehicle.state;
    copyPose(s, prev);
    const assist = computeAssist(s, c.steer * speedSteerFactor(s.speed), c.throttle, c.handbrake,
      save.settings.assist, maxSteer, assistTimer, dt, P, assistPowerCut, assistTraction, assistSlideTime);
    assistTimer = assist.initiationTimer;
    assistPowerCut = assist.powerCut;
    assistTraction = assist.traction;
    assistSlideTime = assist.slideTime;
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

  placed.view.sync(prev, curr, alpha, frameDt);
  const s = vehicle.state;
  const root = placed.model.root;
  const pose = { x: root.position.x, z: root.position.z, yaw: root.rotation.y };
  rig.update(frameDt, pose, { x: s.vx, z: s.vz }, s.speed);
  tireFx.update(Math.min(frameDt, 0.1), pose, s);   // efter kameraet: røgen vendes og sorteres mod det
  let tireSlip = 0;
  for (let i = 0; i < 4; i++) tireSlip = Math.max(tireSlip, skidIntensity(s.wheels[i]));
  audio.update({ rpm: s.rpm, throttle: ctl.throttle, tireSlip, speed: s.speed });
  environment.followTarget(pose.x, pose.z);
  return false;
}

function updateHud() {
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
}

let last = performance.now();
gfx.renderer.setAnimationLoop(() => {
  const now = performance.now();
  const frameDt = (now - last) / 1000;
  last = now;

  const driving = isDriving();
  let paused = false;
  if (driving) paused = drive(frameDt);
  else {
    turntable.update(frameDt);
    if (placed) placed.model.root.rotation.y = turntable.yaw;
    showroom.frame(gfx.camera, screens.current === 'garage' ? 'garage' : 'menu');
  }
  syncSound();

  gfx.render();
  // Auto-grafikken måler kun under kørsel: menuerne giver hak (nye shadere, bil- og himmelhentning).
  if (driving && !paused) {
    const q = quality.tick(performance.now());
    if (q) {
      if (q.changed) applyLevel(q.level);
      fps = q.fps;
    }
  }
  if (driving) updateHud();
});

// Til test/udvikling
window.__game = {
  gfx, quality, environment, track, input, rig, scorer, save, hud: hudView, tireFx, audio, screens, slot, stage, showroom,
  turntable, garage,
  get vehicle() { return vehicle; },
  get car() { return placed?.model ?? null; },
  get menu() { return pauseMenu; },
};

screens.go('menu');
