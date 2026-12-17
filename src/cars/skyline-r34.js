// Nissan Skyline GT-R (R34): model og fysik-data. Alt i meter, kilogram, newton og sekunder.
//
// Fysikken er GT-R'en med RB26DETT (2,6 R6 twin-turbo, 280 PS ved 6.800 o/min, 392 Nm ved 4.400, rødt felt ca.
// 8.000) og Getrags sekstrins (3,827 / 2,360 / 1,685 / 1,312 / 1,000 / 0,793, bak 3,28, træk 3,545).
// Mål: 4.600 × 1.785 × 1.360 mm, akselafstand 2.665 mm, ca. 1.560 kg, ca. 55 % på forakslen.
// Kilder: Nissans data for BNR34 (via en.wikipedia.org/wiki/Nissan_Skyline_GT-R#R34) og Getrag-kassens tabeller.
//
// Firehjulstræk som ATTESA E-TS (physics/awd.js): baghjulene trækker, og op til 50 % går frem, når baghjulene
// glider (fullAtSlip 0,1 = fuld deling ved 10 % overfart). Koblingen slipper forhjulene, jo større sideværts G
// (helt ved 0,3 g): ellers trækker forhjulene bilen lige, og den kan ikke drifte (assist-testene på High).
// Drift-hjælpen er den samme som de andre bilers.
//
// Affjedring og bremser er Supraens skaleret efter vægt (1560/1510); inertimomenterne efter vægt og mål.
// Dækkene: 245/40 R18, greb 1,1 som i kataloget.
//
// Modellen (Lexyc16) har materialer med numre og ingen hjulnoder: dækkene (Material.010), fælgene (.012) og
// fælgenes sorte inderside (.003, kun de dele, der ligger inde i hjulet) deles op af wheelParts. Akselafstanden
// måles i spillet, og skalaen giver de rigtige 2,665 m; sporvidden og dækkenes radius er modellens. Modellen har
// ingen nummerplade, så spillet sætter en på (mounts), målt med stråler mod modellen i spillet.

import { ENGINE_SOUNDS } from './engine-sounds.js';
import { AWD_STANDARD } from '../physics/awd.js';

const BASE = import.meta.env?.BASE_URL ?? '/';

export const SKYLINE_R34 = {
  id: 'skyline-r34',
  name: 'Nissan Skyline GT-R (R34)',
  brand: 'Nissan',
  credit: '"Nissan Skyline R34 GT-R" by Lexyc16 (CC BY 4.0)',   // vises i spillet: engelsk

  engineSound: ENGINE_SOUNDS.r6Turbo,

  model: {
    files: {
      high: `${BASE}assets/cars/skyline-r34/skyline-r34-high.glb`,
      light: `${BASE}assets/cars/skyline-r34/skyline-r34-light.glb`,
    },
    scale: 1.380,
    yawOffset: 0,                  // fronten peger allerede mod +z
    wheelNodes: { fl: 'WheelFL', fr: 'WheelFR', rl: 'WheelRL', rr: 'WheelRR' },
    nonRotatingSuffix: 'Caliper',
    wheelParts: {
      tire: 'Material.010',        // dækkene giver hjulenes placering
      spin: ['Material.010', 'Material.012', 'Material.003'],
      steer: [],
    },
    plate: {                       // ingen plade i modellen: spillet sætter en på (spec §5.11)
      mounts: [
        { x: 0, y: 0.49, z: 2.132, width: 0.33, height: 0.165 },    // på kofangerens tværbjælke foran luftindtaget
        { x: 0, y: 0.48, z: -2.431, width: 0.33, height: 0.165 },   // i fordybningen i bagkofangeren
      ],
    },
    glassMaterials: ['Material.006'],
    glassOpacity: 0.6,
    materialTweaks: { 'Material.009': { side: 0 } },   // baglygterne kun forfra: ellers lyser deres bagside gennem kabinen
    hideTextures: [],
    paint: {
      material: 'Material.001',
      // R34 GT-R'ens fabriksfarver (farvekoderne er tilnærmede sRGB-værdier)
      colors: [
        { name: 'Bayside Blue', color: 0x0b49b8, metalness: 0.5, roughness: 0.3 },
        { name: 'White Pearl', color: 0xeeeee8, metalness: 0.2, roughness: 0.3 },
        { name: 'Black Pearl', color: 0x0b0b0e, metalness: 0.5, roughness: 0.28 },
        { name: 'Sonic Silver', color: 0xb8bbbe, metalness: 0.75, roughness: 0.32 },
        { name: 'Athlete Silver', color: 0x8d9196, metalness: 0.75, roughness: 0.32 },
        { name: 'Active Red', color: 0xb3121d, metalness: 0.1, roughness: 0.32 },
      ],
    },
  },

  physics: {
    mass: 1560,
    cgHeight: 0.48,
    wheelbase: 2.665,
    frontAxleToCg: 1.2,            // 55 % af vægten på forakslen
    trackFront: 1.421,
    trackRear: 1.421,
    wheelRadius: 0.324,
    wheelInertia: 1.3,             // 18" fælg
    inertiaYaw: 2180,
    inertiaPitch: 1890,
    inertiaRoll: 595,
    suspension: {
      restLength: 0.32, maxTravel: 0.16,
      springFront: 53700, springRear: 49600,
      damperFront: 4750, damperRear: 4550,
      antiRollFront: 21700, antiRollRear: 13400,
    },
    tire: { mu: 1.1, muRearFactor: 0.97, B: 9, C: 1.45, E: 0.97, peakSlipAngleDeg: 7, peakSlipRatio: 0.1 },
    steering: { maxAngleDeg: 50, keyboardRate: 3.0, centerRate: 5.0 },
    engine: {
      idleRpm: 900, redlineRpm: 8000, inertia: 0.2,
      torqueCurve: [[1000, 200], [2000, 270], [3000, 345], [4000, 385], [4400, 392], [5000, 378], [5600, 345],
        [6200, 318], [6800, 295], [7500, 262], [8000, 235]],
      frictionTorque: 28,
    },
    gearbox: {
      ratios: [3.827, 2.360, 1.685, 1.312, 1.0, 0.793], reverse: 3.28, finalDrive: 3.545,
      efficiency: 0.9, shiftTime: 0.18, autoUpRpmFrac: 0.92, autoDownRpmFrac: 0.45,
    },
    clutch: { maxTorque: 600 },
    diff: { type: 'locked' },
    awd: { ...AWD_STANDARD },
    brakes: { maxTorque: 3500, frontBias: 0.65, handbrakeTorque: 2700 },
    aero: { cdA: 0.62, rollingResistance: 0.015 },
    collision: { length: 4.6, width: 1.785, circles: 4 },
  },
};
