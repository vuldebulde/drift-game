// Frigiver en bilmodel helt: tager den ud af scenen og giver geometri, materialer og teksturer tilbage
// til grafikkortet. Bruges, når bilen skiftes til en anden udgave (eller en anden bil).

/**
 * Hver geometri, hvert materiale og hver tekstur frigives præcis én gang, også når flere dele deler dem.
 * Bilens materialer er dens egne (loaderen laver dem pr. indlæsning), så intet i resten af scenen rammes.
 * Undtagen materialer mærket `userData.shared` (nummerpladen, plate-art.js): dem deler bilerne, så de bliver.
 */
export function disposeModel(root) {
  root.removeFromParent();
  const geometries = new Set(), materials = new Set(), textures = new Set();
  root.traverse(o => {
    if (o.geometry) geometries.add(o.geometry);
    for (const m of [o.material].flat()) if (m && !m.userData?.shared) materials.add(m);
  });
  for (const m of materials) {
    for (const v of Object.values(m)) if (v?.isTexture) textures.add(v);
  }
  for (const d of [...textures, ...materials, ...geometries]) d.dispose();
}
