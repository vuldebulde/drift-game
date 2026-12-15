// Fordeler et trekant-budget mellem en models meshes: ren logik, så den kan testes uden filer.
//
// Hvert mesh beholder samme andel af sine trekanter (ratio), ganget med en vægt: kabinen og dækkene
// ses mindre end karosseriet og kan derfor slankes mere. Små meshes (logoer, spejle) røres ikke,
// fordi de næsten intet koster og let går i stykker. Andelen findes ved halvering, så summen rammer
// budgettet.

const SMALL = 500;   // trekanter – mindre end dette slankes ikke

/**
 * Vægten for det første mønster i `weights`, der står i meshets navn eller i et af dets materialer (ellers 1).
 * Materialerne tæller med, fordi nogle modeller kun har nummererede meshes (Object_0, Object_1 …).
 */
function weightFor(mesh, weights) {
  const names = [mesh.name, ...(mesh.materials ?? [])];
  const hit = Object.keys(weights).find(pattern => names.some(n => n.includes(pattern)));
  return hit === undefined ? 1 : weights[hit];
}

/**
 * meshes = [{ name, triangles, materials? }]; budget = største antal trekanter i alt; weights = { mønster: vægt }.
 * Returnerer Map navn → ratio (0–1): hvor stor en del af meshets trekanter, der skal blive.
 */
export function planRatios(meshes, budget, weights = {}) {
  const ratios = new Map();
  const total = meshes.reduce((sum, m) => sum + m.triangles, 0);
  if (total <= budget) {
    for (const m of meshes) ratios.set(m.name, 1);
    return ratios;
  }
  const small = meshes.filter(m => m.triangles < SMALL);
  const large = meshes.filter(m => m.triangles >= SMALL).map(m => ({ ...m, w: weightFor(m, weights) }));
  const room = budget - small.reduce((sum, m) => sum + m.triangles, 0);
  const keptAt = s => large.reduce((sum, m) => sum + m.triangles * Math.min(1, m.w * s), 0);

  let lo = 0, hi = Math.max(...large.map(m => 1 / m.w));
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (keptAt(mid) > room) hi = mid; else lo = mid;
  }
  for (const m of small) ratios.set(m.name, 1);
  for (const m of large) ratios.set(m.name, Math.max(0.005, Math.min(1, m.w * lo)));
  return ratios;
}
