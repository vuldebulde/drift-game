// Toyota AE86 Sprinter Trueno (zenki, 1983–85): model og fysik-data. Alt i meter, kilogram, newton og sekunder.
//
// Fysikken er den japanske GT-Apex med 4A-GE (1,6 R4, 130 PS ved 6.600 o/min, 149 Nm ved 5.200, rødt felt
// 7.600) og T50 5-trins (3,587 / 2,022 / 1,384 / 1,000 / 0,861, bakgear 3,484, træk 4,300 med lukket diff).
// Mål: 4.205 × 1.625 × 1.335 mm, akselafstand 2.400 mm, 940 kg, ca. 53 % på forakslen.
// Kilder: Toyotas AE86-specifikationer (via aeu86.org og en.wikipedia.org/wiki/Toyota_AE86) og T50-tabellerne.
//
// Affjedring, bremser og inertimomenter er Supraens skaleret efter vægt (940/1510) og mål (længde og bredde i
// anden), så de to biler opfører sig ens i forhold til deres størrelse. Dækkene er lidt mindre greb (mu 0,95):
// 185/70 R13 mod Supraens 235/45 R17.
//
// Modellen er i centimeter (RootNode skalerer ×100). Akselafstanden i modellen er 238,9 cm, så skala
// 0,010046 giver de rigtige 2,40 m. Sporvidden (1,426 m) og dækkenes radius (0,313 m) er modellens: dens
// hjul sidder lidt bredere og er lidt større end den rigtige bils 1,355 m og 0,295 m, så dæksporene ligger
// præcis under de viste hjul. Bremsekalibrene ligger ved siden af hjulgrupperne, derfor `steerNodes`.

const BASE = import.meta.env?.BASE_URL ?? '/';

export const AE86_TRUENO = {
  id: 'ae86-trueno',
  name: 'Toyota AE86 Sprinter Trueno',
  brand: 'Toyota',
  credit: '"Toyota AE86 Sprinter Trueno Zenki" by Martin Trafas (CC BY 4.0)',   // vises i spillet: engelsk

  engineSound: null,               // syntesen, indtil 2d giver en optagelse af en 4A-GE

  model: {
    files: {
      high: `${BASE}assets/cars/ae86-trueno/ae86-trueno-high.glb`,
      light: `${BASE}assets/cars/ae86-trueno/ae86-trueno-light.glb`,
    },
    scale: 0.010046,
    yawOffset: 0,                  // fronten peger allerede mod +z
    wheelNodes: { fl: 'FL_Wheel', fr: 'FR_Wheel', rl: 'RL_Wheel', rr: 'RR_Wheel' },
    steerNodes: { fl: 'FL_Caliper', fr: 'FR_Caliper', rl: 'RL_Caliper', rr: 'RR_Caliper' },
    hideNodes: [],
    plate: { materials: ['LicensePlate'] },   // for og bag: viser spillerens plade (spec §5.11)
    hideTextures: [],
    glassMaterials: [],             // ruderne ('Windows') har ingen transmission; lygteglassene beholder farven
    paint: {
      material: 'Primary',         // overdelen; `Secondary` er den sorte underdel (to-farvet som fra fabrikken)
      // Trueno'ens fabriksfarver over sort (koderne er tilnærmede sRGB-værdier):
      // hvid/sort "panda" (2T7), sølv/sort, rød/sort, grå/sort og helt sort (202).
      colors: [
        { name: 'White', color: 0xe8e8e2, metalness: 0, roughness: 0.32 },
        { name: 'Silver', color: 0xa9abae, metalness: 0.75, roughness: 0.32 },
        { name: 'Red', color: 0xb3141c, metalness: 0, roughness: 0.32 },
        { name: 'Grey', color: 0x5f6266, metalness: 0.6, roughness: 0.32 },
        { name: 'Black', color: 0x0b0b0d, metalness: 0.1, roughness: 0.28 },
      ],
    },
  },

  physics: {
    mass: 940,
    cgHeight: 0.49,
    wheelbase: 2.40,
    frontAxleToCg: 1.128,          // 53 % af vægten på forakslen
    trackFront: 1.426,
    trackRear: 1.426,
    wheelRadius: 0.313,
    wheelInertia: 0.9,             // 13" stålfælg og smalt dæk
    inertiaYaw: 1100,
    inertiaPitch: 940,
    inertiaRoll: 290,
    suspension: {
      restLength: 0.32, maxTravel: 0.16,
      springFront: 32000, springRear: 30000,
      damperFront: 2850, damperRear: 2730,
      antiRollFront: 13000, antiRollRear: 8100,
    },
    tire: { mu: 0.95, muRearFactor: 0.97, B: 9, C: 1.45, E: 0.97, peakSlipAngleDeg: 7, peakSlipRatio: 0.1 },
    steering: { maxAngleDeg: 50, keyboardRate: 3.0, centerRate: 5.0 },
    engine: {
      idleRpm: 900, redlineRpm: 7600, inertia: 0.12,
      torqueCurve: [[1000, 95], [2000, 112], [3000, 125], [4000, 138], [5200, 149], [6000, 145], [6600, 138], [7200, 125], [7600, 112]],
      frictionTorque: 15,
    },
    gearbox: {
      ratios: [3.587, 2.022, 1.384, 1.0, 0.861], reverse: 3.484, finalDrive: 4.3,
      efficiency: 0.9, shiftTime: 0.18, autoUpRpmFrac: 0.92, autoDownRpmFrac: 0.45,
    },
    clutch: { maxTorque: 240 },
    diff: { type: 'locked' },
    brakes: { maxTorque: 2200, frontBias: 0.65, handbrakeTorque: 1800 },
    aero: { cdA: 0.62, rollingResistance: 0.015 },
    collision: { length: 4.21, width: 1.63, circles: 4 },
  },
};
