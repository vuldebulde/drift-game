// Lydbehandling til motorlyd-værktøjet: følg tændingstonen, ret et stykke ud til konstant tonehøjde,
// og lav en løkke, der kan gentages uden klik.

const SINC_HALF = 16;                                   // filter-taps på hver side af læsepunktet

function blackman(u) {                                  // u ∈ [-1, 1]
  return 0.42 + 0.5 * Math.cos(Math.PI * u) + 0.08 * Math.cos(2 * Math.PI * u);
}

// Værdien af x mellem to samples (windowed sinc). cutoff < 1 dæmper toner, der ellers ville folde (aliasing)
// når der læses hurtigere end 1 (tonen skrues op).
function sincAt(x, pos, cutoff) {
  const i0 = Math.floor(pos), frac = pos - i0;
  let sum = 0;
  for (let k = -SINC_HALF + 1; k <= SINC_HALF; k++) {
    const i = i0 + k;
    if (i < 0 || i >= x.length) continue;
    const d = k - frac;
    const a = Math.PI * cutoff * d;
    const sinc = d === 0 ? 1 : Math.sin(a) / a;
    sum += x[i] * cutoff * sinc * blackman(d / SINC_HALF);
  }
  return sum;
}

/**
 * Læser x med en læsehastighed, der kan ændre sig undervejs: output-sample j læses ved kildetid s_j, hvor
 * s_0 = t0 og s_{j+1} = s_j + rateAt(s_j)/sr. Med rateAt = målTone / tone(t) bliver en stigende tone konstant.
 * Stopper (kortere resultat), når filteret ville læse forbi enden af x.
 */
export function resampleAlong(x, sr, rateAt, t0, n) {
  const out = new Float32Array(n);
  let s = t0 * sr, j = 0;
  for (; j < n; j++) {
    if (s + SINC_HALF + 1 >= x.length) break;
    const r = rateAt(s / sr);
    out[j] = sincAt(x, s, Math.min(1, 1 / r));
    s += r;
  }
  return j < n ? out.slice(0, j) : out;
}

/**
 * Løkke på loopLen samples ud fra seg: starten tones lineært over fadeLen samples fra det, der kom EFTER
 * løkken i optagelsen, over i løkkens egen start. Så fortsætter lyden fra sidste sample præcis som optagelsen
 * selv gjorde. Lineær overtoning passer, når løkken holder et helt antal motorcykler (signalerne er i fase).
 */
export function makeSeamlessLoop(seg, loopLen, fadeLen) {
  if (seg.length < loopLen + fadeLen) throw new Error(`Løkken kræver ${loopLen} + ${fadeLen} samples, fik ${seg.length}`);
  const out = Float32Array.from(seg.subarray(0, loopLen));
  for (let i = 0; i < fadeLen; i++) {
    const w = i / fadeLen;
    out[i] = seg[i] * w + seg[loopLen + i] * (1 - w);
  }
  return out;
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang), half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let j = 0; j < half; j++) {
        const a = i + j, b = a + half;
        const vr = re[b] * cr - im[b] * ci, vi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - vr; im[b] = im[a] - vi;
        re[a] += vr; im[a] += vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

/**
 * Følger den stærkeste overtone-række (grundtone F + 2F + 3F) frem og tilbage fra et startpunkt.
 * Spektret nul-polstres (pad) så toppen kan aflæses mellem FFT'ens frekvens-spande.
 * Returnerer [{ t, hz, snr }] sorteret efter tid; snr = grundtonen over naboerne ved ±10–20 % i dB.
 */
export function trackFiring(x, sr, { seedTime, seedHz, hop = 0.01, win = 0.085, pad = 16, span = 0.04, step = 0.1 }) {
  const winN = Math.round(win * sr), hopN = Math.max(1, Math.round(hop * sr));
  let NF = 1;
  while (NF < winN * pad) NF <<= 1;
  const df = sr / NF;
  const window = Float64Array.from({ length: winN }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (winN - 1)));
  const frames = Math.floor((x.length - winN) / hopN) + 1;
  const re = new Float64Array(NF), im = new Float64Array(NF);
  const keep = Math.min(NF / 2, Math.ceil(4 * seedHz * 4 / df));
  const spectrum = f => {
    re.fill(0); im.fill(0);
    for (let i = 0; i < winN; i++) re[i] = x[f * hopN + i] * window[i];
    fft(re, im);
    const m = new Float64Array(keep);
    for (let k = 0; k < keep; k++) m[k] = Math.hypot(re[k], im[k]);
    return m;
  };
  const at = (m, hz) => { const k = hz / df, k0 = Math.floor(k), a = k - k0; return (m[k0] || 0) * (1 - a) + (m[k0 + 1] || 0) * a; };
  const score = (m, F) => at(m, F) + 0.7 * at(m, 2 * F) + 0.5 * at(m, 3 * F);
  const timeOf = f => (f * hopN + winN / 2) / sr;
  const seedFrame = Math.min(frames - 1, Math.max(0, Math.round((seedTime * sr - winN / 2) / hopN)));
  const points = new Array(frames);
  for (const dir of [1, -1]) {
    let F = seedHz;
    for (let f = dir === 1 ? seedFrame : seedFrame - 1; f >= 0 && f < frames; f += dir) {
      const m = spectrum(f);
      let best = F, bestScore = -1;
      for (let c = F * (1 - span); c <= F * (1 + span); c += step) {
        const s = score(m, c);
        if (s > bestScore) { bestScore = s; best = c; }
      }
      F = best;
      const floor = [0.8, 0.9, 1.1, 1.2].map(r => at(m, F * r)).sort((a, b) => a - b)[1];
      points[f] = { t: timeOf(f), hz: F, snr: 20 * Math.log10(at(m, F) / (floor + 1e-12)) };
    }
  }
  return points.filter(Boolean);
}
