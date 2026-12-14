// Opskrift på Supraens motorlyd. Kilde: "Import car revs on Chassis Dyno with Turbo" af editboy23,
// https://freesound.org/s/496171/ (CC0) – en Toyota Supra med turbo på rullebænk, 35 s, 48 kHz stereo.
//
// Byg:  node scripts/engine-sound/build.mjs scripts/engine-sound/supra-a80.config.js <sti til kildefilen>
//
// Tiderne er aflæst fra tonehøjde-kurven (se Task 13 i ledgeren): stigende omdrejninger = med gas ("on"),
// faldende = gassen sluppet ("off"). 25,0–25,5 s er begrænseren (ujævn) og 29–35 s er rullebænkens sus.
export default {
  sourceSha256: '887908f0521098176386de1b9e5ed9f318fcfaf4001e9d2674ea58d110dafd5c',
  wavOut: 'public/assets/sounds/supra-a80/engine.wav',
  manifestOut: 'src/cars/sounds/supra-a80-engine.json',
  firingPerRev: 3,                     // 6 cylindre, firetakt: 3 tændinger pr. omgang
  seed: { time: 17, hz: 177.2 },       // et sted, hvor tændingstonen står klart (3546 o/min)
  segments: {
    on: [[2.0, 2.5], [2.8, 4.15], [5.1, 7.1], [8.2, 10.55], [11.7, 24.9]],
    off: [[4.2, 4.9], [7.25, 7.9], [25.6, 29.0]],
  },
  targets: {
    on: [2300, 2900, 3300, 3700, 4200, 4800, 5500, 6300, 7200, 7900],
    off: [2100, 2600, 3200, 3900, 4700, 5600, 6600, 7500],
  },
  // kilde-stykket må højst afvige så meget fra løkkens omdrejningstal (tonen rettes ud; klangen flytter sig lidt);
  // nedbremsningen falder ~2000 o/min pr. sekund, så den får mere plads for at give løkker på over 0,2 s
  tolerance: { on: 0.06, off: 0.1 },
  maxLoop: 0.9,                        // s
  minLoop: 0.18,                       // s – kortere løkker springes over
  fade: 0.3,                           // overtoning som andel af løkken
  peak: 0.89,                          // -1 dBFS efter normalisering (samme faktor for alle løkker)
};
