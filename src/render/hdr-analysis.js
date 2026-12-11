// Læser en himmel-HDRI (equirect, RGBA-float) og finder solens retning og horisontens farve.
// Ren logik uden three.js, så den kan testes direkte.

/** UV på et equirect-billede → retning (three.js' konvention). v=1 er lige op. */
export function uvToDir(u, v) {
  const phi = (u - 0.5) * Math.PI * 2;
  const theta = (v - 0.5) * Math.PI;
  return { x: Math.cos(theta) * Math.cos(phi), y: Math.sin(theta), z: Math.cos(theta) * Math.sin(phi) };
}

/**
 * Solen = den lyseste pixel i øverste halvdel. Horisonten = gennemsnittet af rækkerne
 * 46-50 % nede i billedet, med hver kanal klippet til 3, så solskiven ikke farver disen.
 */
export function analyseHDR({ data, width: W, height: H }) {
  let best = -1, bestR = 0, bestC = 0;
  for (let r = 0; r < H / 2; r++) {
    for (let c = 0; c < W; c++) {
      const i = (r * W + c) * 4;
      const lum = data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
      if (lum > best) { best = lum; bestR = r; bestC = c; }
    }
  }
  const sunDir = uvToDir((bestC + 0.5) / W, 1 - (bestR + 0.5) / H);

  const horizon = { r: 0, g: 0, b: 0 };
  let n = 0;
  for (let r = Math.floor(H * 0.46); r < Math.floor(H * 0.5); r++) {
    for (let c = 0; c < W; c++) {
      const i = (r * W + c) * 4;
      horizon.r += Math.min(data[i], 3);
      horizon.g += Math.min(data[i + 1], 3);
      horizon.b += Math.min(data[i + 2], 3);
      n++;
    }
  }
  if (n > 0) { horizon.r /= n; horizon.g /= n; horizon.b /= n; }
  return { sunDir, horizon };
}
