// Opskrift på lyden "R4 uden turbo" (AE86, MX-5, E30 M3).
// Kilde: "car engine revving up to 7000 rpm (Rover 216 GSi).aif" af Tomlija, https://freesound.org/s/106553/
// (CC BY 3.0) – en Rover 216 GSi fra 1993 (Hondas 1,6 l 16V firecylinder, 116 hk) optaget med åben motorhjelm,
// 25 s, 48 kHz 24 bit stereo. Hentet med Freesounds Download-knap 2026-12-17 og lavet om til WAV med
// macOS' afconvert:  afconvert -f WAVE -d LEI24 <kilde.aiff> source.wav
//
// Byg:  node scripts/engine-sound/build.mjs scripts/engine-sound/r4.config.js <sti til source.wav>
//
// Tre gasspark op til ca. 5200, 6900 og 6800 o/min (stigende = "on"), hver efterfulgt af et frit fald ("off").
// Motoren drejer frit (ingen belastning) og stiger ca. 6000 o/min i sekundet, så "on"-løkkerne får lov at
// afvige mere end Supraens, før tonen rettes ud.
export default {
  sourceSha256: 'e87d594eb199f8b465844194d2db8d21204dad4d28244ffee9cbb2dffaed7fcd',
  wavOut: 'public/assets/sounds/r4/engine.wav',
  manifestOut: 'src/cars/sounds/r4-engine.json',
  firingPerRev: 2,                     // 4 cylindre, firetakt: 2 tændinger pr. omgang
  seed: { time: 15, hz: 142 },         // ca. 4260 o/min, midt i det andet fald
  segments: {
    on: [[10.6, 11.3], [13.2, 14.05], [16.5, 17.3]],
    off: [[11.5, 13.0], [14.2, 16.4], [17.5, 20.6]],
  },
  targets: {
    on: [2400, 3000, 3600, 4300, 5000, 5800, 6600],
    off: [2000, 2500, 3100, 3800, 4600, 5500, 6400],
  },
  tolerance: { on: 0.2, off: 0.1 },
  maxLoop: 0.9,
  minLoop: 0.12,
  fade: 0.3,
  peak: 0.89,
};
