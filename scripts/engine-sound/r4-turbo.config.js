// Opskrift på lyden "R4 turbo" (180SX, S13, S14; RX-7 FC/FD indtil der findes en wankel-optagelse).
// Kilde: "DynoJet Scion FR-S" af dezoris, https://freesound.org/s/183654/ (CC0) – en standard FR-S
// (2,0 l firecylinder) på rullebænk, 35 s, 48 kHz stereo. Hentet med Freesounds Download-knap 2026-12-17.
//
// Byg:  node scripts/engine-sound/build.mjs scripts/engine-sound/r4-turbo.config.js <sti til kildefilen>
//
// Ét langt træk under belastning 5,5–22,6 s (ca. 2300 → 7300 o/min), derefter gassen sluppet 23,2–26,4 s.
export default {
  sourceSha256: '829dfbf981343988654176c033a82d6e2a83e222ce89552219ccdada89ed6c9f',
  wavOut: 'public/assets/sounds/r4-turbo/engine.wav',
  manifestOut: 'src/cars/sounds/r4-turbo-engine.json',
  firingPerRev: 2,                     // 4 cylindre, firetakt: 2 tændinger pr. omgang
  seed: { time: 9, hz: 112 },          // ca. 3360 o/min, midt i trækket
  segments: {
    on: [[5.5, 22.6]],
    off: [[23.2, 26.4]],
  },
  targets: {
    on: [2400, 2800, 3200, 3700, 4200, 4800, 5400, 6000, 6600, 7200],
    off: [2600, 3200, 3900, 4700, 5600, 6600],
  },
  tolerance: { on: 0.06, off: 0.1 },
  maxLoop: 0.9,
  minLoop: 0.18,
  fade: 0.3,
  peak: 0.89,
};
