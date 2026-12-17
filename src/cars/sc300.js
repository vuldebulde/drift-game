// Lexus SC300 (1993): model og fysik-data. Alt i meter, kilogram, newton og sekunder.
//
// Fysikken er SC300'eren med 2JZ-GE (3,0 R6, 225 hp ved 6.000 o/min, 298 Nm ved 4.800, rødt felt ca. 6.800) og den
// manuelle W58 (3,285 / 1,894 / 1,275 / 1,000 / 0,783, bak 3,768, træk 3,916).
// Mål: 4.850 × 1.795 × 1.350 mm, akselafstand 2.690 mm, ca. 1.560 kg, ca. 53 % på forakslen.
// Kilder: Lexus' SC-data (via en.wikipedia.org/wiki/Lexus_SC) og W58-gearkassens tabeller.
//
// Affjedring og bremser er Supraens skaleret efter vægt (1560/1510); inertimomenterne efter vægt og mål (længde,
// bredde og højde i anden). Dækkene: 215/60 R15, greb 1,0.
//
// Modellen (Lexyc16) har materialer med numre og er ikke i meter: akselafstanden mellem navene måles i spillet,
// og skalaen giver de rigtige 2,69 m. Sporvidden og dækkenes radius er modellens. De fire hjul ligger i ét mesh
// pr. materiale og deles op af wheelParts. Modellen har ingen nummerplade, så spillet sætter en på (mounts),
// målt med stråler mod modellen i spillet.

import { ENGINE_SOUNDS } from './engine-sounds.js';

const BASE = import.meta.env?.BASE_URL ?? '/';

export const SC300 = {
  id: 'sc300',
  name: 'Lexus SC300 (1993)',
  brand: 'Lexus',
  credit: '"Lexus SC300 1993" by Lexyc16 (CC BY 4.0)',   // vises i spillet: engelsk

  engineSound: ENGINE_SOUNDS.r6Turbo,   // 2JZ-GE: samme motor som Supraens, uden turbo

  model: {
    files: {
      high: `${BASE}assets/cars/sc300/sc300-high.glb`,
      light: `${BASE}assets/cars/sc300/sc300-light.glb`,
    },
    scale: 0.646,
    yawOffset: 0,                  // fronten peger allerede mod +z
    wheelNodes: { fl: 'WheelFL', fr: 'WheelFR', rl: 'WheelRL', rr: 'WheelRR' },
    nonRotatingSuffix: 'Caliper',
    wheelParts: {
      tire: 'Material.013',        // dækkene giver hjulenes placering
      spin: ['Material.013', 'Material.011', 'Material.012', 'Material.010', 'Material.009'],
      steer: [],
    },
    plate: {                       // ingen plade i modellen: spillet sætter en på (spec §5.11)
      mounts: [
        { x: 0, y: 0.44, z: 2.285, width: 0.33, height: 0.165 },
        { x: 0, y: 0.41, z: -2.515, width: 0.33, height: 0.165 },
      ],
    },
    glassMaterials: ['Material.005'],   // i modellen et hvidt spejl (metal 1, glat); bliver til tonet glas
    glassOpacity: 0.85,            // mørkt: modellen har ingen kabine bag ruderne
    hideTextures: [],
    paint: {
      material: 'Material.002',
      // SC'ens fabriksfarver (farvekoderne er tilnærmede sRGB-værdier)
      colors: [
        { name: 'Cabernet Pearl', color: 0x4a0a12, metalness: 0.5, roughness: 0.3 },
        { name: 'Diamond White Pearl', color: 0xeeede6, metalness: 0.2, roughness: 0.3 },
        { name: 'Black Onyx', color: 0x0a0a0c, metalness: 0.1, roughness: 0.28 },
        { name: 'Platinum Silver', color: 0xb4b7ba, metalness: 0.75, roughness: 0.32 },
        { name: 'Cashmere Beige', color: 0xb9a888, metalness: 0.6, roughness: 0.32 },
        { name: 'Hunter Green Pearl', color: 0x1c3326, metalness: 0.5, roughness: 0.3 },
      ],
    },
  },

  physics: {
    mass: 1560,
    cgHeight: 0.49,
    wheelbase: 2.69,
    frontAxleToCg: 1.264,          // 53 % af vægten på forakslen
    trackFront: 1.506,
    trackRear: 1.506,
    wheelRadius: 0.329,
    wheelInertia: 1.15,            // 15" alufælg
    inertiaYaw: 2390,
    inertiaPitch: 2080,
    inertiaRoll: 595,
    suspension: {
      restLength: 0.32, maxTravel: 0.16,
      springFront: 53700, springRear: 49600,
      damperFront: 4750, damperRear: 4550,
      antiRollFront: 21700, antiRollRear: 13400,
    },
    tire: { mu: 1.0, muRearFactor: 0.97, B: 9, C: 1.45, E: 0.97, peakSlipAngleDeg: 7, peakSlipRatio: 0.1 },
    steering: { maxAngleDeg: 50, keyboardRate: 3.0, centerRate: 5.0 },
    engine: {
      idleRpm: 700, redlineRpm: 6800, inertia: 0.2,
      torqueCurve: [[1000, 200], [2000, 245], [3000, 270], [4000, 288], [4800, 298], [5500, 288], [6000, 267], [6800, 225]],
      frictionTorque: 25,
    },
    gearbox: {
      ratios: [3.285, 1.894, 1.275, 1.0, 0.783], reverse: 3.768, finalDrive: 3.916,
      efficiency: 0.9, shiftTime: 0.18, autoUpRpmFrac: 0.92, autoDownRpmFrac: 0.45,
    },
    clutch: { maxTorque: 450 },
    diff: { type: 'locked' },
    brakes: { maxTorque: 3200, frontBias: 0.65, handbrakeTorque: 2600 },
    aero: { cdA: 0.62, rollingResistance: 0.015 },
    collision: { length: 4.85, width: 1.795, circles: 4 },
  },
};
