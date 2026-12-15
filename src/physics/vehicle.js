// Bilens fysik: affjedring pr. hjul, dæk, hjulspin, drivlinje og karosseriets bevægelse.
// Vægtoverførsel er ikke regnet separat – den opstår af fjedrene, når karosseriet ruller og nikker.
//
// Konventioner: Y op. Fremad = (sin yaw, 0, cos yaw). Venstre = (cos yaw, 0, −sin yaw).
// Positiv yaw drejer mod venstre set oppefra, steerAngle > 0 styrer til venstre.
// Hjul-rækkefølge: 0 fl, 1 fr, 2 rl, 3 rr. Baghjulene har låst differentiale (samme ω).
// Med `awd` (kun R34'en) går en del af momentet til forhjulene, når baghjulene glider (awd.js).
import { tireForces } from './tire.js';
import { createDrivetrain } from './drivetrain.js';
import { awdFrontShare } from './awd.js';
import { resolveCollisions } from './collision.js';

const G = 9.81;
const AIR_DENSITY = 1.2;
const SUBSTEPS = 4;
const RPM = 60 / (2 * Math.PI);
const DEG = 180 / Math.PI;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function createVehicle(def, spawn = { x: 0, z: 0, yaw: 0 }) {
  const p = def;
  const s = p.suspension;
  const R = p.wheelRadius;
  const Iw = p.wheelInertia;
  const m = p.mass;
  const a = p.frontAxleToCg, b = p.wheelbase - a;

  // Hjulenes placering i bilens akser: x frem, y venstre (fra tyngdepunktet).
  const wx = [a, a, -b, -b];
  const wy = [p.trackFront / 2, -p.trackFront / 2, p.trackRear / 2, -p.trackRear / 2];
  const k = [s.springFront, s.springFront, s.springRear, s.springRear];
  const c = [s.damperFront, s.damperFront, s.damperRear, s.damperRear];
  const bumpK = 10 * Math.max(s.springFront, s.springRear);
  const staticLoad = [0, 1, 2, 3].map(i => m * G * (i < 2 ? b : a) / p.wheelbase / 2);
  const staticComp = staticLoad.map((l, i) => l / k[i]);
  // Effektiv masse pr. hjørne sidelæns (tæller også bilens drejning med).
  const cornerMass = wx.map(x => 1 / (4 * (1 / m + (x * x) / p.inertiaYaw)));
  const brakeFront = p.brakes.maxTorque * p.brakes.frontBias;        // pr. forhjul ved fuld bremse
  const brakeRear = p.brakes.maxTorque * (1 - p.brakes.frontBias);   // pr. baghjul
  const maxSteer = p.steering.maxAngleDeg / DEG;

  const drivetrain = createDrivetrain(p);
  const wheels = [0, 1, 2, 3].map(i => ({
    omega: 0, load: staticLoad[i], slipAngle: 0, slipRatio: 0, compression: staticComp[i], steer: 0,
  }));
  const state = {
    x: 0, z: 0, yaw: 0, vx: 0, vz: 0, yawRate: 0,
    heave: 0, pitch: 0, roll: 0,
    wheels, rpm: 0, gear: 1, speed: 0, driftAngle: 0,
    frontShare: 0,                 // andelen af drivmomentet, der gik til forhjulene (firehjulstræk)
  };

  // Intern tilstand (genbruges – ingen nye objekter i step, så skraldespanden ikke giver hak).
  let heaveVel = 0, pitchRate = 0, rollRate = 0;
  const result = { impactSpeed: 0, impactRear: false };
  const hitOut = { impactSpeed: 0, impactRear: false };
  const prevComp = new Float64Array(4);
  const fx = new Float64Array(4);
  const tireIn = { slipAngle: 0, slipRatio: 0, load: 0, tire: p.tire, isRear: false };
  const tireOut = { fx: 0, fy: 0 };
  const dtIn = {
    throttle: 0, clutchPedal: 0, wheelOmegaDriven: 0, groundOmega: 0, shiftUp: false, shiftDown: false,
    auto: false, drivenInertia: 2 * Iw,
  };

  /** Sætter bilen på plads med en fart langs næsen (m/s). Vælger gear ud fra farten, hvis det ikke er givet. */
  function reset(at = spawn, speed = 0, gear = null) {
    state.x = at.x; state.z = at.z; state.yaw = at.yaw ?? 0;
    state.vx = Math.sin(state.yaw) * speed;
    state.vz = Math.cos(state.yaw) * speed;
    state.yawRate = 0;
    state.heave = state.pitch = state.roll = 0;
    heaveVel = pitchRate = rollRate = 0;
    for (let i = 0; i < 4; i++) {
      const w = wheels[i];
      w.omega = speed / R;
      w.load = staticLoad[i];
      w.compression = prevComp[i] = staticComp[i];
      w.slipAngle = w.slipRatio = w.steer = 0;
    }
    if (gear === null) {
      // Samme grænse som automatgearets opskift (1.1 × nedskift-rpm), så den ikke skifter straks.
      const keepRpm = 1.1 * p.gearbox.autoDownRpmFrac * p.engine.redlineRpm;
      gear = 1;
      for (let g = 1; g <= p.gearbox.ratios.length; g++) {
        if ((speed / R) * drivetrain.ratio(g) * RPM >= keepRpm) gear = g;
      }
    }
    drivetrain.gear = gear;
    drivetrain.shiftTimer = 0;
    drivetrain.rpm = Math.max(p.engine.idleRpm, (speed / R) * Math.abs(drivetrain.ratio(gear)) * RPM);
    state.rpm = drivetrain.rpm;
    state.gear = gear;
    state.speed = Math.abs(speed);
    state.driftAngle = 0;
  }

  function substep(h, ctl, ground, first) {
    const sinY = Math.sin(state.yaw), cosY = Math.cos(state.yaw);
    const vLong = state.vx * sinY + state.vz * cosY;
    const vLat = state.vx * cosY - state.vz * sinY;
    const speed = Math.hypot(state.vx, state.vz);

    // ---- Automatisk bak: hold bremsen ved stilstand ----
    let throttle = clamp(ctl.throttle ?? 0, 0, 1);
    let brake = clamp(ctl.brake ?? 0, 0, 1);
    if (ctl.autoGear) {
      if (speed < 1 && brake > 0.5 && throttle < 0.1 && drivetrain.gear >= 0) drivetrain.gear = -1;
      else if (speed < 1 && throttle > 0.5 && drivetrain.gear === -1) drivetrain.gear = 1;
      if (drivetrain.gear === -1) { const t = throttle; throttle = brake; brake = t; }
    }

    // ---- Affjedring: hjulenes belastning ud fra karosseriets højde, nik og rul ----
    const gRef = ground(state.x, state.z);
    for (let i = 0; i < 4; i++) {
      const gx = state.x + wx[i] * sinY + wy[i] * cosY;
      const gz = state.z + wx[i] * cosY - wy[i] * sinY;
      const mount = state.heave - state.pitch * wx[i] + state.roll * wy[i];
      const raw = staticComp[i] - mount + (ground(gx, gz) - gRef);
      const comp = clamp(raw, 0, s.maxTravel);
      const rate = (comp - prevComp[i]) / h;
      prevComp[i] = comp;
      let force = raw > 0 ? k[i] * comp + c[i] * rate : 0;
      if (raw > s.maxTravel) force += bumpK * (raw - s.maxTravel);
      wheels[i].compression = comp;
      wheels[i].load = force;
    }
    // Krængningsstabilisator: flytter belastning til den mest sammentrykkede side.
    const arbF = s.antiRollFront * (wheels[0].compression - wheels[1].compression);
    const arbR = s.antiRollRear * (wheels[2].compression - wheels[3].compression);
    wheels[0].load += arbF; wheels[1].load -= arbF;
    wheels[2].load += arbR; wheels[3].load -= arbR;
    for (let i = 0; i < 4; i++) if (wheels[i].load < 0) wheels[i].load = 0;

    // ---- Dæk ----
    const steer = clamp(ctl.steerAngle ?? 0, -maxSteer, maxSteer);
    const rearGrip = clamp(ctl.rearGripFactor ?? 1, 0, 1);
    let fLong = 0, fLat = 0, torque = 0;
    for (let i = 0; i < 4; i++) {
      const w = wheels[i];
      const d = i < 2 ? steer : 0;
      w.steer = d;
      const cd = Math.cos(d), sd = Math.sin(d);
      const vxi = vLong - state.yawRate * wy[i];
      const vyi = vLat + state.yawRate * wx[i];
      const uLong = vxi * cd + vyi * sd;
      const uLat = -vxi * sd + vyi * cd;
      const slipVel = w.omega * R - uLong;
      w.slipAngle = Math.atan2(uLat, Math.max(Math.abs(uLong), 0.5));
      w.slipRatio = slipVel / Math.max(Math.abs(uLong), 1);

      tireIn.slipAngle = w.slipAngle;
      tireIn.slipRatio = w.slipRatio;
      tireIn.load = w.load;
      tireIn.isRear = i >= 2;
      tireForces(tireIn, tireOut);
      if (i >= 2) { tireOut.fx *= rearGrip; tireOut.fy *= rearGrip; } // kraften er lineær i mu
      // Stabilitet: dækket må højst standse glidningen i ét trin – ellers "ryster" det ved lav fart.
      const maxFx = Math.abs(slipVel) * Iw / (R * R * h);
      const maxFy = Math.abs(uLat) * cornerMass[i] / h;
      const tfx = clamp(tireOut.fx, -maxFx, maxFx);
      const tfy = clamp(tireOut.fy, -maxFy, maxFy);
      fx[i] = tfx;

      const fl = tfx * cd - tfy * sd;
      const ft = tfx * sd + tfy * cd;
      fLong += fl;
      fLat += ft;
      torque += wx[i] * ft - wy[i] * fl;
    }

    // ---- Drivlinje og hjulspin ----
    dtIn.throttle = throttle;
    dtIn.clutchPedal = ctl.clutch ?? 0;
    dtIn.wheelOmegaDriven = wheels[2].omega;
    // Automatgearet vælger efter bilens fart – hele farten, ikke kun den fremad: ellers skifter det ned
    // midt i en drift (48° ved 66 km/t er kun 44 km/t fremad) og jager mellem 1. og 2. gear.
    dtIn.groundOmega = (vLong < 0 ? -speed : speed) / R;
    dtIn.shiftUp = first && !!ctl.shiftUp;
    dtIn.shiftDown = first && !!ctl.shiftDown;
    dtIn.auto = !!ctl.autoGear;
    const drive = drivetrain.update(h, dtIn).driveTorque;
    // Sideværts G som en G-sensor måler den: dækkenes sidekræfter i bilens retning delt med vægten.
    const share = awdFrontShare(p.awd, wheels[2].omega, (wheels[0].omega + wheels[1].omega) / 2, fLat / (m * G));
    state.frontShare = share;
    const driveFront = drive * share / 2;   // pr. forhjul
    const driveRear = drive * (1 - share);

    // Bremser er implicitte: de kan standse hjulet, men aldrig vende det.
    for (let i = 0; i < 2; i++) {
      const w = wheels[i];
      const free = w.omega + (driveFront - fx[i] * R) * h / Iw;
      const stop = brake * brakeFront * h / Iw;
      w.omega = Math.abs(free) <= stop ? 0 : free - Math.sign(free) * stop;
    }
    const rearFree = wheels[2].omega + (driveRear - (fx[2] + fx[3]) * R) * h / (2 * Iw);
    const rearStop = (2 * brake * brakeRear + clamp(ctl.handbrake ?? 0, 0, 1) * p.brakes.handbrakeTorque) * h / (2 * Iw);
    const rear = Math.abs(rearFree) <= rearStop ? 0 : rearFree - Math.sign(rearFree) * rearStop;
    wheels[2].omega = wheels[3].omega = rear;

    // ---- Karosseriet: luftmodstand, rullemodstand og integration ----
    let Fx = fLong * sinY + fLat * cosY;
    let Fz = fLong * cosY - fLat * sinY;
    if (speed > 1e-6) {
      const drag = 0.5 * AIR_DENSITY * p.aero.cdA * speed;
      const roll = p.aero.rollingResistance * m * G * Math.min(speed / 0.5, 1) / speed;
      Fx -= (drag + roll) * state.vx;
      Fz -= (drag + roll) * state.vz;
    }
    const ax = Fx / m, az = Fz / m;
    state.vx += ax * h;
    state.vz += az * h;
    state.yawRate += (torque + (ctl.yawAssistTorque ?? 0)) / p.inertiaYaw * h;
    state.yaw += state.yawRate * h;
    state.x += state.vx * h;
    state.z += state.vz * h;

    // Karosseriets højde, nik og rul (fjedre + inertien fra accelerationen i tyngdepunktet).
    const aLong = ax * sinY + az * cosY;
    const aLat = ax * cosY - az * sinY;
    let sumF = 0, pitchT = 0, rollT = 0;
    for (let i = 0; i < 4; i++) {
      const l = wheels[i].load;
      sumF += l;
      pitchT -= l * wx[i];
      rollT += l * wy[i];
    }
    pitchT -= m * aLong * p.cgHeight;
    rollT += m * aLat * p.cgHeight;
    heaveVel += (sumF / m - G) * h;
    pitchRate += pitchT / p.inertiaPitch * h;
    rollRate += rollT / p.inertiaRoll * h;
    state.heave += heaveVel * h;
    state.pitch += pitchRate * h;
    state.roll += rollRate * h;
  }

  /** Ét fysiktrin. Med `track` køres sammenstød i hvert delskridt (ingen tunnelering). */
  function step(dt, controls, ground = () => 0, track = null) {
    result.impactSpeed = 0;
    result.impactRear = false;
    if (!(dt > 0)) return result;
    const h = dt / SUBSTEPS;
    for (let n = 0; n < SUBSTEPS; n++) {
      substep(h, controls, ground, n === 0);
      if (track) {
        resolveCollisions(state, p.collision, track, p, hitOut);
        if (hitOut.impactSpeed > result.impactSpeed) {
          result.impactSpeed = hitOut.impactSpeed;
          result.impactRear = hitOut.impactRear;
        }
      }
    }

    const sinY = Math.sin(state.yaw), cosY = Math.cos(state.yaw);
    const vLong = state.vx * sinY + state.vz * cosY;
    const vLat = state.vx * cosY - state.vz * sinY;
    state.speed = Math.hypot(state.vx, state.vz);
    state.driftAngle = state.speed > 1 ? Math.atan2(vLat, vLong) * DEG : 0;
    state.rpm = drivetrain.rpm;
    state.gear = drivetrain.gear;
    return result;
  }

  reset(spawn, 0, 1);
  return { state, step, reset, drivetrain };
}
