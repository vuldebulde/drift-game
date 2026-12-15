// Toyota Supra (A80, JZA80): model og fysik-data. Alt i meter, kilogram, newton og sekunder.
//
// Fysikken er den japanske RZ med 2JZ-GTE (twin-turbo R6, 280 PS ved 5.600 o/min, 432 Nm ved 3.600) og
// Getrag V160 6-trins (træk 3,266). Mål: 4.520 × 1.810 × 1.275 mm, akselafstand 2.550 mm, 1.510 kg.
// Kilder: auto-data.net (JZA80 280 hp) og V160-udvekslingerne fra Supra-fora.
// Sporvidden er modellens (1,56 m – dens hjul sidder lidt bredere end den rigtige bils 1,52 m), så
// dæksporene ligger præcis under de viste hjul.
//
// Modellen er "OBJ-sammenslået": alle fire dæk er ét mesh osv. – `wheelParts` siger, hvilke materialer
// der hører til hjulene, så split-wheels.js kan dele dem op. Akselafstanden i modellen er 7,958 enheder,
// så skala 0,3204 giver de rigtige 2,55 m (og længden bliver 4,55 m, højden 1,27 m).

import engineLoops from './sounds/supra-a80-engine.json';

const BASE = import.meta.env?.BASE_URL ?? '/';

export const SUPRA_A80 = {
  id: 'supra-a80',
  name: 'Toyota Supra (A80)',
  brand: 'Toyota',
  credit: '"Toyota Supra (A80) 1993" by Lexyc16 (CC BY-NC 4.0)',   // vises i spillet: engelsk

  // Motorlyden: løkker skåret af en rigtig Supra på rullebænk (scripts/engine-sound/supra-a80.config.js).
  engineSound: {
    url: `${BASE}assets/sounds/supra-a80/engine.wav`,
    credit: '"Import car revs on Chassis Dyno with Turbo" by editboy23 (CC0)',
    loops: engineLoops.loops,
  },

  model: {
    files: {
      high: `${BASE}assets/cars/supra-a80/supra-a80-high.glb`,
      light: `${BASE}assets/cars/supra-a80/supra-a80-light.glb`,
    },
    scale: 0.3204,
    yawOffset: 0,                  // fronten peger mod +z efter Sketchfabs z-op → y-op
    wheelNodes: { fl: 'WheelFL', fr: 'WheelFR', rl: 'WheelRL', rr: 'WheelRR' },
    nonRotatingSuffix: 'Caliper',
    wheelParts: {
      tire: 'rubber.002',          // dækkene giver hjulenes placering
      spin: ['rubber.002', 'wheel_metal.001', 'brake_disc', 'nothing.'],   // 'nothing.' = sort plade bag fælgen
      steer: ['brake_disc1'],      // bremsekaliberen
    },
    hideNodes: ['Object_2'],       // en løs flade et stykke under bilen
    plate: { materials: ['numberplate'] },   // for og bag: viser spillerens plade (spec §5.11)
    hideTextures: [],
    glassMaterials: ['glass'],      // ruderne; bliver til tonet glas uden transmission (load-car-model.js)
    paint: {
      material: 'carpaint',
      // Fabriksfarver fra A80'ens farveliste (farvekoderne er tilnærmede sRGB-værdier)
      colors: [
        { name: 'Super Red', color: 0xc0141c, metalness: 0, roughness: 0.32 },
        { name: 'Renaissance Red', color: 0x6e0f17, metalness: 0.5, roughness: 0.3 },
        { name: 'Black', color: 0x0b0b0d, metalness: 0.1, roughness: 0.28 },
        { name: 'Super White', color: 0xe9e9e4, metalness: 0, roughness: 0.3 },
        { name: 'Alpine Silver', color: 0xa7aaad, metalness: 0.75, roughness: 0.32 },
        { name: 'Baltic Blue', color: 0x284f9c, metalness: 0.55, roughness: 0.3 },
        { name: 'Royal Sapphire', color: 0x142046, metalness: 0.5, roughness: 0.3 },
      ],
    },
  },

  physics: {
    mass: 1510,
    cgHeight: 0.47,
    wheelbase: 2.55,
    frontAxleToCg: 1.20,           // 53 % af vægten på forakslen
    trackFront: 1.56,
    trackRear: 1.56,
    wheelRadius: 0.333,            // modellens dæk (den rigtige bils 235/45 R17 ≈ 0,32 m)
    wheelInertia: 1.3,
    inertiaYaw: 2050,
    inertiaPitch: 1750,
    inertiaRoll: 560,
    suspension: {
      restLength: 0.32, maxTravel: 0.16,
      springFront: 52000, springRear: 48000,
      damperFront: 4600, damperRear: 4400,
      antiRollFront: 21000, antiRollRear: 13000,
    },
    tire: { mu: 1.05, muRearFactor: 0.97, B: 9, C: 1.45, E: 0.97, peakSlipAngleDeg: 7, peakSlipRatio: 0.1 },
    steering: { maxAngleDeg: 52, keyboardRate: 3.0, centerRate: 5.0 },
    engine: {
      idleRpm: 800, redlineRpm: 6800, inertia: 0.22,
      torqueCurve: [[1000, 220], [2000, 310], [3000, 410], [3600, 432], [4500, 420], [5600, 352], [6200, 310], [6800, 280]],
      frictionTorque: 28,
    },
    gearbox: {
      ratios: [3.827, 2.360, 1.685, 1.312, 1.0, 0.793], reverse: 3.28, finalDrive: 3.266,
      efficiency: 0.9, shiftTime: 0.18, autoUpRpmFrac: 0.92, autoDownRpmFrac: 0.45,
    },
    clutch: { maxTorque: 620 },
    diff: { type: 'locked' },
    brakes: { maxTorque: 3400, frontBias: 0.65, handbrakeTorque: 2800 },
    aero: { cdA: 0.6, rollingResistance: 0.015 },
    collision: { length: 4.52, width: 1.81, circles: 4 },
  },
};
