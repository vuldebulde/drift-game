import { describe, it, expect } from 'vitest';
import { uvToDir, analyseHDR } from '../../src/render/hdr-analysis.js';

const close = (a, b) => expect(Math.abs(a - b)).toBeLessThan(1e-6);

describe('uvToDir (three.js equirect-konvention)', () => {
  it('u=0.75, v=0.5 points along +Z', () => {
    const d = uvToDir(0.75, 0.5);
    close(d.x, 0); close(d.y, 0); close(d.z, 1);
  });
  it('v=1 points straight up', () => {
    const d = uvToDir(0.5, 1);
    close(d.x, 0); close(d.y, 1); close(d.z, 0);
  });
});

describe('analyseHDR', () => {
  const W = 64, H = 32;
  const data = new Float32Array(W * H * 4);
  const set = (r, c, rgb) => { const i = (r * W + c) * 4; data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2]; data[i + 3] = 1; };
  set(4, 48, [50, 50, 50]);                                   // solen
  for (const r of [14, 15]) for (let c = 0; c < W; c++) set(r, c, [5, 1, 0.5]); // horisont-båndet (46-50 %)

  const { sunDir, horizon } = analyseHDR({ data, width: W, height: H });

  it('finds the sun above the horizon in the right direction', () => {
    expect(sunDir.y).toBeGreaterThan(0);
    const expected = uvToDir(48.5 / 64, 1 - 4.5 / 32);
    close(sunDir.x, expected.x); close(sunDir.y, expected.y); close(sunDir.z, expected.z);
  });

  it('averages the horizon band with each channel clipped to 3', () => {
    close(horizon.r, 3); close(horizon.g, 1); close(horizon.b, 0.5);
  });
});
