// Kvalitetsniveauer og "Auto": ren logik uden three.js, så den kan testes.
// Tallene er målt i grafiktesten (spike-showroom) på Apple M5 i Retina-opløsning.

export const QUALITY_LEVELS = {
  high:   { name: 'High',   dpr: 2,   samples: 4, bloomScale: 0.5,  ao: true,  aoScale: 0.5 },
  normal: { name: 'Normal', dpr: 1.5, samples: 2, bloomScale: 0.5,  ao: true,  aoScale: 0.5 },
  fast:   { name: 'Fast',   dpr: 1,   samples: 2, bloomScale: 0.25, ao: false, aoScale: 0.5 },
};

const ORDER = ['high', 'normal', 'fast'];

/**
 * Hvad et niveau betyder på en given skærm. MSAA bruges kun ved 1× opløsning: på Retina er
 * pixlerne så små, at kanterne ser glatte ud uden, og 4× MSAA i fuld Retina-skærm gav 35 fps
 * i stedet for 60 (målt på M5, 3456×2234).
 */
export function renderSettings(levelKey, deviceDpr) {
  const q = QUALITY_LEVELS[levelKey];
  const pixelRatio = Math.min(deviceDpr, q.dpr);
  return {
    pixelRatio,
    samples: pixelRatio > 1 ? 0 : q.samples,
    bloomScale: q.bloomScale,
    ao: q.ao,
    aoScale: q.aoScale,
  };
}

const MAX_FRAMES = 1024;      // billeder pr. vindue, der huskes (rigeligt til 1 s ved 240 Hz)
const PAUSE_MS = 250;         // længere mellem to billeder = fanen var skjult, ikke lag
const MISS_FACTOR = 1.5;      // et billede er "for sent", når det tager 1,5× skærmens takt

/**
 * Måler i vinduer og skruer ét trin ned, når flere vinduer i træk er for langsomme. Et vindue er
 * langsomt, hvis fps er under `thresholdFps`, ELLER hvis mere end `maxMissRatio` af billederne
 * kommer for sent i forhold til skærmens takt (hak, som et gennemsnit ikke viser).
 * Skærmens takt skønnes som den korteste billedtid i vinduet, så 60 og 120 Hz begge virker.
 * Kald tick(performance.now()) én gang pr. billede. Kald reset() efter indlæsning eller skift af
 * tidspunkt, så et kort hak ikke tæller som lag.
 */
export function createAutoQuality({ thresholdFps = 50, windowMs = 1000, slowWindowsToDrop = 2, maxMissRatio = 0.1 } = {}) {
  let level = 'high';
  let manual = null;
  let frames = 0;
  let t0 = 0;
  let prev = 0;
  let slowWindows = 0;
  const intervals = new Float32Array(MAX_FRAMES);

  function windowStats() {
    const n = Math.min(frames, MAX_FRAMES);
    let base = Infinity;
    for (let i = 0; i < n; i++) base = Math.min(base, intervals[i]);
    base = Math.max(base, 4);
    let missed = 0;
    for (let i = 0; i < n; i++) if (intervals[i] > base * MISS_FACTOR) missed++;
    return n ? missed / n : 0;
  }

  return {
    get level() { return level; },
    get isAuto() { return manual === null; },

    tick(nowMs) {
      const dt = nowMs - prev;
      prev = nowMs;
      if (dt > PAUSE_MS) {            // fanen var væk: start forfra i stedet for at kalde det lag
        frames = 0;
        t0 = nowMs;
        return null;
      }
      if (frames < MAX_FRAMES) intervals[frames] = dt;
      frames++;
      const elapsed = nowMs - t0;
      if (elapsed < windowMs) return null;
      const fps = frames / (elapsed / 1000);
      const missRatio = windowStats();
      frames = 0;
      t0 = nowMs;
      let changed = false;
      if (manual === null) {
        const slow = fps < thresholdFps || missRatio > maxMissRatio;
        slowWindows = slow ? slowWindows + 1 : 0;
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
      prev = nowMs;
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
