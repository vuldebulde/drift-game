// Kvalitetsniveauer og "Auto": ren logik uden three.js, så den kan testes.
// Tallene er målt i grafiktesten (spike-showroom) på Apple M5 i Retina-opløsning.

export const QUALITY_LEVELS = {
  high:   { name: 'Høj',    dpr: 2,   samples: 4, bloomScale: 0.5,  ao: true,  aoScale: 0.5 },
  normal: { name: 'Normal', dpr: 1.5, samples: 4, bloomScale: 0.5,  ao: true,  aoScale: 0.5 },
  fast:   { name: 'Hurtig', dpr: 1,   samples: 2, bloomScale: 0.25, ao: false, aoScale: 0.5 },
};

const ORDER = ['high', 'normal', 'fast'];

/**
 * Måler billeder pr. sekund i vinduer og skruer ét trin ned, når flere vinduer i træk er for langsomme.
 * Kald tick(performance.now()) én gang pr. billede. Kald reset() efter indlæsning eller skift af
 * tidspunkt, så et kort hak ikke tæller som lag.
 */
export function createAutoQuality({ thresholdFps = 50, windowMs = 2000, slowWindowsToDrop = 2 } = {}) {
  let level = 'high';
  let manual = null;
  let frames = 0;
  let t0 = 0;
  let slowWindows = 0;

  return {
    get level() { return level; },
    get isAuto() { return manual === null; },

    tick(nowMs) {
      frames++;
      const elapsed = nowMs - t0;
      if (elapsed < windowMs) return null;
      const fps = frames / (elapsed / 1000);
      frames = 0;
      t0 = nowMs;
      let changed = false;
      if (manual === null) {
        slowWindows = fps < thresholdFps ? slowWindows + 1 : 0;
        if (slowWindows >= slowWindowsToDrop && level !== 'fast') {
          level = ORDER[ORDER.indexOf(level) + 1];
          slowWindows = 0;
          changed = true;
        }
      }
      return { fps, level, changed };
    },

    reset(nowMs) {
      frames = 0;
      t0 = nowMs;
      slowWindows = 0;
    },

    /** null = Auto (starter på Høj igen), ellers et fast niveau. */
    setManual(levelKey) {
      manual = levelKey;
      level = levelKey ?? 'high';
      slowWindows = 0;
    },
  };
}
