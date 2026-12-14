import { describe, it, expect } from 'vitest';
import { QUALITY_LEVELS, createAutoQuality, renderSettings } from '../../src/render/quality.js';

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
      const cost = k => { const s = renderSettings(k, dpr); return s.pixelRatio ** 2 * Math.max(1, s.samples) + (s.ao ? 0.5 : 0); };
      expect(cost('normal')).toBeLessThanOrEqual(cost('high'));
      expect(cost('fast')).toBeLessThanOrEqual(cost('normal'));
    }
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

  it('never drops below fast', () => {
    const auto = createAutoQuality(opts);
    auto.reset(0);
    let t = 0;
    for (let i = 0; i < 12; i++) t = runWindow(auto, t, 2000, 10).end;
    expect(auto.level).toBe('fast');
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
    expect(Object.values(QUALITY_LEVELS).map(q => q.name)).toEqual(['High', 'Normal', 'Fast']);
    const { DRIFT_PAD } = await import('../../src/tracks/drift-pad.js');
    expect(DRIFT_PAD.name).toBe('Drift Pad');
  });
});
