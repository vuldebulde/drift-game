// Konceptbilen: model og fysik-data. Alt i meter, kilogram, newton og sekunder.
// Tallene er startværdier og justeres ved prøvekørslen (spec §8).
// Geometrien (akselafstand, sporvidde, hjulradius, længde) er målt på 3D-modellen,
// så hjulene sidder præcis dér, hvor fysikken regner med dem.

const BASE = import.meta.env?.BASE_URL ?? '/';

export const CAR_CONCEPT = {
  id: 'car-concept',
  name: 'Concept Car',
  credit: '"Car Concept" by Eric Chadwick / Darmstadt Graphics Group (CC BY 4.0)',   // vises i spillet: engelsk

  model: {
    url: `${BASE}assets/cars/car-concept/CarConcept.gltf`,
    scale: 1,                      // modellen er bygget i meter
    yawOffset: 0,                  // fronten peger allerede mod +z
    wheelNodes: { fl: 'WheelFrontL', fr: 'WheelFrontR', rl: 'WheelRearL', rr: 'WheelRearR' },
    nonRotatingSuffix: 'BrakePad', // bremsekaliberen styrer med, men drejer ikke rundt
    hideNodes: ['License Plate'],
    // Khronos-logo og -skrift (på fælge, paneler og dæksider) er varemærker og ikke omfattet af licensen
    hideTextures: ['Khronos_C', 'Tireside'],
  },

  physics: {
    mass: 1250,
    cgHeight: 0.48,
    wheelbase: 2.80,
    frontAxleToCg: 1.34,           // 52 % af vægten på forakslen
    trackFront: 1.95,
    trackRear: 1.96,
    wheelRadius: 0.384,
    wheelInertia: 1.2,
    inertiaYaw: 1900,
    inertiaPitch: 1600,
    inertiaRoll: 500,
    suspension: {
      restLength: 0.32, maxTravel: 0.18,
      springFront: 45000, springRear: 42000,
      damperFront: 4200, damperRear: 4000,
      antiRollFront: 18000, antiRollRear: 12000,
    },
    tire: { mu: 1.05, muRearFactor: 0.97, B: 9, C: 1.45, E: 0.97, peakSlipAngleDeg: 7, peakSlipRatio: 0.1 },
    steering: { maxAngleDeg: 52, keyboardRate: 3.0, centerRate: 5.0 },
    engine: {
      idleRpm: 900, redlineRpm: 7800, inertia: 0.2,
      torqueCurve: [[1000, 210], [3000, 300], [5000, 360], [6500, 350], [7800, 300]],
      frictionTorque: 25,
    },
    gearbox: {
      ratios: [3.4, 2.36, 1.78, 1.36, 1.06, 0.86], reverse: 3.2, finalDrive: 3.9,
      efficiency: 0.9, shiftTime: 0.18, autoUpRpmFrac: 0.92, autoDownRpmFrac: 0.45,
    },
    clutch: { maxTorque: 520 },     // koblingen er implicit (låst moment pr. trin) – se drivetrain.js
    diff: { type: 'locked' },
    brakes: { maxTorque: 3000, frontBias: 0.65, handbrakeTorque: 2600 },
    aero: { cdA: 0.7, rollingResistance: 0.015 },
    collision: { length: 4.36, width: 2.22, circles: 4 },
  },
};
