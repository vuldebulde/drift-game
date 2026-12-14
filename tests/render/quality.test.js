import { describe, it, expect } from 'vitest';
import { QUALITY_LEVELS, ULTRA_MAX_PIXELS, createAutoQuality, renderSettings, guessStartLevel } from '../../src/render/quality.js';

// Simulerer `frames` billeder jævnt fordelt over `ms` millisekunder fra `start`.
function runWindow(auto, start, ms, fps) {
  const frames = Math.round((fps * ms) / 1000);
  let last = null;
  for (let i = 1; i <= frames; i++) {
    const r = auto.tick(start + (i * ms) / frames);
    if (r) last = r;
  }
  return { end: start + ms, last };
}

// Simulerer billeder med et gentaget mønster af billedtider (ms), indtil `ms` er gået.
function runPattern(auto, start, ms, pattern) {
  let t = start, i = 0, last = null;
  while (t - start < ms) {
    t += pattern[i++ % pattern.length];
    const r = auto.tick(t);
    if (r) last = r;
  }
  return { end: t, last };
}

describe('QUALITY_LEVELS', () => {
  it('has the measured settings from the graphics test', () => {
    expect(QUALITY_LEVELS.high).toMatchObject({ dpr: 2, samples: 4, bloomScale: 0.5, ao: true, aoScale: 0.5 });
    expect(QUALITY_LEVELS.normal).toMatchObject({ dpr: 2, samples: 2, bloomScale: 0.5, ao: true, aoScale: 0.5 });
    expect(QUALITY_LEVELS.fast).toMatchObject({ dpr: 1.5, samples: 2, bloomScale: 0.25, ao: false });
  });
});

describe('renderSettings', () => {
  it('smooths edges with MSAA on Retina screens too (without it round edges look jagged)', () => {
    expect(renderSettings('high', 2)).toMatchObject({ pixelRatio: 2, samples: 4, ao: true });
    expect(renderSettings('normal', 2)).toMatchObject({ pixelRatio: 2, samples: 2, ao: true });
  });

  it('gives up effects before resolution: only Fast renders below full Retina, and never at 1x there', () => {
    expect(renderSettings('fast', 2)).toMatchObject({ pixelRatio: 1.5, samples: 2, ao: false });
  });

  it('keeps MSAA on ordinary (1x) screens, where it is cheap and needed', () => {
    expect(renderSettings('high', 1)).toMatchObject({ pixelRatio: 1, samples: 4 });
    expect(renderSettings('normal', 1)).toMatchObject({ pixelRatio: 1, samples: 2 });
    expect(renderSettings('fast', 1)).toMatchObject({ pixelRatio: 1, samples: 2, ao: false });
  });

  it('each level is no heavier than the one above it', () => {
    for (const dpr of [1, 1.5, 2, 3]) {
      const view = { width: 1440, height: 820 };
      const cost = k => { const s = renderSettings(k, dpr, view); return s.pixelRatio ** 2 * Math.max(1, s.samples) + (s.ao ? s.aoScale : 0); };
      expect(cost('high')).toBeLessThanOrEqual(cost('ultra'));
      expect(cost('normal')).toBeLessThanOrEqual(cost('high'));
      expect(cost('fast')).toBeLessThanOrEqual(cost('normal'));
      expect(cost('low')).toBeLessThanOrEqual(cost('fast'));
    }
  });
});

