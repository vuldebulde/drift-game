import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { encodeHDR, downscale } from '../../scripts/sky-sizes/hdr.js';

// Afkodes med three.js' egen HDRLoader, så filerne beviseligt kan læses af spillet.
const decode = b => new HDRLoader().setDataType(THREE.FloatType).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
function image(width, height, rgb) {
  const data = new Float32Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    [data[i], data[i + 1], data[i + 2]] = rgb(x, y);
    data[i + 3] = 1;
  }
  return { width, height, data };
}
const VALUES = [0, 0.001, 0.5, 1, 7.25, 50, 3000];
const mixed = (x, y) => [VALUES[x % 7], VALUES[(x + y) % 7], VALUES[(x * 3 + y) % 7]];

describe('encodeHDR', () => {
  it('round-trips through three.js HDRLoader within RGBE precision (black stays black)', () => {
    for (const width of [32, 4]) {                        // 4 er for smal til run-length (kræver 8–32767)
      const src = image(width, 4, mixed);
      const out = decode(encodeHDR(src));
      expect([out.width, out.height]).toEqual([width, 4]);
      for (let p = 0; p < width * 4; p++) {
        const max = Math.max(src.data[p * 4], src.data[p * 4 + 1], src.data[p * 4 + 2]);
        for (let c = 0; c < 3; c++) expect(Math.abs(out.data[p * 4 + c] - src.data[p * 4 + c])).toBeLessThanOrEqual(max / 128);
      }
    }
  });

  it('compresses even rows with run-length encoding', () => {
    expect(encodeHDR(image(256, 4, () => [1, 0.5, 0.25])).length).toBeLessThan(400);   // fladt ville være 4.096 byte
  });
});

describe('downscale', () => {
  it('averages each factor × factor block', () => {
    const src = image(4, 2, x => [x, 10 * x, 0]);
    const out = downscale(src, 2);
    expect([out.width, out.height]).toEqual([2, 1]);
    expect([...out.data]).toEqual([0.5, 5, 0, 1, 2.5, 25, 0, 1]);
  });

  it('keeps the mean brightness, so the sky lights the scene the same', () => {
    const src = image(64, 32, (x, y) => [(x * 7 + y * 13) % 17, y, x]);
    const out = downscale(src, 4);
    const mean = img => img.data.reduce((s, v, i) => (i % 4 === 3 ? s : s + v), 0) / (img.width * img.height);
    expect(mean(out)).toBeCloseTo(mean(src), 5);
  });
});
