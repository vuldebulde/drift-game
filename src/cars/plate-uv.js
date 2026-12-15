// Nye UV'er til en nummerplade, så spillerens tekst står rigtigt (spec §5.11). Ren logik (ingen three.js).
//
// Punkterne er i bilens rum: +z frem, y op, meter, origo i tyngdepunktet. Punkter foran origo (z ≥ 0) er
// forpladen og ses forfra; punkter bagved er bagpladen og ses bagfra, så den spejles vandret. Hver side får
// sin egen ramme, så teksten fylder pladen. Fordi alle biler vender ens i spillet, skal ingen bil indstilles.

const side = () => ({ minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, count: 0 });

/** points = [x, y, z, x, y, z, …] → { uv: [u, v, …], aspect: pladens bredde/højde (gennemsnit af siderne) }. */
export function plateUVs(points) {
  const n = points.length / 3;
  const front = side(), rear = side();
  for (let i = 0; i < n; i++) {
    const b = points[3 * i + 2] >= 0 ? front : rear;
    const x = points[3 * i], y = points[3 * i + 1];
    if (x < b.minX) b.minX = x;
    if (x > b.maxX) b.maxX = x;
    if (y < b.minY) b.minY = y;
    if (y > b.maxY) b.maxY = y;
    b.count++;
  }
  const uv = new Float32Array(2 * n);
  for (let i = 0; i < n; i++) {
    const isFront = points[3 * i + 2] >= 0;
    const b = isFront ? front : rear;
    const w = b.maxX - b.minX || 1, h = b.maxY - b.minY || 1;
    const x = points[3 * i], y = points[3 * i + 1];
    uv[2 * i] = isFront ? (x - b.minX) / w : (b.maxX - x) / w;
    uv[2 * i + 1] = (y - b.minY) / h;
  }
  const sides = [front, rear].filter(b => b.count > 0);
  const aspect = sides.reduce((sum, b) => sum + (b.maxX - b.minX) / ((b.maxY - b.minY) || 1), 0) / Math.max(sides.length, 1);
  return { uv, aspect };
}

/** Pladeformen rundet til 0,25 og holdt inden for 1–6, så biler med næsten ens plader deler tekstur. */
export function aspectKey(aspect) {
  const key = Math.round(aspect * 4) / 4;
  return key < 1 ? 1 : key > 6 ? 6 : key;
}
