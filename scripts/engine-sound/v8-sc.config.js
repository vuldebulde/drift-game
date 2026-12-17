// Opskrift på lyden "V8 med kompressor" (Mustang Shelby GT500).
// Kilde: "DR015dynoRunupLateModelGMHoldenV8Supercharged951hp.mp3" af Ears68, https://freesound.org/s/177184/
// (CC0) – en Holden med V8 og kompressor (951 hk) på rullebænk ved Summernats 2013, 2:06, 44,1 kHz stereo
// (kilden er mp3). Hentet med Freesounds Download-knap 2026-12-17 og lavet om til WAV med macOS' afconvert:
//   afconvert -f WAVE -d LEI16 <kilde.mp3> source.wav
//
// Byg:  node scripts/engine-sound/build.mjs scripts/engine-sound/v8-sc.config.js <sti til source.wav>
//
// To træk på rullebænken (66,4–72,7 s og 97,3–103,4 s) med hvert sit fald bagefter; resten er publikum og
// rullebænkens sus. Den tone, der følges, er V8'erens "halve tænding" (2. orden – den boblende V8-tone),
// derfor 2 pr. omgang: så går trækkene fra ca. 5200 til 7700 o/min og tomgangen ligger ved ca. 1000.
export default {
  sourceSha256: '20451c908f013906e225ae73dce19f914c408e4819c1ec65f4b83b0df1fe8f58',
  wavOut: 'public/assets/sounds/v8-sc/engine.wav',
  manifestOut: 'src/cars/sounds/v8-sc-engine.json',
  firingPerRev: 2,
  seed: { time: 100, hz: 210 },        // ca. 6300 o/min midt i andet træk
  segments: {
    on: [[66.4, 72.7], [97.3, 103.4]],
    off: [[73.1, 74.4], [104.3, 106.2]],
  },
  targets: {
    on: [5200, 5700, 6200, 6700, 7200, 7600],
    // Faldene er for korte og støjende: kun én brugbar løkke (6800), og den alene lød forkert i tomgang.
    // Uden "off"-løkker spiller motoren "on"-løkkerne både med og uden gas.
    off: [],
  },
  tolerance: { on: 0.06, off: 0.1 },
  maxLoop: 0.9,
  minLoop: 0.15,
  fade: 0.3,
  peak: 0.89,
};
