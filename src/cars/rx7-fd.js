// Mazda RX-7 (FD, 280 PS): model og fysik-data. Alt i meter, kilogram, newton og sekunder.
//
// Fysikken er FD'en med 13B-REW i 280 PS-udgaven (wankel med to turboer i rækkefølge, 280 PS ved 6.500 o/min,
// 314 Nm ved 5.000, rødt felt ca. 8.000) og 5-trins (3,483 / 2,015 / 1,391 / 1,000 / 0,719, bak 3,288, træk 4,10).
// Mål: 4.295 × 1.760 × 1.230 mm, akselafstand 2.425 mm, ca. 1.280 kg, ca. 50 % på forakslen.
// Kilder: Mazdas FD-data (via en.wikipedia.org/wiki/Mazda_RX-7) og 13B-REW-gearkassens tabeller.
//
// Affjedring og bremser er S14'erens skaleret efter vægt (1280/1250), lidt større bremser; inertimomenterne er
// skaleret efter vægt og mål. Dækkene: 225/50 R16, greb 1,05 (katalogets).
//
// Modellen (Lexyc16) har materialer med numre og er ikke i meter: akselafstanden mellem navene måles i spillet,
// og skalaen giver de rigtige 2,425 m. Sporvidden og dækkenes radius er modellens. Modellen har ingen
// nummerplade, så spillet sætter en på (mounts): foran i luftindtaget og bag under kofangerens kant, målt med
// stråler mod modellen i spillet.

import { ENGINE_SOUNDS } from './engine-sounds.js';

const BASE = import.meta.env?.BASE_URL ?? '/';

export const RX7_FD = {
  id: 'rx7-fd',
  name: 'Mazda RX-7 (FD)',
  brand: 'Mazda',
  credit: '"Mazda RX-7 FD" by Lexyc16 (CC BY 4.0)',   // vises i spillet: engelsk

  engineSound: ENGINE_SOUNDS.r4Turbo,   // nærmeste type: der findes endnu ingen wankel-optagelse med tilladt licens

  model: {
    files: {
      high: `${BASE}assets/cars/rx7-fd/rx7-fd-high.glb`,
      light: `${BASE}assets/cars/rx7-fd/rx7-fd-light.glb`,
    },
    scale: 1.4776,
    yawOffset: 0,                  // fronten peger allerede mod +z
    wheelNodes: { fl: 'WheelFL', fr: 'WheelFR', rl: 'WheelRL', rr: 'WheelRR' },
    nonRotatingSuffix: 'Caliper',
    wheelParts: {
      tire: 'Material.011',        // dækkene giver hjulenes placering
      spin: ['Material.011', 'Material.014', 'Material.015'],
      steer: [],
    },
    plate: {                       // ingen plade i modellen: spillet sætter en på (spec §5.11)
      mounts: [
        { x: 0, y: 0.33, z: 2.02, width: 0.33, height: 0.165 },      // foran luftindtaget (bagvæg z 1,90)
        { x: 0, y: 0.41, z: -2.155, width: 0.33, height: 0.165 },    // under kofangerens kant (flade z −2,12 … −2,15)
      ],
    },
    hideTextures: [],
    paint: {
      material: 'Material.007',
      // FD'ens fabriksfarver (farvekoderne er tilnærmede sRGB-værdier)
      colors: [
        { name: 'Competition Yellow Mica', color: 0xf2b705, metalness: 0.3, roughness: 0.3 },
        { name: 'Vintage Red', color: 0xa3121b, metalness: 0, roughness: 0.32 },
        { name: 'Chaste White', color: 0xeeeee9, metalness: 0.1, roughness: 0.3 },
        { name: 'Brilliant Black', color: 0x0b0b0d, metalness: 0.1, roughness: 0.28 },
        { name: 'Montego Blue Mica', color: 0x1d3f7a, metalness: 0.5, roughness: 0.3 },
        { name: 'Silver Stone', color: 0xa9adb2, metalness: 0.75, roughness: 0.32 },
      ],
    },
  },

  physics: {
    mass: 1280,
    cgHeight: 0.45,
    wheelbase: 2.425,
    frontAxleToCg: 1.212,          // 50 % af vægten på forakslen
    trackFront: 1.45,
    trackRear: 1.45,
    wheelRadius: 0.324,
    wheelInertia: 1.05,            // 16" alufælg
    inertiaYaw: 1565,
    inertiaPitch: 1330,
    inertiaRoll: 425,
    suspension: {
      restLength: 0.32, maxTravel: 0.16,
      springFront: 44000, springRear: 40650,
      damperFront: 3900, damperRear: 3730,
      antiRollFront: 17800, antiRollRear: 11050,
    },
    tire: { mu: 1.05, muRearFactor: 0.97, B: 9, C: 1.45, E: 0.97, peakSlipAngleDeg: 7, peakSlipRatio: 0.1 },
    steering: { maxAngleDeg: 50, keyboardRate: 3.0, centerRate: 5.0 },
    engine: {
      idleRpm: 800, redlineRpm: 8000, inertia: 0.12,
      torqueCurve: [[1000, 150], [2000, 230], [3000, 285], [4000, 300], [5000, 314], [6000, 310], [6500, 302], [7000, 280], [8000, 230]],
      frictionTorque: 20,
    },
    gearbox: {
      ratios: [3.483, 2.015, 1.391, 1.0, 0.719], reverse: 3.288, finalDrive: 4.1,
      efficiency: 0.9, shiftTime: 0.18, autoUpRpmFrac: 0.92, autoDownRpmFrac: 0.45,
    },
    clutch: { maxTorque: 450 },
    diff: { type: 'locked' },
    brakes: { maxTorque: 2950, frontBias: 0.65, handbrakeTorque: 2400 },
    aero: { cdA: 0.53, rollingResistance: 0.015 },
    collision: { length: 4.295, width: 1.76, circles: 4 },
  },
};
