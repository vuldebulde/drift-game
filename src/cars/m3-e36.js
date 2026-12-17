// BMW M3 (E36): model og fysik-data. Alt i meter, kilogram, newton og sekunder.
//
// Fysikken er den europæiske M3 med S50B30 (3,0 R6, 286 PS ved 7.000 o/min, 320 Nm ved 3.600, rødt felt ca. 7.250)
// og Getrag-femgearskassen (4,20 / 2,49 / 1,66 / 1,24 / 1,00, bak 3,83, træk 3,15).
// Mål: 4.433 × 1.710 × 1.335 mm, akselafstand 2.700 mm, ca. 1.460 kg, ca. 51 % på forakslen.
// Kilder: BMW's data for E36 M3 (via en.wikipedia.org/wiki/BMW_M3#E36) og gearkassens tabeller.
//
// Affjedring, bremser og inertimomenter er E30'ens skaleret efter vægt (1460/1200) og mål. Dækkene: 235/40 R17,
// greb 1,05 som i kataloget.
//
// Modellen (Martin Trafas) har ingen hjulnoder: de fire hjul ligger i ét mesh pr. materiale og deles op af
// wheelParts. Akselafstanden måles i spillet, og skalaen giver de rigtige 2,70 m; sporvidden og dækkenes radius
// er modellens. Modellen har en jordplade ('Scene'), som skjules. Pladernes materiale bruges også til BMW-logoerne,
// så spillets plader lægges ovenpå (mounts), målt på modellens plader i spillet.

import { ENGINE_SOUNDS } from './engine-sounds.js';

const BASE = import.meta.env?.BASE_URL ?? '/';

export const M3_E36 = {
  id: 'm3-e36',
  name: 'BMW M3 (E36)',
  brand: 'BMW',
  credit: '"BMW E36 M3" by Martin Trafas (CC BY 4.0)',   // vises i spillet: engelsk

  engineSound: ENGINE_SOUNDS.r6Turbo,   // nærmeste type: R6 (S50)

  model: {
    files: {
      high: `${BASE}assets/cars/m3-e36/m3-e36-high.glb`,
      light: `${BASE}assets/cars/m3-e36/m3-e36-light.glb`,
    },
    scale: 0.1939,
    yawOffset: 0,                  // fronten peger allerede mod +z
    wheelNodes: { fl: 'WheelFL', fr: 'WheelFR', rl: 'WheelRL', rr: 'WheelRR' },
    nonRotatingSuffix: 'Caliper',
    hideNodes: ['Object_18'],      // jordpladen ('Scene')
    wheelParts: {
      tire: 'Tire.001',            // dækkene giver hjulenes placering
      spin: ['Tire.001', 'MainColor.001', 'SeconadryColor.001', 'Textures.001'],
      steer: [],
    },
    plate: {                       // modellens plader deler materiale med BMW-logoerne: spillets plader ligger ovenpå
      mounts: [
        // målt på modellens egne plader (tests/cars/plate-cover.test.js): dækker dem helt og ligger lige foran
        { x: 0.546, y: 0.322, z: 1.983, width: 0.28, height: 0.15, yaw: 15.8, tilt: 5.1 },   // forskudt og drejet i kofangeren
        { x: -0.005, y: 0.738, z: -2.249, width: 0.27, height: 0.13, tilt: 12.2 },
      ],
    },
    glassMaterials: ['Windows'],
    hideTextures: [],
    paint: {
      material: 'CarPaint',
      // E36 M3'ens fabriksfarver (farvekoderne er tilnærmede sRGB-værdier)
      colors: [
        { name: 'Estoril Blue', color: 0x1f3580, metalness: 0.6, roughness: 0.3 },
        { name: 'Dakar Yellow', color: 0xf0c419, metalness: 0.1, roughness: 0.32 },
        { name: 'Imola Red', color: 0xb0121c, metalness: 0.1, roughness: 0.32 },
        { name: 'Alpine White', color: 0xefefea, metalness: 0.1, roughness: 0.32 },
        { name: 'Cosmos Black', color: 0x0d0d10, metalness: 0.5, roughness: 0.28 },
        { name: 'Arctic Silver', color: 0xb3b6b8, metalness: 0.75, roughness: 0.32 },
      ],
    },
  },

  physics: {
    mass: 1460,
    cgHeight: 0.48,
    wheelbase: 2.70,
    frontAxleToCg: 1.323,          // 51 % af vægten på forakslen
    trackFront: 1.420,
    trackRear: 1.452,
    wheelRadius: 0.324,
    wheelInertia: 1.1,             // 17" fælg
    inertiaYaw: 1890,
    inertiaPitch: 1640,
    inertiaRoll: 500,
    suspension: {
      restLength: 0.32, maxTravel: 0.16,
      springFront: 50400, springRear: 46400,
      damperFront: 4450, damperRear: 4250,
      antiRollFront: 20300, antiRollRear: 12600,
    },
    tire: { mu: 1.05, muRearFactor: 0.97, B: 9, C: 1.45, E: 0.97, peakSlipAngleDeg: 7, peakSlipRatio: 0.1 },
    steering: { maxAngleDeg: 50, keyboardRate: 3.0, centerRate: 5.0 },
    engine: {
      idleRpm: 850, redlineRpm: 7250, inertia: 0.15,
      torqueCurve: [[1000, 215], [2000, 265], [3000, 305], [3600, 320], [4500, 316], [5500, 306], [6500, 296], [7000, 287], [7250, 272]],
      frictionTorque: 22,
    },
    gearbox: {
      ratios: [4.20, 2.49, 1.66, 1.24, 1.0], reverse: 3.83, finalDrive: 3.15,
      efficiency: 0.9, shiftTime: 0.18, autoUpRpmFrac: 0.92, autoDownRpmFrac: 0.45,
    },
    clutch: { maxTorque: 420 },
    diff: { type: 'locked' },
    brakes: { maxTorque: 3300, frontBias: 0.65, handbrakeTorque: 2700 },
    aero: { cdA: 0.62, rollingResistance: 0.015 },
    collision: { length: 4.433, width: 1.71, circles: 4 },
  },
};
