// Mazda MX-5 (NA, 1,6): model og fysik-data. Alt i meter, kilogram, newton og sekunder.
//
// Fysikken er den første MX-5 med B6ZE (1,6 R4, 120 PS ved 6.500 o/min, 136 Nm ved 5.500, rødt felt ca. 7.000)
// og 5-trins (3,136 / 1,888 / 1,330 / 1,000 / 0,814, bak 3,758, træk 4,30).
// Mål: 3.970 × 1.675 × 1.235 mm, akselafstand 2.265 mm, ca. 950 kg, ca. 52 % på forakslen.
// Kilder: Mazdas NA-data (via en.wikipedia.org/wiki/Mazda_MX-5_(NA)) og B6ZE-gearkassens tabeller.
//
// Affjedring, bremser og inertimomenter er AE86'ens skaleret efter vægt (950/940) og mål (længde og bredde i
// anden): de to er lige lette og lige svage, og drift-hjælpens ekstra hjælp til svage biler tager dem begge.
// Dækkene: 185/60 R14, greb 0,95 (katalogets).
//
// Modellen (Lexyc16) har materialer med numre og er ikke i meter: akselafstanden mellem navene måles i spillet,
// og skalaen giver de rigtige 2,265 m. Sporvidden og dækkenes radius er modellens. Modellen har ingen
// nummerplade, så spillet sætter en på (mounts): på forkofangeren og i fordybningen bag, målt i spillet.

const BASE = import.meta.env?.BASE_URL ?? '/';

export const MX5_NA = {
  id: 'mx5-na',
  name: 'Mazda MX-5 (NA)',
  brand: 'Mazda',
  credit: '"Mazda Miata MX-5 NA" by Lexyc16 (CC BY 4.0)',   // vises i spillet: engelsk

  engineSound: null,               // syntesen, indtil 2d giver en optagelse af en R4

  model: {
    files: {
      high: `${BASE}assets/cars/mx5-na/mx5-na-high.glb`,
      light: `${BASE}assets/cars/mx5-na/mx5-na-light.glb`,
    },
    scale: 0.01459,
    yawOffset: 0,                  // fronten peger allerede mod +z
    wheelNodes: { fl: 'WheelFL', fr: 'WheelFR', rl: 'WheelRL', rr: 'WheelRR' },
    nonRotatingSuffix: 'Caliper',
    wheelParts: {
      tire: 'Material.014',        // dækkene giver hjulenes placering
      spin: ['Material.014', 'Material.015', 'Material.017'],
      steer: [],
    },
    plate: {                       // ingen plade i modellen: spillet sætter en på (spec §5.11)
      mounts: [
        { x: 0, y: 0.45, z: 1.875, width: 0.33, height: 0.165 },     // foran kofangerens næse (z 1,867)
        { x: 0, y: 0.615, z: -1.932, width: 0.33, height: 0.165 },   // i fordybningen bag (z −1,90 … −1,925)
      ],
    },
    hideTextures: [],
    glassMaterials: ['Material.010', 'Material.004'],
    paint: {
      material: 'Material.002',
      // NA'ens fabriksfarver (farvekoderne er tilnærmede sRGB-værdier)
      colors: [
        { name: 'Classic Red', color: 0xb1121b, metalness: 0, roughness: 0.32 },
        { name: 'Crystal White', color: 0xedece6, metalness: 0.1, roughness: 0.3 },
        { name: 'Mariner Blue', color: 0x1c4f9c, metalness: 0, roughness: 0.32 },
        { name: 'Brilliant Black', color: 0x0b0b0c, metalness: 0.1, roughness: 0.28 },
        { name: 'Silver Stone', color: 0xa9adb1, metalness: 0.75, roughness: 0.32 },
        { name: 'British Racing Green', color: 0x163a29, metalness: 0.5, roughness: 0.3 },
      ],
    },
  },

  physics: {
    mass: 950,
    cgHeight: 0.46,
    wheelbase: 2.265,
    frontAxleToCg: 1.087,          // 52 % af vægten på forakslen
    trackFront: 1.411,
    trackRear: 1.411,
    wheelRadius: 0.2924,
    wheelInertia: 0.85,            // 14" alufælg
    inertiaYaw: 1015,
    inertiaPitch: 845,
    inertiaRoll: 285,
    suspension: {
      restLength: 0.32, maxTravel: 0.16,
      springFront: 32300, springRear: 30300,
      damperFront: 2880, damperRear: 2760,
      antiRollFront: 13100, antiRollRear: 8200,
    },
    tire: { mu: 0.95, muRearFactor: 0.97, B: 9, C: 1.45, E: 0.97, peakSlipAngleDeg: 7, peakSlipRatio: 0.1 },
    steering: { maxAngleDeg: 50, keyboardRate: 3.0, centerRate: 5.0 },
    engine: {
      idleRpm: 850, redlineRpm: 7000, inertia: 0.11,
      torqueCurve: [[1000, 95], [2000, 110], [3000, 122], [4000, 128], [5000, 134], [5500, 136], [6500, 129], [7000, 118]],
      frictionTorque: 14,
    },
    gearbox: {
      ratios: [3.136, 1.888, 1.33, 1.0, 0.814], reverse: 3.758, finalDrive: 4.3,
      efficiency: 0.9, shiftTime: 0.18, autoUpRpmFrac: 0.92, autoDownRpmFrac: 0.45,
    },
    clutch: { maxTorque: 230 },
    diff: { type: 'locked' },
    brakes: { maxTorque: 2220, frontBias: 0.65, handbrakeTorque: 1820 },
    aero: { cdA: 0.65, rollingResistance: 0.015 },
    collision: { length: 3.97, width: 1.675, circles: 4 },
  },
};
