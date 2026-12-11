// Opstart og spil-løkke.
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createRenderer } from './render/renderer.js';
import { createAutoQuality, QUALITY_LEVELS } from './render/quality.js';
import { createEnvironment } from './render/environment.js';
import { DRIFT_PAD } from './tracks/drift-pad.js';
import { buildTrack } from './tracks/build-track.js';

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

// MIDLERTIDIGT indtil Opgave 6 (bil-kamera): frit kamera og tidspunkt på tasterne 1-4, våd asfalt på 5.
const controls = new OrbitControls(gfx.camera, gfx.renderer.domElement);
gfx.camera.position.set(-24, 6, -44);
controls.target.set(0, 1, -12);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.48;
controls.update();
const TIME_KEYS = { Digit1: 'day', Digit2: 'sunset', Digit3: 'night', Digit4: 'studio' };
addEventListener('keydown', e => {
  if (TIME_KEYS[e.code]) setTime(TIME_KEYS[e.code]);
  if (e.code === 'Digit5') environment.setWet(!environment.wet);
});

gfx.renderer.setAnimationLoop(() => {
  controls.update();
  environment.followTarget(controls.target.x, controls.target.z);
  gfx.render();
  const q = quality.tick(performance.now());
  if (q) {
    if (q.changed) gfx.applyQuality(q.level);
    fpsEl.textContent = `${Math.round(q.fps)} fps · ${QUALITY_LEVELS[q.level].name}${quality.isAuto ? ' (auto)' : ''}`;
  }
});

// Til test/udvikling
window.__game = { gfx, quality, environment, track };