describe('Low', () => {
  it('has no MSAA, AO or glow, a 1024 shadow map and 1k skies', () => {
    expect(renderSettings('low', 1, { width: 1366, height: 768 })).toMatchObject({ samples: 0, ao: false, bloom: false, shadowMapSize: 1024, skyK: 1 });
  });

  it('keeps Low under 0.6 million pixels: in a Chrome tab on a small Chromebook a bit sharper than before, lighter on a big screen', () => {
    expect(renderSettings('low', 1, { width: 1366, height: 640 }).pixelRatio).toBe(0.82);    // 1366×768 med hylde, faner og adresselinje
    expect(renderSettings('low', 1, { width: 1366, height: 768 }).pixelRatio).toBe(0.75);    // samme skærm i fuld skærm: som den gamle Low
    expect(renderSettings('low', 1, { width: 1920, height: 1080 }).pixelRatio).toBe(0.53);
    expect(renderSettings('low', 2, { width: 1440, height: 900 }).pixelRatio).toBe(0.68);
    for (const [w, h, dpr] of [[1366, 640, 1], [1366, 768, 1], [1920, 1080, 1], [1440, 900, 2], [1280, 720, 1.25]]) {
      const r = renderSettings('low', dpr, { width: w, height: h }).pixelRatio;
      expect(w * h * r * r).toBeLessThanOrEqual(0.6e6);
    }
  });

  it("never draws Low above the screen's own pixels, nor below half resolution", () => {
    expect(renderSettings('low', 1, { width: 800, height: 600 }).pixelRatio).toBe(1);
    expect(renderSettings('low', 1, { width: 3840, height: 2160 }).pixelRatio).toBe(0.5);
  });

  it('smooths edges with FXAA on Fast and Low only', () => {
    const view = { width: 1366, height: 768 };
    for (const k of ['fast', 'low']) expect(renderSettings(k, 1, view).fxaa).toBe(true);
    for (const k of ['ultra', 'high', 'normal']) expect(renderSettings(k, 1, view).fxaa).toBe(false);
  });

  it('Fast uses 2k skies; Normal, High and Ultra the full ones, all with glow', () => {
    expect(renderSettings('fast', 2)).toMatchObject({ bloom: true, skyK: 2 });
    for (const k of ['normal', 'high', 'ultra']) {
      expect(renderSettings(k, 2, { width: 1440, height: 820 })).toMatchObject({ bloom: true, skyK: 4 });
    }
  });
});

describe('guessStartLevel', () => {
  it('starts a Chromebook on Low', () => {
    const ua = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    expect(guessStartLevel({ userAgent: ua, cores: 8, memoryGb: 8 })).toBe('low');
  });

  it('starts 2 GB on Low, and 4 GB or 2 cores on Fast', () => {
    expect(guessStartLevel({ cores: 8, memoryGb: 2 })).toBe('low');
    expect(guessStartLevel({ cores: 8, memoryGb: 4 })).toBe('fast');
    expect(guessStartLevel({ cores: 2 })).toBe('fast');
  });

  it('starts a 4-core PC with enough memory on High: Auto never steps up, so a low guess would last all session', () => {
    expect(guessStartLevel({ cores: 4, memoryGb: 8 })).toBe('high');
    expect(guessStartLevel({ cores: 4 })).toBe('high');
  });

  it('starts strong or unknown computers on High (Safari and Firefox do not tell the memory)', () => {
    const safari = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
    expect(guessStartLevel({ userAgent: safari, cores: 10 })).toBe('high');
    expect(guessStartLevel({ cores: 12, memoryGb: 8 })).toBe('high');
    expect(guessStartLevel({})).toBe('high');
    expect(guessStartLevel()).toBe('high');
  });
});

