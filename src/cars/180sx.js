// Nissan 180SX (1989, type I): model og fysik-data. Alt i meter, kilogram, newton og sekunder.
//
// Fysikken er den japanske 180SX med CA18DET (1,8 R4 turbo, 175 PS ved 6.400 o/min, 225 Nm ved 4.000, rødt felt
// ca. 7.000) og 5-trins (3,321 / 1,902 / 1,308 / 1,000 / 0,838, bak 3,382, træk 4,083).
// Mål: 4.540 × 1.690 × 1.290 mm, akselafstand 2.475 mm (som S13'en), ca. 1.200 kg, ca. 55 % på forakslen.
// Kilder: Nissans 180SX-data (via en.wikipedia.org/wiki/Nissan_180SX) og CA18DET-gearkassens tabeller.
//
// Affjedring, bremser og inertimomenter er S13'ens skaleret efter vægt (1200/1230): samme bund og samme
// affjedring. Dækkene: 195/60 R15, greb 1,0.
//
// Modellen (Lexyc16) er ikke i meter: akselafstanden mellem navene måles i spillet, og skalaen giver de
// rigtige 2,475 m. Sporvidden og dækkenes radius er modellens, så dæksporene ligger under de viste hjul.
// De fire hjul er slået sammen i ét mesh pr. materiale og deles op af wheelParts.

const BASE = import.meta.env?.BASE_URL ?? '/';

export const NISSAN_180SX = {
  id: '180sx',
  name: 'Nissan 180SX (1989)',
  brand: 'Nissan',
  credit: '"Nissan 180SX 1989 [Updated]" by Lexyc16 (CC BY-NC 4.0)',   // vises i spillet: engelsk

  engineSound: null,               // syntesen, indtil 2d giver en optagelse af en R4 turbo

  model: {
    files: {
      high: `${BASE}assets/cars/180sx/180sx-high.glb`,
      light: `${BASE}assets/cars/180sx/180sx-light.glb`,
    },
    scale: 0.7469,
    yawOffset: 0,                  // fronten peger allerede mod +z
    wheelNodes: { fl: 'WheelFL', fr: 'WheelFR', rl: 'WheelRL', rr: 'WheelRR' },
    nonRotatingSuffix: 'Caliper',
    wheelParts: {
      tire: 'wheel_tire',          // dækkene giver hjulenes placering
      spin: ['wheel_tire', 'wheel_rims', 'wheel_focus'],
      steer: [],
    },
    plate: { materials: ['number_tex'] },   // for og bag: viser spillerens plade (spec §5.11)
    hideTextures: [],
    paint: {
      material: 'body_paint',
      // 180SX'ens fabriksfarver (farvekoderne er tilnærmede sRGB-værdier)
      colors: [
        { name: 'Crystal White', color: 0xe9e8e2, metalness: 0.1, roughness: 0.3 },
        { name: 'Super Red', color: 0xa8141e, metalness: 0, roughness: 0.32 },
        { name: 'Black', color: 0x0c0c0e, metalness: 0.1, roughness: 0.28 },
        { name: 'Yellowish Silver', color: 0xb7b29f, metalness: 0.75, roughness: 0.32 },
        { name: 'Dark Blue Pearl', color: 0x1b2742, metalness: 0.5, roughness: 0.3 },
        { name: 'Dark Green Metallic', color: 0x22392f, metalness: 0.6, roughness: 0.3 },
      ],
    },
  },

  physics: {
    mass: 1200,
    cgHeight: 0.47,
    wheelbase: 2.475,
    frontAxleToCg: 1.114,          // 55 % af vægten på forakslen
    trackFront: 1.44,
    trackRear: 1.44,
    wheelRadius: 0.3125,
    wheelInertia: 0.95,            // 15" alufælg
    inertiaYaw: 1615,
    inertiaPitch: 1395,
    inertiaRoll: 390,
    suspension: {
      restLength: 0.32, maxTravel: 0.16,
      springFront: 41400, springRear: 38150,
      damperFront: 3660, damperRear: 3490,
      antiRollFront: 16700, antiRollRear: 10350,
    },
    tire: { mu: 1.0, muRearFactor: 0.97, B: 9, C: 1.45, E: 0.97, peakSlipAngleDeg: 7, peakSlipRatio: 0.1 },
    steering: { maxAngleDeg: 50, keyboardRate: 3.0, centerRate: 5.0 },
    engine: {
      idleRpm: 800, redlineRpm: 7000, inertia: 0.14,
      torqueCurve: [[1000, 105], [2000, 150], [3000, 205], [4000, 225], [5000, 218], [6000, 200], [6400, 192], [7000, 165]],
      frictionTorque: 18,
    },
    gearbox: {
      ratios: [3.321, 1.902, 1.308, 1.0, 0.838], reverse: 3.382, finalDrive: 4.083,
      efficiency: 0.9, shiftTime: 0.18, autoUpRpmFrac: 0.92, autoDownRpmFrac: 0.45,
    },
    clutch: { maxTorque: 360 },
    diff: { type: 'locked' },
    brakes: { maxTorque: 2700, frontBias: 0.65, handbrakeTorque: 2220 },
    aero: { cdA: 0.57, rollingResistance: 0.015 },
    collision: { length: 4.54, width: 1.69, circles: 4 },
  },
};
