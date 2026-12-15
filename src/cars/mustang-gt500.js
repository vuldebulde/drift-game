// Ford Mustang Shelby GT500 (2020): model og fysik-data. Alt i meter, kilogram, newton og sekunder.
//
// Fysikken er 2020-årgangen med 5,2 V8 med kompressor (760 hk ved 7.300 o/min, 847 Nm ved 5.000, rødt felt ca.
// 7.500) og Tremecs syvtrins dobbeltkobling (3,36 / 2,07 / 1,50 / 1,16 / 0,86 / 0,68 / 0,58, træk 3,73, hurtige
// skift). Mål: 4.818 × 1.916 × 1.380 mm, akselafstand 2.720 mm, ca. 1.890 kg, ca. 57 % på forakslen.
// Kilder: Fords data for 2020 Shelby GT500 (via en.wikipedia.org/wiki/Shelby_Mustang) og gearkassens tabeller.
//
// Affjedring og bremser er Supraens skaleret efter vægt (1890/1510); inertimomenterne efter vægt og mål.
// Dækkene: 265/35 R20 foran og 315/30 R20 bag, greb 1,1 som i kataloget.
//
// Modellen (Jiaxing) har en rig, men dens hjulnoder drejer om punkter op til 2,3 m fra hjulene. Hjulene findes derfor
// ud fra dækkene og deles op af wheelParts (som SC300); bremserne ('brake') styrer med uden at rotere.
// Modellen har ingen nummerplade, så spillet sætter en på (mounts), målt med stråler mod modellen i spillet.

const BASE = import.meta.env?.BASE_URL ?? '/';

export const MUSTANG_GT500 = {
  id: 'mustang-gt500',
  name: 'Ford Mustang Shelby GT500',
  brand: 'Ford',
  credit: '"Ford Mustang Shelby GT500" by Jiaxing (CC BY 4.0)',   // vises i spillet: engelsk

  engineSound: null,               // syntesen, indtil 2d giver en optagelse af en V8 med kompressor

  model: {
    files: {
      high: `${BASE}assets/cars/mustang-gt500/mustang-gt500-high.glb`,
      light: `${BASE}assets/cars/mustang-gt500/mustang-gt500-light.glb`,
    },
    scale: 0.993,
    yawOffset: 0,                  // fronten peger allerede mod +z
    wheelNodes: { fl: 'WheelFL', fr: 'WheelFR', rl: 'WheelRL', rr: 'WheelRR' },
    nonRotatingSuffix: 'Caliper',
    wheelParts: {                  // riggens hjulnoder drejer om forkerte punkter: hjulene findes ud fra dækkene
      tire: 'tire',
      spin: ['tire', 'lambert1', 'plate', 'glossblack'],   // kun de dele, der ligger inde i hjulene, flyttes
      steer: ['brake'],
    },
    plate: {                       // ingen plade i modellen: spillet sætter en på (spec §5.11)
      mounts: [
        { x: 0, y: 0.46, z: 2.078, width: 0.305, height: 0.152 },              // midt på den nederste grill
        { x: 0, y: 0.585, z: -2.593, width: 0.305, height: 0.152, tilt: 16 },  // i kofangerens skrå fordybning
      ],
    },
    glassMaterials: ['tinted_glass'],
    hideTextures: [],
    paint: {
      material: 'carpaint',
      // GT500'ens fabriksfarver (farvekoderne er tilnærmede sRGB-værdier)
      colors: [
        { name: 'Ford Performance Blue', color: 0x0d3f8f, metalness: 0.5, roughness: 0.3 },
        { name: 'Twister Orange', color: 0xd9500f, metalness: 0.5, roughness: 0.3 },
        { name: 'Shadow Black', color: 0x0b0b0d, metalness: 0.5, roughness: 0.28 },
        { name: 'Oxford White', color: 0xeeeeea, metalness: 0.1, roughness: 0.32 },
        { name: 'Race Red', color: 0xb5121b, metalness: 0.1, roughness: 0.32 },
        { name: 'Iconic Silver', color: 0xb6b9bc, metalness: 0.75, roughness: 0.32 },
      ],
    },
  },

  physics: {
    mass: 1890,
    cgHeight: 0.48,
    wheelbase: 2.72,
    frontAxleToCg: 1.17,           // 57 % af vægten på forakslen
    trackFront: 1.664,             // målt på modellen i spillet
    trackRear: 1.606,
    wheelRadius: 0.35,
    wheelInertia: 1.6,             // 20" fælg
    inertiaYaw: 2910,
    inertiaPitch: 2490,
    inertiaRoll: 795,
    suspension: {
      restLength: 0.32, maxTravel: 0.16,
      springFront: 65100, springRear: 60100,
      damperFront: 5760, damperRear: 5510,
      antiRollFront: 26300, antiRollRear: 16300,
    },
    tire: { mu: 1.1, muRearFactor: 0.97, B: 9, C: 1.45, E: 0.97, peakSlipAngleDeg: 7, peakSlipRatio: 0.1 },
    steering: { maxAngleDeg: 48, keyboardRate: 3.0, centerRate: 5.0 },
    engine: {
      idleRpm: 750, redlineRpm: 7500, inertia: 0.25,
      torqueCurve: [[1000, 450], [2000, 620], [3000, 760], [4000, 830], [5000, 847], [6000, 820], [7000, 770],
        [7300, 742], [7500, 700]],
      frictionTorque: 35,
    },
    gearbox: {
      ratios: [3.36, 2.07, 1.50, 1.16, 0.86, 0.68, 0.58], reverse: 3.05, finalDrive: 3.73,
      efficiency: 0.9, shiftTime: 0.1, autoUpRpmFrac: 0.92, autoDownRpmFrac: 0.45,
    },
    clutch: { maxTorque: 1100 },
    diff: { type: 'locked' },
    brakes: { maxTorque: 4500, frontBias: 0.65, handbrakeTorque: 3300 },
    aero: { cdA: 0.75, rollingResistance: 0.015 },
    collision: { length: 4.818, width: 1.916, circles: 4 },
  },
};
