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

// three.js' SH-basis (SphericalHarmonics3.getBasisAt) – rækkefølgen skal passe med shaderens shGetIrradianceAt.
function shBasis(x, y, z, out) {
  out[0] = 0.282095;
  out[1] = 0.488603 * y; out[2] = 0.488603 * z; out[3] = 0.488603 * x;
  out[4] = 1.092548 * x * y; out[5] = 1.092548 * y * z; out[6] = 0.315392 * (3 * z * z - 1);
  out[7] = 1.092548 * x * z; out[8] = 0.546274 * (x * x - y * y);
  return out;
}

/**
 * Himlens lys som 9 SH-koefficienter ([r, g, b] hver, three.js' format), til billige lysberegninger
 * (fx røg, der lyses i hjørnerne i stedet for i hver pixel).
 * Kun HDR'ens øverste halvdel bruges – "puresky"-billeder har ingen rigtig jord. I stedet regnes jorden
 * som en flade, der kaster `groundAlbedo` af himlens lys tilbage. Billedet midles i `block` × `block`
 * felter først (så en lille, meget lys sol ikke forsvinder eller rammes skævt), før det projiceres.
 */
export function skyProbe({ data, width: W, height: H }, { groundAlbedo = 0.12, block = 4 } = {}) {
  const sh = Array.from({ length: 9 }, () => [0, 0, 0]);
  const Y = new Array(9);
  const b = Math.max(1, Math.floor(block));
  const top = Math.floor(H / 2);                 // række 0 er lige op; rækkerne før midten er himlen
  const pixelArea = (2 * Math.PI / W) * (Math.PI / H);

  for (let r0 = 0; r0 < top; r0 += b) {
    const r1 = Math.min(r0 + b, top);
    for (let c0 = 0; c0 < W; c0 += b) {
      const c1 = Math.min(c0 + b, W);
      let sr = 0, sg = 0, sb = 0;
      for (let r = r0; r < r1; r++) {
        const cosLat = Math.cos((0.5 - (r + 0.5) / H) * Math.PI);   // pixels rumvinkel skrumper mod polen
        for (let c = c0; c < c1; c++) {
          const i = (r * W + c) * 4;
          sr += data[i] * cosLat; sg += data[i + 1] * cosLat; sb += data[i + 2] * cosLat;
        }
      }
      const d = uvToDir((c0 + c1) / 2 / W, 1 - (r0 + r1) / 2 / H);
      shBasis(d.x, d.y, d.z, Y);
      for (let k = 0; k < 9; k++) {
        const f = Y[k] * pixelArea;                // feltets radians × rumvinkel, vægtet med basis i feltets midte
        sh[k][0] += sr * f; sh[k][1] += sg * f; sh[k][2] += sb * f;
      }
    }
  }

  // Jorden: ensartet radians = albedo × (himlens irradians opad) / π over hele den nederste halvkugle.
  // Kun Y0 og Y1 (y) giver noget, når man integrerer en konstant over halvkuglen y < 0.
  for (let ch = 0; ch < 3; ch++) {
    const eUp = sh[0][ch] * 0.886227 + sh[1][ch] * 2 * 0.511664 - sh[6][ch] * 0.247708 - sh[8][ch] * 0.429043;
    const ground = groundAlbedo * Math.max(0, eUp) / Math.PI;
    sh[0][ch] += ground * 0.282095 * 2 * Math.PI;
    sh[1][ch] += ground * 0.488603 * -Math.PI;
  }
  return sh;
}
