// Toyota Chaser Tourer V (JZX100): model og fysik-data. Alt i meter, kilogram, newton og sekunder.
//
// Fysikken er Tourer V'en med 1JZ-GTE VVT-i (2,5 R6 turbo, 280 PS ved 6.200 o/min, 378 Nm ved 2.400, rødt felt
// ca. 7.000) og den manuelle R154 (3,251 / 1,955 / 1,310 / 1,000 / 0,753, bak 3,180, træk 3,909).
// Mål: 4.715 × 1.755 × 1.390 mm, akselafstand 2.730 mm, ca. 1.510 kg, ca. 53 % på forakslen.
// Kilder: Toyotas data for JZX100 (via en.wikipedia.org/wiki/Toyota_Chaser) og R154-gearkassens tabeller.
//
// Affjedring og bremser er Supraens (samme vægt); inertimomenterne Supraens skaleret efter mål (den er længere og
// højere). Dækkene: 205/55 R16, greb 1,0. Kataloget tilbyder også firehjulstræk som tuning (2e); standard er
// baghjulstræk, så bilen har ingen `awd`.
//
// Modellen (GT Cars: Hyperspeed) ligger et stykke fra origo, har materialer med Meshes…-navne og ingen
// hjulnoder: dækkene ('Part2Mtl') og fælgene deles op af wheelParts. Akselafstanden måles i spillet, og skalaen
// giver de rigtige 2,73 m; sporvidden og dækkenes radius er modellens. Modellen har ingen nummerplade, så
// spillet sætter en på (mounts), målt med stråler mod modellen i spillet.

const BASE = import.meta.env?.BASE_URL ?? '/';

export const CHASER_JZX100 = {
  id: 'chaser-jzx100',
  name: 'Toyota Chaser Tourer V (JZX100)',
  brand: 'Toyota',
  credit: '"Toyota Chaser Tourer V (JZX100)" by GT Cars: Hyperspeed (CC BY 4.0)',   // vises i spillet: engelsk

  engineSound: null,               // syntesen, indtil 2d giver en optagelse af en R6 med turbo

  model: {
    files: {
      high: `${BASE}assets/cars/chaser-jzx100/chaser-jzx100-high.glb`,
      light: `${BASE}assets/cars/chaser-jzx100/chaser-jzx100-light.glb`,
    },
    scale: 0.2315,
    yawOffset: 0,                  // fronten peger allerede mod +z
    wheelNodes: { fl: 'WheelFL', fr: 'WheelFR', rl: 'WheelRL', rr: 'WheelRR' },
    nonRotatingSuffix: 'Caliper',
    wheelParts: {
      tire: 'Part2Mtl',            // dækkene giver hjulenes placering (materialet har også et par løse sorte stykker)
      spin: ['Part2Mtl', 'Meshesrim1Mtl'],
      steer: [],
    },
    plate: {                       // ingen plade i modellen: spillet sætter en på (spec §5.11)
      mounts: [
        { x: 0, y: 0.40, z: 2.077, width: 0.32, height: 0.15 },
        { x: 0, y: 0.75, z: -2.484, width: 0.32, height: 0.15 },   // i lommen på bagklappen mellem lygterne
      ],
    },
    glassMaterials: ['Mesheswhindowxz1Mtl'],
    hideTextures: [],
    paint: {
      material: 'Meshesdoor1Mtl',
      // JZX100'ens fabriksfarver (farvekoderne er tilnærmede sRGB-værdier)
      colors: [
        { name: 'Super White II', color: 0xefefeb, metalness: 0.1, roughness: 0.32 },
        { name: 'Silver Metallic', color: 0xb6b9bc, metalness: 0.75, roughness: 0.32 },
        { name: 'Black', color: 0x0c0c0e, metalness: 0.1, roughness: 0.28 },
        { name: 'Dark Blue Mica', color: 0x1b2540, metalness: 0.5, roughness: 0.3 },
        { name: 'Grey Metallic', color: 0x5b5f63, metalness: 0.7, roughness: 0.32 },
        { name: 'Dark Red Mica', color: 0x4f0f16, metalness: 0.5, roughness: 0.3 },
      ],
    },
  },

  physics: {
    mass: 1510,
    cgHeight: 0.50,
    wheelbase: 2.73,
    frontAxleToCg: 1.283,          // 53 % af vægten på forakslen
    trackFront: 1.505,
    trackRear: 1.540,
    wheelRadius: 0.322,
    wheelInertia: 1.15,            // 16" alufælg
    inertiaYaw: 2190,
    inertiaPitch: 1920,
    inertiaRoll: 570,
    suspension: {
      restLength: 0.32, maxTravel: 0.16,
      springFront: 52000, springRear: 48000,
      damperFront: 4600, damperRear: 4400,
      antiRollFront: 21000, antiRollRear: 13000,
    },
    tire: { mu: 1.0, muRearFactor: 0.97, B: 9, C: 1.45, E: 0.97, peakSlipAngleDeg: 7, peakSlipRatio: 0.1 },
    steering: { maxAngleDeg: 50, keyboardRate: 3.0, centerRate: 5.0 },
    engine: {
      idleRpm: 750, redlineRpm: 7000, inertia: 0.2,
      torqueCurve: [[1000, 250], [2000, 350], [2400, 378], [3500, 378], [4500, 365], [5500, 345], [6200, 318], [7000, 270]],
      frictionTorque: 26,
    },
    gearbox: {
      ratios: [3.251, 1.955, 1.310, 1.0, 0.753], reverse: 3.18, finalDrive: 3.909,
      efficiency: 0.9, shiftTime: 0.18, autoUpRpmFrac: 0.92, autoDownRpmFrac: 0.45,
    },
    clutch: { maxTorque: 560 },
    diff: { type: 'locked' },
    brakes: { maxTorque: 3300, frontBias: 0.65, handbrakeTorque: 2700 },
    aero: { cdA: 0.65, rollingResistance: 0.015 },
    collision: { length: 4.715, width: 1.755, circles: 4 },
  },
};