describe('Ultra', () => {
  it('is the sharpest level: supersampling on top of High\'s MSAA, sharper AO and a bigger shadow map', () => {
    // 8× MSAA blev målt: ingen synlig forskel fra 4× oven i supersampling, men +5 ms og dobbelt så stor buffer
    expect(QUALITY_LEVELS.ultra).toMatchObject({ name: 'Ultra', supersample: 1.5, samples: 4, ao: true, aoScale: 0.75, shadowMapSize: 4096 });
    for (const k of ['high', 'normal', 'fast']) expect(QUALITY_LEVELS[k].shadowMapSize).toBe(2048);
  });

  it('supersamples: draws 1.5x more pixels per axis than the screen has', () => {
    expect(renderSettings('ultra', 2, { width: 1440, height: 820 })).toMatchObject({ pixelRatio: 3, samples: 4, shadowMapSize: 4096 });
    expect(renderSettings('ultra', 2, { width: 1440, height: 932 }).pixelRatio).toBe(3);   // MacBook i fuld skærm
    expect(renderSettings('ultra', 1, { width: 2560, height: 1440 }).pixelRatio).toBe(1.5);
  });

  it('caps the pixel count, so a 4K screen does not ask for 19 million pixels', () => {
    const { pixelRatio } = renderSettings('ultra', 1, { width: 3840, height: 2160 });
    expect(3840 * pixelRatio * 2160 * pixelRatio).toBeLessThanOrEqual(ULTRA_MAX_PIXELS);
    expect(pixelRatio).toBeGreaterThan(1.2);
  });

  it('never draws fewer pixels than the screen has, even when the screen alone is over the cap', () => {
    expect(renderSettings('ultra', 2, { width: 3008, height: 1692 }).pixelRatio).toBe(2);   // 6K-skærm
  });

  it('runs AO and bloom at a share of the screen, not of the bigger supersampled image', () => {
    const laptop = renderSettings('ultra', 2, { width: 1440, height: 820 });
    expect(laptop.aoScale * laptop.pixelRatio).toBeCloseTo(0.75 * 2);     // AO i 75 % af skærmens pixels pr. akse
    expect(laptop.bloomScale * laptop.pixelRatio).toBeCloseTo(0.5 * 2);   // gløden som på High
    const uhd = renderSettings('ultra', 1, { width: 3840, height: 2160 });
    expect(uhd.aoScale * uhd.pixelRatio).toBeCloseTo(0.75);
  });

  it('the other levels do not depend on the window size', () => {
    expect(renderSettings('high', 2, { width: 3840, height: 2160 })).toEqual(renderSettings('high', 2));
  });
});

