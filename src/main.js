// Opstart og spil-løkke.
import { createRenderer } from './render/renderer.js';
import { createAutoQuality, QUALITY_LEVELS } from './render/quality.js';

const app = document.getElementById('app');
const hud = document.getElementById('hud');

const gfx = createRenderer(app);
const quality = createAutoQuality({ thresholdFps: 50, windowMs: 2000, slowWindowsToDrop: 2 });

const fpsEl = document.createElement('div');
fpsEl.className = 'fps';
fpsEl.textContent = '– fps';
hud.append(fpsEl);

gfx.applyQuality(quality.level);
quality.reset(performance.now());

gfx.renderer.setAnimationLoop(() => {
  gfx.render();
  const q = quality.tick(performance.now());
  if (q) {
    if (q.changed) gfx.applyQuality(q.level);
    fpsEl.textContent = `${Math.round(q.fps)} fps · ${QUALITY_LEVELS[q.level].name}${quality.isAuto ? ' (auto)' : ''}`;
  }
});

// Til test/udvikling
window.__game = { gfx, quality };
