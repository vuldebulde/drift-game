import { describe, it, expect } from 'vitest';
import { uvToDir, analyseHDR, skyProbe } from '../../src/render/hdr-analysis.js';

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

describe('skyProbe (himlens lys som 9 SH-koefficienter, three.js-format)', () => {
  // three's egen formel for indfaldende lys (irradians) fra koefficienterne – samme som i shaderen
  const irradiance = (sh, n) => {
    const { x, y, z } = n;
    const k = [0.886227, 2 * 0.511664 * y, 2 * 0.511664 * z, 2 * 0.511664 * x,
      2 * 0.429043 * x * y, 2 * 0.429043 * y * z, 0.743125 * z * z - 0.247708, 2 * 0.429043 * x * z, 0.429043 * (x * x - y * y)];
    return [0, 1, 2].map(ch => k.reduce((s, kk, i) => s + kk * sh[i][ch], 0));
  };
  const sky = (W, H, f) => {
    const data = new Float32Array(W * H * 4);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const v = f(uvToDir((c + 0.5) / W, 1 - (r + 0.5) / H));
      const i = (r * W + c) * 4;
      data[i] = v[0]; data[i + 1] = v[1]; data[i + 2] = v[2]; data[i + 3] = 1;
    }
    return { data, width: W, height: H };
  };

  it('gives π·L facing up under an even sky of brightness L', () => {
    const sh = skyProbe(sky(128, 64, d => (d.y > 0 ? [1, 1, 1] : [0, 0, 0])), { groundAlbedo: 0 });
    expect(sh).toHaveLength(9);
    const up = irradiance(sh, { x: 0, y: 1, z: 0 });
    expect(up[0]).toBeGreaterThan(Math.PI * 0.93);
    expect(up[0]).toBeLessThan(Math.PI * 1.07);
  });

  it('lights the underside with the ground bouncing the sky back (albedo × light from above)', () => {
    const sh = skyProbe(sky(128, 64, d => (d.y > 0 ? [1, 1, 1] : [9, 9, 9])), { groundAlbedo: 0.2 });
    const down = irradiance(sh, { x: 0, y: -1, z: 0 });
    // HDR'ens nedre halvdel ignoreres; jorden giver 0,2 × π oppefra
    expect(down[0]).toBeGreaterThan(0.2 * Math.PI * 0.75);
    expect(down[0]).toBeLessThan(0.2 * Math.PI * 1.25);
  });

  it('keeps colour and direction: a red glow in +x lights the +x side red', () => {
    const sh = skyProbe(sky(128, 64, d => (d.y > 0 && d.x > 0.8 ? [20, 0, 0] : d.y > 0 ? [0.2, 0.2, 0.2] : [0, 0, 0])), { groundAlbedo: 0 });
    const east = irradiance(sh, { x: 1, y: 0, z: 0 });
    const west = irradiance(sh, { x: -1, y: 0, z: 0 });
    expect(east[0]).toBeGreaterThan(west[0] * 3);
    expect(east[0]).toBeGreaterThan(east[1] * 3);
  });

  it('works on a big sky by averaging blocks (a small bright sun is not lost)', () => {
    const W = 512, H = 256;
    const sunUp = d => (d.y > 0.97 ? [400, 400, 400] : d.y > 0 ? [0.1, 0.1, 0.1] : [0, 0, 0]);
    const fine = skyProbe(sky(W, H, sunUp), { groundAlbedo: 0, block: 1 });
    const coarse = skyProbe(sky(W, H, sunUp), { groundAlbedo: 0, block: 4 });
    const a = irradiance(fine, { x: 0, y: 1, z: 0 })[0], b = irradiance(coarse, { x: 0, y: 1, z: 0 })[0];
    expect(Math.abs(a - b) / a).toBeLessThan(0.02);
  });
});
