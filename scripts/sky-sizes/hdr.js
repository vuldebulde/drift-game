// Ren logik til himmelbillederne: skalér et HDR-billede ned og skriv det som Radiance .hdr (RGBE).
// Et billede er { width, height, data: Float32Array } med RGBA i lineært lys – samme form, som
// three.js' HDRLoader giver med FloatType.

/** Gennemsnit af hver factor × factor-blok. Gennemsnittet bevarer himlens samlede lys. */
export function downscale({ width, height, data }, factor) {
  if (width % factor || height % factor) throw new Error(`${width}×${height} kan ikke deles med ${factor}`);
  const w = width / factor, h = height / factor, n = factor * factor;
  const out = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < factor; dy++) {
      let i = ((y * factor + dy) * width + x * factor) * 4;
      for (let dx = 0; dx < factor; dx++, i += 4) { r += data[i]; g += data[i + 1]; b += data[i + 2]; }
    }
    const o = (y * w + x) * 4;
    out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 1;
  }
  return { width: w, height: h, data: out };
}

// RGBE som i Greg Wards rgbe.c: de tre farver deler én eksponent, mantissen er 8 bit (×256).
// Samme konvention som Poly Havens originaler, så three.js læser dem lige lyse.
function rgbe(r, g, b, out, o) {
  const v = Math.max(r, g, b);
  if (!(v > 1e-32)) { out[o] = out[o + 1] = out[o + 2] = out[o + 3] = 0; return; }
  let e = Math.floor(Math.log2(v)) + 1;           // v = m · 2^e med m i [0,5; 1)
  if (v / 2 ** e >= 1) e++;                        // log2 kan ramme en tand ved siden af
  else if (v / 2 ** e < 0.5) e--;
  const scale = 256 / 2 ** e;
  out[o] = Math.max(0, r) * scale;                 // Uint8Array runder ned, som (unsigned char) i C
  out[o + 1] = Math.max(0, g) * scale;
  out[o + 2] = Math.max(0, b) * scale;
  out[o + 3] = e + 128;
}

// Én kanal af én linje: gentagelser (128 + n, værdi; n 3–127) og bogstavelige stykker (n, n byte; n 1–128).
function rleChannel(bytes, out, o) {
  const n = bytes.length;
  let i = 0;
  while (i < n) {
    let run = 1;
    while (i + run < n && run < 127 && bytes[i + run] === bytes[i]) run++;
    if (run >= 3) {
      out[o++] = 128 + run;
      out[o++] = bytes[i];
      i += run;
      continue;
    }
    let j = i + 1;                                 // bogstaveligt indtil der starter en gentagelse på mindst 3
    while (j < n && j - i < 128 && !(j + 2 < n && bytes[j] === bytes[j + 1] && bytes[j] === bytes[j + 2])) j++;
    out[o++] = j - i;
    out.set(bytes.subarray(i, j), o);
    o += j - i;
    i = j;
  }
  return o;
}

/** Radiance .hdr med run-length pr. linje, når bredden tillader det (8–32767), ellers fladt. */
export function encodeHDR({ width, height, data }) {
  const header = new TextEncoder().encode(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`);
  const rle = width >= 8 && width <= 0x7fff;
  const perLine = rle ? 4 + 4 * (width + Math.ceil(width / 128) + 1) : width * 4;   // værste tilfælde
  const out = new Uint8Array(header.length + height * perLine);
  out.set(header);
  let o = header.length;
  const line = new Uint8Array(width * 4);
  const channel = new Uint8Array(width);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      rgbe(data[i], data[i + 1], data[i + 2], line, x * 4);
    }
    if (!rle) {
      out.set(line, o);
      o += line.length;
      continue;
    }
    out[o++] = 2; out[o++] = 2; out[o++] = width >> 8; out[o++] = width & 255;
    for (let c = 0; c < 4; c++) {
      for (let x = 0; x < width; x++) channel[x] = line[x * 4 + c];
      o = rleChannel(channel, out, o);
    }
  }
  return out.slice(0, o);
}
