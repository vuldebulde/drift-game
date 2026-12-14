// Hvor højt og hvor hurtigt hver motorløkke skal spille ved et givet omdrejningstal og en given gas.
//
// Løkkerne er optaget ved faste omdrejninger, med gas ("on") og uden ("off"). Inden for hvert sæt spiller de to
// nabo-løkker omkring rpm, med lige-effekt-overgang på en log-skala (tonehøjde opleves logaritmisk). Mellem
// sættene toner gassen fra "off" til "on", også med lige effekt, så den samlede lydstyrke aldrig dykker.
// Hver løkke afspilles med rate = rpm / løkkens rpm, så tonen følger motoren.

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
// Lige-effekt-overgang [ud, ind] for t ∈ 0..1, med præcise endepunkter (cos(π/2) er 6e-17 i flydende tal).
const crossfade = t => (t <= 0 ? [1, 0] : t >= 1 ? [0, 1] : [Math.cos(t * Math.PI / 2), Math.sin(t * Math.PI / 2)]);

/**
 * @param {number} rpm
 * @param {number} load     gas 0..1
 * @param {{rpm:number, load:'on'|'off'}[]} loops
 * @param {{minRate?:number}} [opts]  laveste afspilningshastighed (under den lyder en løkke som slowmotion)
 * @returns {{gain:number, rate:number}[]} i samme rækkefølge som loops
 */
export function engineMix(rpm, load, loops, { minRate = 0.5 } = {}) {
  const out = loops.map(l => ({ gain: 0, rate: Math.max(minRate, rpm / l.rpm) }));
  const sets = { on: [], off: [] };
  loops.forEach((l, i) => sets[l.load]?.push(i));
  const [off, on] = crossfade(clamp01(load));
  const setGain = !sets.off.length ? { on: 1, off: 0 } : !sets.on.length ? { on: 0, off: 1 } : { on, off };

  for (const name of ['on', 'off']) {
    const idx = sets[name].sort((a, b) => loops[a].rpm - loops[b].rpm);
    if (!idx.length || setGain[name] === 0) continue;
    let k = 0;
    while (k < idx.length - 1 && loops[idx[k + 1]].rpm <= rpm) k++;
    const lo = idx[k], hi = idx[k + 1];
    if (hi === undefined || rpm <= loops[lo].rpm) {
      out[lo].gain += setGain[name];                    // under laveste eller over højeste: én løkke alene
      continue;
    }
    const [a, b] = crossfade(Math.log(rpm / loops[lo].rpm) / Math.log(loops[hi].rpm / loops[lo].rpm));
    out[lo].gain += setGain[name] * a;
    out[hi].gain += setGain[name] * b;
  }
  return out;
}

/**
 * Motorens samlede styrke 0..1 (ganges på hele den optagne motor). Optagelsens gasslip-stykker er optaget ved
 * høje omdrejninger og er næsten lige så kraftige som fuld gas – en rigtig motor er stillere uden gas og ved
 * lave omdrejninger. Styrken er (offLevel → 1 med gassen) × √(rpm / højeste gas-løkke), mindst √floor.
 */
export function engineLevel(rpm, load, loops, { offLevel = 0.6, floor = 0.3 } = {}) {
  const on = loops.filter(l => l.load === 'on');
  const top = Math.max(...(on.length ? on : loops).map(l => l.rpm));
  const byRpm = Math.sqrt(Math.min(1, Math.max(floor, rpm / top)));
  return (offLevel + (1 - offLevel) * clamp01(load)) * byRpm;
}
