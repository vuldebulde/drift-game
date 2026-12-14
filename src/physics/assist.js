/**
 * Drift-hjælp: lægger modstyring, yaw-dæmpning og et kort "grebstab" bag på
 * spillerens input, så drift føles let på de høje niveauer.
 *
 * β (glidevinklen) er state.driftAngle i grader: atan2(vLat, vLong) ved tyngdepunktet.
 * Positiv β = bilen glider mod venstre = modstyring mod venstre (positiv styring).
 */

export const ASSIST_LEVELS = {
  high:   { counterSteer: 0.9, yawDamping: 1400, spinGuardDeg: 55, initiation: 0.25, powerCutDeg: 50 },
  medium: { counterSteer: 0.6, yawDamping: 800,  spinGuardDeg: 70, initiation: 0.15, powerCutDeg: Infinity },
  low:    { counterSteer: 0.3, yawDamping: 300,  spinGuardDeg: 85, initiation: 0,    powerCutDeg: Infinity },
  off:    { counterSteer: 0,   yawDamping: 0,    spinGuardDeg: Infinity, initiation: 0, powerCutDeg: Infinity },
};

const DEG = Math.PI / 180;
const MIN_SPEED = 3;              // m/s – under dette er glidevinklen bare støj
const SLIDE_FROM_DEG = 4;         // baghjulenes glidevinkel hvor modstyringen begynder…
const SLIDE_FULL_DEG = 10;        // …og hvor den er fuldt slået til
const DAMP_FROM_DEG = 8;
const SPIN_GUARD_GAIN = 3;
const SPIN_GUARD_RAMP_DEG = 20;   // spin-vagten bygges op over de sidste 20° før grænsen
const INITIATION_TIME = 0.4;      // s
const THROTTLE_KICK_SPEED = 30 / 3.6;
// Gas-afbrydelse (kun High): når glidet bliver for stort på fuld gas, tager hjælpen kraften, så baghjulene
// får greb og bilen retter sig op. Kraften kommer først igen, når spilleren slipper speederen eller bilen
// er næsten lige – ellers ville afbrydelsen og gassen skiftes til at holde driften i gang af sig selv.
const POWER_CUT_FACTOR = 0.2;
const POWER_CUT_RELEASE_DEG = 5;
const LIFT_THROTTLE = 0.2;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * Modstyringen bruger glidningen ved forakslen (dér hvor hjulene sidder): så peger
 * forhjulene næsten derhen hvor fronten kører, og bilen bliver ved at dreje i driften.
 * Den slås kun til når baghjulene glider – i et almindeligt sving med greb gør den intet.
 *
 * initiationTimer: > 0 = grebstabet kører, 0 = klar, < 0 = brugt; venter på at
 * spilleren slipper (så et holdt håndbremse-tryk kun giver ét spark).
 *
 * car: bilens geometri ({ frontAxleToCg, wheelbase }) – fx CAR_CONCEPT.physics.
 * powerCut: forrige trins `powerCut` (gas-afbrydelsen husker sin tilstand). Ganges throttleFactor på gassen.
 */
export function computeAssist(state, rawSteer, throttle, handbrake, level, maxSteerRad,
  initiationTimer = 0, dt = 1 / 120, car = { frontAxleToCg: 0, wheelbase: 0 }, powerCut = false) {
  const a = ASSIST_LEVELS[level] ?? ASSIST_LEVELS.off;
  const moving = state.speed > MIN_SPEED;
  const betaDeg = moving ? state.driftAngle : 0;

  let counter = 0;
  if (moving && a.counterSteer > 0) {
    const s = Math.sin(state.yaw), c = Math.cos(state.yaw);
    const vLong = Math.abs(state.vx * s + state.vz * c);
    const vLat = state.vx * c - state.vz * s;
    const front = Math.atan2(vLat + state.yawRate * car.frontAxleToCg, vLong);
    const rear = Math.atan2(vLat - state.yawRate * (car.wheelbase - car.frontAxleToCg), vLong);
    const sliding = clamp((Math.abs(rear) / DEG - SLIDE_FROM_DEG) / (SLIDE_FULL_DEG - SLIDE_FROM_DEG), 0, 1);
    counter = a.counterSteer * sliding * front;
  }
  const steerAngle = clamp(rawSteer * maxSteerRad + counter, -maxSteerRad, maxSteerRad);

  // Dæmp kun når drejningen gør glidningen større: positiv yawRate gør β mindre.
  let yawAssistTorque = 0;
  if (Math.abs(betaDeg) > DAMP_FROM_DEG && betaDeg * state.yawRate < 0) {
    const guard = clamp((Math.abs(betaDeg) - (a.spinGuardDeg - SPIN_GUARD_RAMP_DEG)) / SPIN_GUARD_RAMP_DEG, 0, 1);
    yawAssistTorque = -a.yawDamping * (1 + (SPIN_GUARD_GAIN - 1) * guard) * state.yawRate;
  }

  const trigger = handbrake > 0.5
    || (throttle > 0.5 && Math.abs(rawSteer) > 0.5 && state.speed > THROTTLE_KICK_SPEED);
  let timer = initiationTimer;
  if (timer > 0) {
    timer -= dt;
    if (timer <= 0) timer = trigger ? -1 : 0;
  } else if (timer < 0) {
    if (!trigger) timer = 0;
  } else if (trigger && a.initiation > 0) {
    timer = INITIATION_TIME;
  }
  const rearGripFactor = timer > 0 ? 1 - a.initiation : 1;

  let cut = powerCut;
  const slide = Math.abs(betaDeg);
  if (cut) {
    if (throttle < LIFT_THROTTLE || slide < POWER_CUT_RELEASE_DEG) cut = false;
  } else if (slide > a.powerCutDeg && throttle > 0.5) {
    cut = true;
  }
  const throttleFactor = cut ? POWER_CUT_FACTOR : 1;

  return { steerAngle, yawAssistTorque, rearGripFactor, initiationTimer: timer, powerCut: cut, throttleFactor };
}