describe('createAutoQuality', () => {
  const opts = { thresholdFps: 50, windowMs: 2000, slowWindowsToDrop: 2 };

  it('auto drops one level after two consecutive slow windows', () => {
    const auto = createAutoQuality(opts);
    auto.reset(0);
    let t = runWindow(auto, 0, 2000, 40).end;
    expect(auto.level).toBe('high');
    const { last } = runWindow(auto, t, 2000, 40);
    expect(auto.level).toBe('normal');
    expect(last.changed).toBe(true);
  });

  it('one slow window does not drop', () => {
    const auto = createAutoQuality(opts);
    auto.reset(0);
    const t = runWindow(auto, 0, 2000, 40).end;
    runWindow(auto, t, 2000, 60);
    expect(auto.level).toBe('high');
  });

  it('reset ignores loading hitch', () => {
    const auto = createAutoQuality(opts);
    auto.reset(0);
    runWindow(auto, 0, 1000, 10);       // halvt vindue med hak (indlæsning)
    auto.reset(1000);                   // fx efter skift af tidspunkt
    const t = runWindow(auto, 1000, 2000, 40).end;
    expect(auto.level).toBe('high');    // kun ét langsomt vindue tælles
    runWindow(auto, t, 2000, 60);
    expect(auto.level).toBe('high');
  });

  it('manual level disables auto', () => {
    const auto = createAutoQuality(opts);
    auto.reset(0);
    auto.setManual('fast');
    let t = 0;
    for (let i = 0; i < 4; i++) t = runWindow(auto, t, 2000, 20).end;
    expect(auto.level).toBe('fast');
    auto.setManual('high');
    for (let i = 0; i < 4; i++) t = runWindow(auto, t, 2000, 20).end;
    expect(auto.level).toBe('high');
  });

  it('Auto never picks Ultra: it starts on High, also after leaving a manual level', () => {
    const auto = createAutoQuality(opts);
    auto.reset(0);
    let t = 0;
    for (let i = 0; i < 4; i++) t = runWindow(auto, t, 2000, 120).end;
    expect(auto.level).toBe('high');
    auto.setManual('ultra');
    auto.setManual(null);
    expect(auto.level).toBe('high');
  });

  it('manual Ultra stays on Ultra even when slow – the player chose it', () => {
    const auto = createAutoQuality(opts);
    auto.reset(0);
    auto.setManual('ultra');
    let t = 0;
    for (let i = 0; i < 4; i++) t = runWindow(auto, t, 2000, 20).end;
    expect(auto.level).toBe('ultra');
    expect(QUALITY_LEVELS[auto.level].name).toBe('Ultra');
  });

  it('steps High → Normal → Fast → Low and never below Low', () => {
    const auto = createAutoQuality(opts);
    auto.reset(0);
    let t = 0;
    for (let i = 0; i < 12; i++) t = runWindow(auto, t, 2000, 10).end;
    expect(auto.level).toBe('low');
  });

  it('Auto starts at the guessed level, a manual level beats it, and leaving manual goes back to it', () => {
    const auto = createAutoQuality({ ...opts, startLevel: 'low' });
    expect(auto.level).toBe('low');
    auto.setManual('fast');
    expect(auto.level).toBe('fast');
    auto.setManual(null);
    expect(auto.level).toBe('low');
  });

  it('drops when many frames miss the screen refresh, even if the average stays above 50 fps', () => {
    const auto = createAutoQuality(opts);
    auto.reset(0);
    const stutter = [16.7, 16.7, 16.7, 16.7, 16.7, 33.3];     // 51 fps i snit, men hvert 6. billede hakker
    let t = runPattern(auto, 0, 2000, stutter).end;
    t = runPattern(auto, t, 2000, stutter).end;
    expect(auto.level).toBe('normal');
  });

  it('does not drop on normal timer jitter at 60 Hz', () => {
    const auto = createAutoQuality(opts);
    auto.reset(0);
    let t = 0;
    for (let i = 0; i < 4; i++) t = runPattern(auto, t, 2000, [15.9, 17.4, 16.6, 16.9, 16.2]).end;
    expect(auto.level).toBe('high');
  });

  it('works on 120 Hz screens: steady 120 fps stays, 70 fps with misses drops', () => {
    const smooth = createAutoQuality(opts);
    smooth.reset(0);
    let t = 0;
    for (let i = 0; i < 4; i++) t = runPattern(smooth, t, 2000, [8.33]).end;
    expect(smooth.level).toBe('high');

    const choppy = createAutoQuality(opts);
    choppy.reset(0);
    t = 0;
    for (let i = 0; i < 2; i++) t = runPattern(choppy, t, 2000, [8.33, 16.67, 16.67]).end;
    expect(choppy.level).toBe('normal');
  });

  it('ignores a long pause (tab in the background) instead of counting it as lag', () => {
    const auto = createAutoQuality(opts);
    auto.reset(0);
    let t = runPattern(auto, 0, 1900, [16.7]).end;
    t = runPattern(auto, t + 5000, 2100, [16.7]).end;   // 5 s væk fra fanen
    t = runPattern(auto, t, 2000, [16.7]).end;
    expect(auto.level).toBe('high');
  });

  it('by default reacts within about two seconds', () => {
    const auto = createAutoQuality();
    auto.reset(0);
    runPattern(auto, 0, 2100, [16.7, 33.3]);
    expect(auto.level).toBe('normal');
  });

  it('reports measured fps once per window', () => {
    const auto = createAutoQuality(opts);
    auto.reset(0);
    const { last } = runWindow(auto, 0, 2000, 60);
    expect(last.fps).toBeGreaterThanOrEqual(59);
    expect(last.fps).toBeLessThanOrEqual(61);
  });
});

describe('player-facing names', () => {
  it('are in English', async () => {
    const { QUALITY_LEVELS } = await import('../../src/render/quality.js');
    expect(Object.values(QUALITY_LEVELS).map(q => q.name)).toEqual(['Ultra', 'High', 'Normal', 'Fast', 'Low']);
    const { DRIFT_PAD } = await import('../../src/tracks/drift-pad.js');
    expect(DRIFT_PAD.name).toBe('Drift Pad');
  });
});
