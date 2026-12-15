// Nissan 200SX Silvia (S14, K's): model og fysik-data. Alt i meter, kilogram, newton og sekunder.
//
// Fysikken er K's med SR20DET i 220 PS-udgaven, som katalogets tal (2,0 R4 turbo, 220 PS ved 6.000 o/min, 275 Nm
// ved 4.800, rødt felt ca. 7.500) og 5-trins (3,321 / 1,902 / 1,308 / 1,000 / 0,759, bak 3,382, træk 4,083).
// Mål: 4.520 × 1.730 × 1.295 mm, akselafstand 2.525 mm, ca. 1.250 kg, ca. 55 % på forakslen.
// Kilder: Nissans S14-data (via en.wikipedia.org/wiki/Nissan_Silvia) og SR20DET-gearkassens tabeller.
//
// Affjedring, bremser og inertimomenter er Supraens skaleret efter vægt (1250/1510) og mål (længde og bredde i
// anden), som AE86'en. Dækkene: 205/55 R16, greb 1,0.
//
// Modellen (Lexyc16) har materialer med numre i stedet for navne. Den er ikke i meter: akselafstanden mellem
// navene måles i spillet, og skalaen giver de rigtige 2,525 m. Sporvidden og dækkenes radius er modellens, så
// dæksporene ligger præcis under de viste hjul. Den italienske nummerplade har bogstaver som 3D-figurer
// (Object_40 og Object_43): de skjules, og pladen (Material.020) viser spillerens tekst.

const BASE = import.meta.env?.BASE_URL ?? '/';

export const S14 = {
  id: 's14',
  name: 'Nissan 200SX Silvia (S14)',
  brand: 'Nissan',
  credit: '"Nissan 200SX Silvia S14" by Lexyc16 (CC BY 4.0)',   // vises i spillet: engelsk

  engineSound: null,               // syntesen, indtil 2d giver en optagelse af en R4 turbo

  model: {
    files: {
      high: `${BASE}assets/cars/s14/s14-high.glb`,
      light: `${BASE}assets/cars/s14/s14-light.glb`,
    },
    scale: 1.4697,
    yawOffset: 0,                  // fronten peger allerede mod +z
    wheelNodes: { fl: 'WheelFL', fr: 'WheelFR', rl: 'WheelRL', rr: 'WheelRR' },
    nonRotatingSuffix: 'Caliper',
    wheelParts: {
      tire: 'Material.021',        // dækkene giver hjulenes placering
      spin: ['Material.021', 'Material.022', 'Material.015'],
      steer: [],
    },
    hideNodes: ['Object_40', 'Object_43'],   // pladernes 3D-bogstaver
    plate: { materials: ['Material.020'] },   // for og bag: viser spillerens plade (spec §5.11)
    hideTextures: [],
    glassMaterials: ['Material.006'],
    paint: {
      material: 'Material.003',
      // S14'ens fabriksfarver (farvekoderne er tilnærmede sRGB-værdier)
      colors: [
        { name: 'Pearl White', color: 0xeceae3, metalness: 0.1, roughness: 0.3 },
        { name: 'Super Red', color: 0xab1620, metalness: 0, roughness: 0.32 },
        { name: 'Super Black', color: 0x0b0b0d, metalness: 0.1, roughness: 0.28 },
        { name: 'Bluish Silver', color: 0xa3a9b0, metalness: 0.75, roughness: 0.32 },
        { name: 'Dark Purple Pearl', color: 0x33223f, metalness: 0.5, roughness: 0.3 },
        { name: 'Dark Green Pearl', color: 0x1d3a2e, metalness: 0.5, roughness: 0.3 },
      ],
    },
  },

  physics: {
    mass: 1250,
    cgHeight: 0.47,
    wheelbase: 2.525,
    frontAxleToCg: 1.137,          // 55 % af vægten på forakslen
    trackFront: 1.41,
    trackRear: 1.41,
    wheelRadius: 0.328,
    wheelInertia: 1.05,            // 16" alufælg
    inertiaYaw: 1660,
    inertiaPitch: 1440,
    inertiaRoll: 420,
    suspension: {
      restLength: 0.32, maxTravel: 0.16,
      springFront: 43000, springRear: 39700,
      damperFront: 3810, damperRear: 3640,
      antiRollFront: 17400, antiRollRear: 10800,
    },
    tire: { mu: 1.0, muRearFactor: 0.97, B: 9, C: 1.45, E: 0.97, peakSlipAngleDeg: 7, peakSlipRatio: 0.1 },
    steering: { maxAngleDeg: 50, keyboardRate: 3.0, centerRate: 5.0 },
    engine: {
      idleRpm: 800, redlineRpm: 7500, inertia: 0.15,
      torqueCurve: [[1000, 125], [2000, 180], [3000, 240], [4000, 268], [4800, 275], [6000, 257], [6800, 225], [7500, 190]],
      frictionTorque: 20,
    },
    gearbox: {
      ratios: [3.321, 1.902, 1.308, 1.0, 0.759], reverse: 3.382, finalDrive: 4.083,
      efficiency: 0.9, shiftTime: 0.18, autoUpRpmFrac: 0.92, autoDownRpmFrac: 0.45,
    },
    clutch: { maxTorque: 400 },
    diff: { type: 'locked' },
    brakes: { maxTorque: 2820, frontBias: 0.65, handbrakeTorque: 2320 },
    aero: { cdA: 0.56, rollingResistance: 0.015 },
    collision: { length: 4.52, width: 1.73, circles: 4 },
  },
};
