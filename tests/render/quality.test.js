import { describe, it, expect } from 'vitest';
import { QUALITY_LEVELS, createAutoQuality } from '../../src/render/quality.js';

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

describe('QUALITY_LEVELS', () => {
  it('has the measured settings from the graphics test', () => {
    expect(QUALITY_LEVELS.high).toMatchObject({ dpr: 2, samples: 4, bloomScale: 0.5, ao: true, aoScale: 0.5 });
    expect(QUALITY_LEVELS.normal).toMatchObject({ dpr: 1.5, samples: 4, bloomScale: 0.5, ao: true, aoScale: 0.5 });
    expect(QUALITY_LEVELS.fast).toMatchObject({ dpr: 1, samples: 2, bloomScale: 0.25, ao: false });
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
