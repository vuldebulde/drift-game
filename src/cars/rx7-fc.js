// Mazda RX-7 (FC3S, sidste serie): model og fysik-data. Alt i meter, kilogram, newton og sekunder.
//
// Fysikken er FC3S'en med 13B-T (wankel med turbo, 205 PS ved 6.500 o/min, 270 Nm ved 3.500, rødt felt ca. 7.000)
// og 5-trins (3,483 / 2,015 / 1,391 / 1,000 / 0,762, bak 3,288, træk 4,10).
// Mål: 4.335 × 1.690 × 1.270 mm, akselafstand 2.430 mm, ca. 1.250 kg, ca. 51 % på forakslen.
// Kilder: Mazdas FC-data (via en.wikipedia.org/wiki/Mazda_RX-7) og 13B-T-gearkassens tabeller.
//
// Affjedring og bremser er S14'erens (samme vægt); inertimomenterne er skaleret efter mål (længde, bredde og højde
// i anden). Dækkene: 205/60 R15, greb 1,0.
//
// Modellen (Myedsu) er i meter, men 1 % for lang; skalaen giver den rigtige akselafstand, og sporvidden (bredere
// fælge end fabrikkens) og dækkenes radius er modellens. Modellen er et "remake" af en bil fra en tegneserie.
// Tegneseriens navn og mærker skjules (spec §5.3): teksten på siderne (noden "text RedSuns") og klistermærket bag
// (noden "list"), så det er en almindelig FC.
// Forhjulene har hver sine materialer, og baghjulene deler et; wheelParts deler dem op. Lakken sidder i fire
// materialer (karosseri, spoiler, spejle og front-spoiler), som skifter farve sammen.

import { ENGINE_SOUNDS } from './engine-sounds.js';

const BASE = import.meta.env?.BASE_URL ?? '/';

const TIRES = ['tire', 'tire.005', 'tire.004'];

export const RX7_FC = {
  id: 'rx7-fc',
  name: 'Mazda RX-7 (FC3S)',
  brand: 'Mazda',
  credit: '"Mazda RX-7 FC3S [remake]" by Myedsu (CC BY 4.0)',   // vises i spillet: engelsk

  engineSound: ENGINE_SOUNDS.r4Turbo,   // nærmeste type: der findes endnu ingen wankel-optagelse med tilladt licens

  model: {
    files: {
      high: `${BASE}assets/cars/rx7-fc/rx7-fc-high.glb`,
      light: `${BASE}assets/cars/rx7-fc/rx7-fc-light.glb`,
    },
    scale: 0.9901,                 // modellen er i meter, men 1 % for lang: giver akselafstanden 2,43 m
    yawOffset: 0,                  // fronten peger allerede mod +z
    wheelNodes: { fl: 'WheelFL', fr: 'WheelFR', rl: 'WheelRL', rr: 'WheelRR' },
    nonRotatingSuffix: 'Caliper',
    wheelParts: {
      tire: TIRES,                 // dækkene giver hjulenes placering
      spin: [
        ...TIRES, 'chrome.004', 'chrome.006', 'chrome.005', 'material_39', 'bl.005', 'bl.004',
        'Material.043', 'Material.005', 'Material.001',            // bremseskiverne
      ],
      steer: ['Material.042', 'Material.006', 'Material.002'],     // kalibrene
    },
    hideNodes: ['text RedSuns', 'list'],
    plate: { materials: ['numberplate'] },   // for og bag: viser spillerens plade (spec §5.11)
    hideTextures: [],
    glassMaterials: ['body_glass'],   // 80 % sort og blank: ruderne så grå ud, og kabinen forsvandt
    paint: {
      material: ['body', 'spoiler_paint', 'mirror_paint', 'kit_paint'],
      // FC'ens fabriksfarver (farvekoderne er tilnærmede sRGB-værdier)
      colors: [
        { name: 'Crystal White', color: 0xebeae4, metalness: 0.1, roughness: 0.3 },
        { name: 'Blaze Red', color: 0xb0141c, metalness: 0, roughness: 0.32 },
        { name: 'Brilliant Black', color: 0x0b0b0d, metalness: 0.1, roughness: 0.28 },
        { name: 'Silver Stone', color: 0xa7abb0, metalness: 0.75, roughness: 0.32 },
        { name: 'Twilight Blue', color: 0x23324f, metalness: 0.6, roughness: 0.3 },
        { name: 'Shadow Grey', color: 0x4a4d52, metalness: 0.6, roughness: 0.3 },
      ],
    },
  },

  physics: {
    mass: 1250,
    cgHeight: 0.46,
    wheelbase: 2.43,
    frontAxleToCg: 1.191,          // 51 % af vægten på forakslen
    trackFront: 1.488,
    trackRear: 1.488,
    wheelRadius: 0.3118,
    wheelInertia: 1.0,             // 15" alufælg
    inertiaYaw: 1535,
    inertiaPitch: 1330,
    inertiaRoll: 400,
    suspension: {
      restLength: 0.32, maxTravel: 0.16,
      springFront: 43000, springRear: 39700,
      damperFront: 3810, damperRear: 3640,
      antiRollFront: 17400, antiRollRear: 10800,
    },
    tire: { mu: 1.0, muRearFactor: 0.97, B: 9, C: 1.45, E: 0.97, peakSlipAngleDeg: 7, peakSlipRatio: 0.1 },
    steering: { maxAngleDeg: 50, keyboardRate: 3.0, centerRate: 5.0 },
    engine: {
      idleRpm: 850, redlineRpm: 7000, inertia: 0.12,
      torqueCurve: [[1000, 130], [2000, 200], [3000, 262], [3500, 270], [4500, 262], [5500, 245], [6500, 221], [7000, 200]],
      frictionTorque: 20,
    },
    gearbox: {
      ratios: [3.483, 2.015, 1.391, 1.0, 0.762], reverse: 3.288, finalDrive: 4.1,
      efficiency: 0.9, shiftTime: 0.18, autoUpRpmFrac: 0.92, autoDownRpmFrac: 0.45,
    },
    clutch: { maxTorque: 400 },
    diff: { type: 'locked' },
    brakes: { maxTorque: 2820, frontBias: 0.65, handbrakeTorque: 2320 },
    aero: { cdA: 0.57, rollingResistance: 0.015 },
    collision: { length: 4.335, width: 1.69, circles: 4 },
  },
};
