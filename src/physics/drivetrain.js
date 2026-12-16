// Motor, kobling og gearkasse. Motoren har sin egen omdrejningshastighed, så man kan
// "clutch-kicke": træde koblingen ned, give fuld gas og slippe – svinghjulets fart giver et ryk i baghjulene.

const RPM = 60 / (2 * Math.PI);            // rad/s → omdrejninger pr. minut
// Automatisk igangsætning som en rigtig kører: jo mere gas, jo højere omdrejninger før koblingen griber.
// Fuld gas: koblingen begynder at gribe ved 45 % af redline og griber helt 1000 rpm højere, så motoren
// holder ca. halvdelen af redline, mens koblingen slipper. Før (2026-12-16) greb den fra tomgang over
// 2500 rpm, så motoren hang ved ca. 1700 rpm, og små biler krøb det første sekund.
const LAUNCH_RPM_FRAC = 0.45;
const LAUNCH_BITE_RPM = 1000;
const AUTO_CLUTCH_SPEED = 2.5;             // m/s – under dette i 1. gear/bak styrer spillet koblingen

/** Motorens moment (Nm) ved givne omdrejninger og gas. 0 uden gas (friktion trækkes fra i drivlinjen). */
export function engineTorque(rpm, throttle, engine) {
  if (!(throttle > 0)) return 0;
  const curve = engine.torqueCurve;
  const last = curve.length - 1;
  let torque;
  if (rpm <= curve[0][0]) torque = curve[0][1];
  else if (rpm >= curve[last][0]) torque = curve[last][1];
  else {
    let i = 1;
    while (rpm > curve[i][0]) i++;
    const [r0, t0] = curve[i - 1], [r1, t1] = curve[i];
    torque = t0 + (t1 - t0) * (rpm - r0) / (r1 - r0);
  }
  return torque * Math.min(throttle, 1);
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * def = bilens physics-data. `gear`: −1 bak, 0 frigear, 1..n.
 * update() returnerer det samme objekt hver gang: { driveTorque } (Nm på den drevne aksel).
 */
export function createDrivetrain(def) {
  const { engine, gearbox, clutch } = def;
  const idle = engine.idleRpm / RPM;
  const redline = engine.redlineRpm / RPM;
  const hardLimit = (engine.redlineRpm + 50) / RPM;
  const topGear = gearbox.ratios.length;
  const out = { driveTorque: 0, clutchTorque: 0 };

  const ratioOf = g => (g > 0 ? gearbox.ratios[g - 1] * gearbox.finalDrive
    : g < 0 ? -gearbox.reverse * gearbox.finalDrive : 0);

  const d = {
    omega: idle,
    gear: 1,
    shiftTimer: 0,
    get rpm() { return d.omega * RPM; },
    set rpm(v) { d.omega = v / RPM; },
    ratio: ratioOf,

    /** Skifter gear og "blipper" motoren til hjulenes fart i det nye gear (rev-match), så skiftet ikke rykker. */
    shift(g, wheel = 0) {
      d.gear = clamp(g, -1, topGear);
      d.shiftTimer = gearbox.shiftTime;
      const r = ratioOf(d.gear);
      if (r !== 0) d.omega = clamp(Math.abs(wheel * r), idle, redline);
    },

    update(dt, input) {
      const wheel = input.wheelOmegaDriven ?? 0;
      const drivenInertia = input.drivenInertia ?? 2 * def.wheelInertia;

      // Gearskift (kant-udløst). Nedskift der ville over-dreje motoren afvises.
      if (input.shiftUp && d.gear < topGear) d.shift(d.gear + 1, wheel);
      if (input.shiftDown && d.gear > -1) {
        const g = d.gear - 1;
        if (g <= 0 || Math.abs(wheel * ratioOf(g)) < redline) d.shift(g, wheel);
      }
      // Automatgear. Beslutningerne bruger farten over vejen (groundOmega), ikke de spinnende hjul –
      // ellers skifter den op ved hjulspin, er for langsom i næste gear og skifter ned igen (gear-jagt).
      const road = Math.abs(input.groundOmega ?? wheel);
      const downRpm = gearbox.autoDownRpmFrac * engine.redlineRpm;
      if (input.auto && d.shiftTimer <= 0 && d.gear >= 1) {
        const rpm = d.omega * RPM;
        if (rpm > gearbox.autoUpRpmFrac * engine.redlineRpm && d.gear < topGear
          && road * ratioOf(d.gear + 1) * RPM > 1.1 * downRpm) d.shift(d.gear + 1, wheel);
        // Ned kun når også motoren er lavt oppe: i en drift er farten over vejen lav, men baghjulene spinner
        // og holder motoren oppe – der skiftede den ned i 1. gear og ramte straks begrænseren (2026-12-16).
        else if (road * ratioOf(d.gear) * RPM < downRpm && rpm < downRpm && d.gear > 1
          && road * ratioOf(d.gear - 1) < 0.9 * redline) d.shift(d.gear - 1, wheel);
      }

      // Under et gearskift er koblingen trådt ned, og motoren holdes på hjulenes fart (rev-match).
      const ratio = ratioOf(d.gear);
      if (d.shiftTimer > 0) {
        d.shiftTimer -= dt;
        if (ratio !== 0) d.omega = clamp(Math.abs(wheel * ratio), idle, redline);
        out.clutchTorque = out.driveTorque = 0;
        return out;
      }

      // Koblingens indgreb: 1 = helt sluppet pedal.
      let engage = 1 - clamp(input.clutchPedal ?? 0, 0, 1);
      if (ratio === 0) engage = 0;
      let throttle = clamp(input.throttle ?? 0, 0, 1);
      if ((d.gear === 1 || d.gear === -1) && Math.abs(wheel) * def.wheelRadius < AUTO_CLUTCH_SPEED) {
        const bite = engine.idleRpm + throttle * (LAUNCH_RPM_FRAC * engine.redlineRpm - engine.idleRpm);
        engage = Math.min(engage, clamp((d.omega * RPM - bite) / LAUNCH_BITE_RPM, 0, 1));
      }

      // Motor: tomgangsregulator, fartbegrænser ved redline og friktion. Momentkurven er målt ved fuld gas
      // og har allerede friktionen med, så friktionen virker kun i takt med, at gassen slippes (motorbremse).
      throttle = Math.max(throttle, clamp((idle - d.omega) * RPM / 100, 0, 0.3));
      if (d.omega >= redline) throttle = 0;
      const friction = d.omega > 0 ? engine.frictionTorque * (1 - throttle) : 0;
      const te = engineTorque(d.omega * RPM, throttle, engine) - friction;

      // Kobling: det moment der netop udligner farten i dette trin (implicit, så det er stabilt),
      // begrænset af hvor meget koblingen kan overføre.
      const slip = d.omega - wheel * ratio;
      const invI = 1 / engine.inertia + (ratio * ratio * gearbox.efficiency) / drivenInertia;
      const cap = clutch.maxTorque * engage;
      const tc = clamp((slip / dt + te / engine.inertia) / invI, -cap, cap);

      d.omega += (te - tc) / engine.inertia * dt;
      d.omega = clamp(d.omega, 0.5 * idle, hardLimit);

      out.clutchTorque = tc;
      out.driveTorque = tc * ratio * gearbox.efficiency;
      return out;
    },
  };
  return d;
}
