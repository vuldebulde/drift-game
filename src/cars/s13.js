// Nissan Silvia (S13, 1991–93 K's): model og fysik-data. Alt i meter, kilogram, newton og sekunder.
//
// Fysikken er K's med SR20DET (2,0 R4 turbo, 205 PS ved 6.000 o/min, 274 Nm ved 4.000, rødt felt ca. 7.500)
// og FS5W71C 5-trins (3,321 / 1,902 / 1,308 / 1,000 / 0,759, bak 3,382, træk 4,111 med viskøs LSD).
// Mål: 4.470 × 1.690 × 1.290 mm, akselafstand 2.475 mm, ca. 1.230 kg, ca. 55 % på forakslen.
// Kilder: Nissans S13-data (via en.wikipedia.org/wiki/Nissan_Silvia og ownersclub-tabellerne for SR20DET/FS5W71C).
//
// Affjedring, bremser og inertimomenter er Supraens skaleret efter vægt (1230/1510) og mål (længde og bredde i
// anden), som AE86'en. Dækkene: 205/60 R15 som standard, greb 1,0.
//
// Modellen (bagged_ls) er i meter med fronten mod +z, og akselafstanden mellem navene er allerede de rigtige
// 2,475 m (skala 1). Sporvidden (1,44 m) og dækkenes radius (0,311 m) er modellens, så dæksporene ligger præcis
// under de viste hjul (den rigtige bil: 1,465 m og 0,30 m). Hjulene er separate meshes uden en
// fælles gruppe pr. hjul, så de samles efter materiale (split-wheels.js), som Supraens.

const BASE = import.meta.env?.BASE_URL ?? '/';

export const S13 = {
  id: 's13',
  name: 'Nissan Silvia (S13)',
  brand: 'Nissan',
  credit: '"1992 Nissan Silvia S13" by bagged_ls (CC BY 4.0)',   // vises i spillet: engelsk

  engineSound: null,               // syntesen, indtil 2d giver en optagelse af en R4 turbo

  model: {
    files: {
      high: `${BASE}assets/cars/s13/s13-high.glb`,
      light: `${BASE}assets/cars/s13/s13-light.glb`,
    },
    scale: 1,
    yawOffset: 0,                  // fronten peger allerede mod +z
    wheelNodes: { fl: 'WheelFL', fr: 'WheelFR', rl: 'WheelRL', rr: 'WheelRR' },
    nonRotatingSuffix: 'Caliper',
    wheelParts: {
      tire: 'Tyre',                // dækkene giver hjulenes placering
      spin: ['Tyre', 'Rims', 'Rims.001', 'RimsDark.001', 'Lugs.001', 'DOut', 'Dblack', 'DBlackIn'],
      steer: ['Caliper'],          // bremsekaliberen
    },
    hideNodes: [],
    plate: { materials: ['Plate'] },   // for og bag: viser spillerens plade (spec §5.11)
    hideTextures: [],
    glassMaterials: ['Windows'],   // i modellen en uigennemsigtig grå flade; bliver til tonet glas
    glassOpacity: 0.85,            // mørkt: modellen har næsten intet interiør bag ruderne
    paint: {
      material: 'CarPaint',        // overdelen; `CarPaint2` er den grå underdel (to-farvet som fra fabrikken)
      // S13'ens fabriksfarver (farvekoderne er tilnærmede sRGB-værdier)
      colors: [
        { name: 'Warm White', color: 0xe6e3da, metalness: 0, roughness: 0.32 },
        { name: 'Super Red', color: 0xa8141e, metalness: 0, roughness: 0.32 },
        { name: 'Black', color: 0x0c0c0e, metalness: 0.1, roughness: 0.28 },
        { name: 'Yellowish Silver', color: 0xb8b19a, metalness: 0.75, roughness: 0.32 },
        { name: 'Lime Green', color: 0x9fae7a, metalness: 0.5, roughness: 0.32 },
        { name: 'Dark Green Pearl', color: 0x1f3a2c, metalness: 0.5, roughness: 0.3 },
        { name: 'Dark Blue Pearl', color: 0x1b2440, metalness: 0.5, roughness: 0.3 },
      ],
    },
  },

  physics: {
    mass: 1230,
    cgHeight: 0.47,
    wheelbase: 2.475,
    frontAxleToCg: 1.114,          // 55 % af vægten på forakslen
    trackFront: 1.44,
    trackRear: 1.44,
    wheelRadius: 0.311,
    wheelInertia: 1.0,             // 15" alufælg
    inertiaYaw: 1610,
    inertiaPitch: 1390,
    inertiaRoll: 400,
    suspension: {
      restLength: 0.32, maxTravel: 0.16,
      springFront: 42400, springRear: 39100,
      damperFront: 3750, damperRear: 3580,
      antiRollFront: 17100, antiRollRear: 10600,
    },
    tire: { mu: 1.0, muRearFactor: 0.97, B: 9, C: 1.45, E: 0.97, peakSlipAngleDeg: 7, peakSlipRatio: 0.1 },
    steering: { maxAngleDeg: 50, keyboardRate: 3.0, centerRate: 5.0 },
    engine: {
      idleRpm: 800, redlineRpm: 7500, inertia: 0.15,
      torqueCurve: [[1000, 120], [2000, 175], [3000, 245], [4000, 274], [5000, 265], [6000, 240], [6800, 210], [7500, 180]],
      frictionTorque: 20,
    },
    gearbox: {
      ratios: [3.321, 1.902, 1.308, 1.0, 0.759], reverse: 3.382, finalDrive: 4.111,
      efficiency: 0.9, shiftTime: 0.18, autoUpRpmFrac: 0.92, autoDownRpmFrac: 0.45,
    },
    clutch: { maxTorque: 400 },
    diff: { type: 'locked' },
    brakes: { maxTorque: 2770, frontBias: 0.65, handbrakeTorque: 2280 },
    aero: { cdA: 0.58, rollingResistance: 0.015 },
    collision: { length: 4.47, width: 1.69, circles: 4 },
  },
};
