// BMW M3 (E30): model og fysik-data. Alt i meter, kilogram, newton og sekunder.
//
// Fysikken er M3'eren med S14B23 uden katalysator (2,3 R4, 200 PS ved 6.750 o/min, 240 Nm ved 4.750, rødt felt
// ca. 7.250) og Getrag 265 med hundeben (3,72 / 2,40 / 1,77 / 1,26 / 1,00, bak 4,23, træk 3,25).
// Mål: 4.345 × 1.680 × 1.370 mm, akselafstand 2.562 mm, ca. 1.200 kg, ca. 52 % på forakslen.
// Kilder: BMW's E30 M3-data (via en.wikipedia.org/wiki/BMW_M3_(E30)) og Getrag 265-tabellerne.
//
// Affjedring og bremser er S13'ens skaleret efter vægt (1200/1230); inertimomenterne efter vægt og mål (længde,
// bredde og højde i anden). Dækkene: 205/55 R15, greb 1,0.
//
// Modellen (Martin Trafas) er i meter, men 1,1 % for lang; skalaen giver den rigtige akselafstand, og sporvidden
// og dækkenes radius er modellens. Hjulene er separate meshes med fælles materialer og deles op af
// wheelParts; kalibrene og deres logo drejer med styretøjet, men ruller ikke. Modellen har ingen nummerplade, så
// spillet sætter en europæisk plade (520 × 110 mm) på forkofangeren og mellem baglygterne (mounts), målt i spillet.

import { ENGINE_SOUNDS } from './engine-sounds.js';

const BASE = import.meta.env?.BASE_URL ?? '/';

export const M3_E30 = {
  id: 'm3-e30',
  name: 'BMW M3 (E30)',
  brand: 'BMW',
  credit: '"[FREE] BMW M3 E30" by Martin Trafas (CC BY 4.0)',   // vises i spillet: engelsk

  engineSound: ENGINE_SOUNDS.r4,

  model: {
    files: {
      high: `${BASE}assets/cars/m3-e30/m3-e30-high.glb`,
      light: `${BASE}assets/cars/m3-e30/m3-e30-light.glb`,
    },
    scale: 0.9888,                 // modellen er i meter, men 1,1 % for lang: giver akselafstanden 2,562 m
    yawOffset: 0,                  // fronten peger allerede mod +z
    wheelNodes: { fl: 'WheelFL', fr: 'WheelFR', rl: 'WheelRL', rr: 'WheelRR' },
    nonRotatingSuffix: 'Caliper',
    wheelParts: {
      tire: 'BMW_E30_M3_TIRE',     // dækkene giver hjulenes placering
      spin: ['BMW_E30_M3_TIRE', 'BMW_E30_M3_RIM', 'Brake_Disc'],
      steer: ['Brembo_Calipers', 'Logo_Plane'],
    },
    plate: {                       // ingen plade i modellen: spillet sætter en på (spec §5.11)
      mounts: [
        { x: 0, y: 0.415, z: 2.0, width: 0.52, height: 0.11 },      // foran kofangeren (z 1,993)
        { x: 0, y: 0.613, z: -2.23, width: 0.52, height: 0.11 },    // mellem baglygterne (z −2,21 … −2,23)
      ],
    },
    hideTextures: [],
    // Linsen er metallisk og pæren bag den lyser hvidt × 10: på Sketchfab farver glasset lyset (transmission),
    // men her blev baglygterne hvide klodser. Ikke-metallisk og mere dækkende linse, svag glød: røde lygter.
    materialTweaks: {
      BMW_E30_M3_LENS: { metalness: 0, opacity: 0.6 },
      BMW_E30_M3_TAILLIGHT_REFLECTOR: { emissiveIntensity: 0.3 },
    },
    paint: {
      material: 'BMW_E30_M3_PAINT',
      // E30 M3'ens fabriksfarver (farvekoderne er tilnærmede sRGB-værdier)
      colors: [
        { name: 'Henna Red', color: 0x9e1a1c, metalness: 0, roughness: 0.32 },
        { name: 'Alpine White', color: 0xeeeee8, metalness: 0.1, roughness: 0.3 },
        { name: 'Diamond Black', color: 0x0e0f12, metalness: 0.5, roughness: 0.28 },
        { name: 'Salmon Silver', color: 0xb7aba3, metalness: 0.75, roughness: 0.32 },
        { name: 'Macao Blue', color: 0x2a3a5c, metalness: 0.6, roughness: 0.3 },
        { name: 'Misano Red', color: 0xb3121c, metalness: 0.5, roughness: 0.3 },
      ],
    },
  },

  physics: {
    mass: 1200,
    cgHeight: 0.48,
    wheelbase: 2.562,
    frontAxleToCg: 1.23,           // 52 % af vægten på forakslen
    trackFront: 1.379,
    trackRear: 1.403,
    wheelRadius: 0.3081,
    wheelInertia: 1.0,             // 15" BBS-fælg
    inertiaYaw: 1490,
    inertiaPitch: 1300,
    inertiaRoll: 405,
    suspension: {
      restLength: 0.32, maxTravel: 0.16,
      springFront: 41400, springRear: 38150,
      damperFront: 3660, damperRear: 3490,
      antiRollFront: 16700, antiRollRear: 10350,
    },
    tire: { mu: 1.0, muRearFactor: 0.97, B: 9, C: 1.45, E: 0.97, peakSlipAngleDeg: 7, peakSlipRatio: 0.1 },
    steering: { maxAngleDeg: 50, keyboardRate: 3.0, centerRate: 5.0 },
    engine: {
      idleRpm: 900, redlineRpm: 7250, inertia: 0.13,
      torqueCurve: [[1000, 150], [2000, 185], [3000, 205], [4000, 225], [4750, 240], [5500, 235], [6750, 212], [7250, 195]],
      frictionTorque: 18,
    },
    gearbox: {
      ratios: [3.72, 2.40, 1.77, 1.26, 1.0], reverse: 4.23, finalDrive: 3.25,
      efficiency: 0.9, shiftTime: 0.18, autoUpRpmFrac: 0.92, autoDownRpmFrac: 0.45,
    },
    clutch: { maxTorque: 350 },
    diff: { type: 'locked' },
    brakes: { maxTorque: 2700, frontBias: 0.65, handbrakeTorque: 2220 },
    aero: { cdA: 0.63, rollingResistance: 0.015 },
    collision: { length: 4.345, width: 1.68, circles: 4 },
  },
};
