// Læser og skriver WAV-filer (PCM) uden afhængigheder – bruges af værktøjet, der bygger motorlyden.

const tag = (v, p) => String.fromCharCode(v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2), v.getUint8(p + 3));

/** bytes (Uint8Array/Buffer) → { sampleRate, channels: Float32Array[] } (værdier -1..1). PCM 16/24/32 bit eller float 32. */
export function decodeWav(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 12 || tag(v, 0) !== 'RIFF' || tag(v, 8) !== 'WAVE') throw new Error('Ikke en WAV-fil (RIFF/WAVE mangler)');
  let fmt = null, data = null;
  for (let p = 12; p + 8 <= bytes.byteLength;) {
    const id = tag(v, p), size = v.getUint32(p + 4, true);
    if (id === 'fmt ') {
      fmt = { format: v.getUint16(p + 8, true), channels: v.getUint16(p + 10, true), sampleRate: v.getUint32(p + 12, true), bits: v.getUint16(p + 22, true) };
    } else if (id === 'data') {
      data = { start: p + 8, length: Math.min(size, bytes.byteLength - p - 8) };
    }
    p += 8 + size + (size & 1);                         // blokke med ulige længde har ét fyld-byte
  }
  if (!fmt || !data) throw new Error('WAV-filen mangler fmt- eller data-blok');
  const { format, channels, sampleRate, bits } = fmt;
  const float = format === 3;
  if (!float && format !== 1 && format !== 0xfffe) throw new Error(`WAV-format ${format} understøttes ikke (kun PCM)`);
  const bps = bits / 8, frames = Math.floor(data.length / (bps * channels));
  const out = Array.from({ length: channels }, () => new Float32Array(frames));
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const o = data.start + (i * channels + c) * bps;
      let s;
      if (float) s = v.getFloat32(o, true);
      else if (bits === 16) s = v.getInt16(o, true) / 32768;
      else if (bits === 24) s = ((v.getInt8(o + 2) << 16) | (v.getUint8(o + 1) << 8) | v.getUint8(o)) / 8388608;
      else if (bits === 32) s = v.getInt32(o, true) / 2147483648;
      else throw new Error(`${bits}-bit WAV understøttes ikke`);
      out[c][i] = s;
    }
  }
  return { sampleRate, channels: out };
}

/** Float32Array (mono, -1..1) → 16-bit PCM WAV som Uint8Array. Værdier uden for -1..1 klippes. */
export function encodeWav(samples, sampleRate) {
  const out = new Uint8Array(44 + samples.length * 2);
  const v = new DataView(out.buffer);
  const put = (p, s) => { for (let i = 0; i < 4; i++) v.setUint8(p + i, s.charCodeAt(i)); };
  put(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); put(8, 'WAVE');
  put(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  put(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const n = Math.round(samples[i] * 32768);
    v.setInt16(44 + i * 2, n > 32767 ? 32767 : n < -32768 ? -32768 : n, true);
  }
  return out;
}
