// Kvalitetsniveauer og "Auto": ren logik uden three.js, så den kan testes.
// Målt på Apple M5 ved brugerens skærm (2880×1640 tegnet, efter opvarmning): uden MSAA 6,5 ms,
// 2× 8,5 ms, 4× 10,7 ms pr. billede. Uden MSAA så runde kanter takkede ud, også på Retina.
// Niveauerne giver først effekter og kantudjævning op; opløsningen går kun ned på Fast og Low.
// Ultra vælges kun i menuen (Auto starter på High): det supersampler – tegner flere pixels end
// skærmen har og skalerer ned – så også glimt i lakken og tynde streger langt væk bliver rolige.
// Målt ved 1440×820 på M5 (stillestående): High 12,7 ms; supersampling 1,5× +11,7 ms; 4× MSAA
// oven i +2,7 ms; skygger 4096 +0,4 ms. 8× MSAA gav ingen synlig forskel, men +5 ms og dobbelt
// buffer. Ultras AO- og glød-skala er brøkdele af SKÆRMENS pixels, ikke af det større billede.
// Low er til Chromebooks (vennerne spiller mest på dem i skolen): højst 0,6 mio. pixels og ingen MSAA,
// AO eller glød, et mindre skyggekort og 1k-himle. Et pixelloft frem for en fast procent, fordi
// grafikkortets arbejde følger antallet af pixels: en 1366×768-Chromebook får 82 % i en Chrome-fane
// (75 % i fuld skærm, som den gamle Low), en 1080p-skærm 53 %. Loftet er sat lavt, fordi Low er bunden –
// Auto kan ikke gå længere ned, hvis det hakker. Det hæves, hvis vennernes fps-tal viser luft. skyK = største himmel (i k), et niveau henter – en 4k-himmel fylder 128 MB som float-data, en
// 1k-himmel 8 MB. fxaa = kantudjævning på det færdige billede (Fast og Low): den fanger også glimt i
// lakken, som MSAA ikke ser, og koster ét billigt trin.

export const QUALITY_LEVELS = {
  ultra:  { name: 'Ultra',  supersample: 1.5, samples: 4, fxaa: false, bloom: true,  bloomScale: 0.5,  ao: true,  aoScale: 0.75, shadowMapSize: 4096, skyK: 4 },
  high:   { name: 'High',   dpr: 2,    samples: 4, fxaa: false, bloom: true,  bloomScale: 0.5,  ao: true,  aoScale: 0.5, shadowMapSize: 2048, skyK: 4 },
  normal: { name: 'Normal', dpr: 2,    samples: 2, fxaa: false, bloom: true,  bloomScale: 0.5,  ao: true,  aoScale: 0.5, shadowMapSize: 2048, skyK: 4 },
  fast:   { name: 'Fast',   dpr: 1.5,  samples: 2, fxaa: true,  bloom: true,  bloomScale: 0.25, ao: false, aoScale: 0.5, shadowMapSize: 2048, skyK: 2 },
  low:    { name: 'Low',    pixelBudget: 0.6e6, minRatio: 0.5, samples: 0, fxaa: true, bloom: false, bloomScale: 0.25, ao: false, aoScale: 0.5, shadowMapSize: 1024, skyK: 1 },
};

// Loft over Ultras pixels: en MacBook i fuld skærm (4320×2796 ≈ 12,1 mio.) får hele 1,5×, mens en
// 4K-skærm stopper her – ellers ville scenens MSAA-buffer alene fylde over en gigabyte.
export const ULTRA_MAX_PIXELS = 12.5e6;

const ORDER = ['high', 'normal', 'fast', 'low'];   // Autos trin nedad

/**
 * Low's pixelforhold: så mange pixels som loftet tillader, rundet ned til hundrededele. Aldrig flere
 * end skærmens egne og aldrig under minRatio (en 4K-skærm ville ellers blive helt mudret).
 * Uden vinduets størrelse regnes med skærmens egne pixels.
 */
function budgetRatio(deviceDpr, budget, minRatio, view) {
  const ratio = view ? Math.floor(Math.sqrt(budget / (view.width * view.height)) * 100) / 100 : deviceDpr;
  return Math.min(deviceDpr, Math.max(minRatio, ratio));
}

function supersampledRatio(deviceDpr, factor, view) {
  let ratio = deviceDpr * factor;
  if (view) ratio = Math.min(ratio, Math.floor(Math.sqrt(ULTRA_MAX_PIXELS / (view.width * view.height)) * 100) / 100);
  return Math.max(ratio, deviceDpr);
}

/**
 * Hvad et niveau betyder på en given skærm. view = vinduets størrelse i CSS-pixels; Ultra og Low
 * bruger den til deres pixellofter. Kun Ultra tegner flere pixels end skærmen har, men aldrig færre.
 */
export function renderSettings(levelKey, deviceDpr, view = null) {
  const q = QUALITY_LEVELS[levelKey];
  const pixelRatio = q.supersample ? supersampledRatio(deviceDpr, q.supersample, view)
    : q.pixelBudget ? budgetRatio(deviceDpr, q.pixelBudget, q.minRatio, view)
    : Math.min(deviceDpr, q.dpr);
  const ofScreen = q.supersample ? deviceDpr / pixelRatio : 1;   // effekterne følger skærmen, ikke billedet
  return {
    pixelRatio,
    samples: q.samples,
    fxaa: q.fxaa,
    bloom: q.bloom,
    bloomScale: q.bloomScale * ofScreen,
    ao: q.ao,
    aoScale: q.aoScale * ofScreen,
    shadowMapSize: q.shadowMapSize,
    skyK: q.skyK,
  };
}

/**
 * Auto's startniveau ud fra computeren, så en Chromebook ikke først henter 4k-himlen og hakker sig
 * ned trin for trin. Ukendte tal (Safari og Firefox oplyser ikke hukommelsen) tæller ikke med.
 * Gæt hellere for højt end for lavt: Auto skruer kun ned, så et for højt gæt koster et par sekunders
 * hak, mens et for lavt varer hele kørslen. Reglen justeres efter vennernes fps-tal.
 */
export function guessStartLevel({ userAgent = '', cores, memoryGb } = {}) {
  if (/\bCrOS\b/.test(userAgent)) return 'low';          // ChromeOS skriver "CrOS" i sin user agent
  if (memoryGb <= 2) return 'low';
  if (memoryGb <= 4 || cores <= 2) return 'fast';       // ikke ≤ 4 kerner: mange gode spil-PC'er har 4
  return 'high';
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
export function createAutoQuality({ thresholdFps = 50, windowMs = 1000, slowWindowsToDrop = 2, maxMissRatio = 0.1, startLevel = 'high' } = {}) {
  let level = startLevel;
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
        if (slowWindows >= slowWindowsToDrop && level !== ORDER.at(-1)) {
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

    /** null = Auto (starter igen på startniveauet – aldrig Ultra), ellers et fast niveau. */
    setManual(levelKey) {
      manual = levelKey;
      level = levelKey ?? startLevel;
      slowWindows = 0;
    },
  };
}
