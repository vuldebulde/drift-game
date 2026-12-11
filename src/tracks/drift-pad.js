// Drift-pladsen, alt i meter. Ren data: grafikken (build-track) og fysikken (kollisioner) læser den samme.
// Koordinater: x = højre/venstre, z = frem/tilbage, y = op. Bilen starter mod +z.

const HX = 56, HZ = 38;          // autoværnenes rektangel (±56 × ±38 m)
const corners = [[-HX, -HZ], [HX, -HZ], [HX, HZ], [-HX, HZ]];

const lamps = [
  { x: -60, z: -22 }, { x: -60, z: 22 },
  { x: 60, z: -22 }, { x: 60, z: 22 },
  { x: 0, z: -42 }, { x: 0, z: 42 },
];

export const DRIFT_PAD = {
  name: 'Drift-pladsen',
  spawn: { x: 0, z: -22, yaw: 0 },
  // Autoværn som linjestykker med en tykkelse (kapsler) – let at kollidere imod
  barriers: corners.map(([x, z], i) => {
    const [nx, nz] = corners[(i + 1) % corners.length];
    return { a: { x, z }, b: { x: nx, z: nz }, radius: 0.35 };
  }),
  poles: lamps.map(({ x, z }) => ({ x, z, radius: 0.2 })),
  lamps,
  lampHeight: 11,
  markings: {
    circle: { x: 0, z: 0, r: 15 },
    boundary: { hx: 52, hz: 34 },
  },
  groundRadius: 2000,
};
