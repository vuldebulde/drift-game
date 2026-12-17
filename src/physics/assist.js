/**
 * Drift-hjælp: lægger modstyring, yaw-dæmpning og et kort "grebstab" bag på
 * spillerens input, så drift føles let på de høje niveauer.
 *
 * β (glidevinklen) er state.driftAngle i grader: atan2(vLat, vLong) ved tyngdepunktet.
 * Positiv β = bilen glider mod venstre = modstyring mod venstre (positiv styring).
 */

export const ASSIST_LEVELS = {
  high:   { counterSteer: 0.9, yawDamping: 1400, spinGuardDeg: 55, initiation: 0.25, powerCutDeg: 50, weakCarHelp: { targetRatio: 1.2, powerCutDeg: 45 }, strongCar: { fromRatio: 1.3, powerCutDeg: 40 }, sustainCut: { fromDeg: 30, seconds: 4 }, tractionControl: true },
  // Medium+: High uden gas-afbrydelse – kraften tages aldrig. En doseret drift holder, så længe man vil, men fuld
  // gas i en stærk bil kan snurre den rundt som på Medium. (Med mindre modstyring, fx 0,75, eller et svagere
  // spark, 0,2, faldt en doseret drift af efter 5–10 s: testen kører uden spillerens egen modstyring.)
  mediumPlus: { counterSteer: 0.9, yawDamping: 1400, spinGuardDeg: 55, initiation: 0.25, powerCutDeg: Infinity, weakCarHelp: { targetRatio: 1.2, powerCutDeg: Infinity }, tractionControl: true },
  medium: { counterSteer: 0.6, yawDamping: 800,  spinGuardDeg: 70, initiation: 0.15, powerCutDeg: Infinity, weakCarHelp: null },
  low:    { counterSteer: 0.3, yawDamping: 300,  spinGuardDeg: 85, initiation: 0,    powerCutDeg: Infinity, weakCarHelp: null },
  off:    { counterSteer: 0,   yawDamping: 0,    spinGuardDeg: Infinity, initiation: 0, powerCutDeg: Infinity, weakCarHelp: null },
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
// En meget stærk bil (tunet, del 3) kan holde driften med 20 % af kraften: afbrydelsen regnes i forhold til
// bilens kraft over CUT_REF_RATIO (lige over Mustangen, den stærkeste fabriksbil), så den trækker som en fabriksbil.
const CUT_REF_RATIO = 2;
const POWER_CUT_RELEASE_DEG = 5;
const LIFT_THROTTLE = 0.2;
// Hjælp til svage biler (kun High): en bil, der ikke selv har kraft til at holde baghjulene glidende,
// får baggrebet sænket, mens den glider på gassen – som om den havde kraften. Biler med kraft nok
// (Supraen, konceptbilen) får faktor 1 og mærker intet. Til gengæld tager gas-afbrydelsen kraften
// tidligere (weakCarHelp.powerCutDeg), ellers finder en hjulpet bil en ligevægt lige under 50° og
// drifter af sig selv, så længe man holder gassen.
const HELP_FROM_DEG = 5;
// Stærke biler (kun High, del 3): en tunet bil med meget mere kraft end fabrikken (powerRatio ≥ strongCar.fromRatio)
// finder samme slags ligevægt lige under 50° og driver for evigt på fuld gas. Den får gas-afbrydelsen ved 40°.
// Fabriksbilerne ligger under 1,3 (Supraen 1,27) – undtagen Mustangen (≈ 2,0).
// Antispin (kun High): kører bilen næsten lige, og spilleren hverken styrer eller trækker håndbremsen, holdes
// baghjulenes spin nede, så kraften går i vejen. Ellers fandt en stærk bil (Mustangen) en løkke: gassen kom
// tilbage efter gas-afbrydelsen, hjulene spandt op i 1. gear, bilen kastede sig sidelæns, og gassen blev taget
// igen – 30 km/t med fuld gas. Gassen skæres hurtigt og gives langsomt tilbage; efter en gas-afbrydelse
// starter den fra afbrydelsens niveau i stedet for at springe til fuld gas.
const TC_SLIP = 0.2;              // baghjulenes slipRatio, hvor antispinnen begynder at tage gas
const TC_DOWN = 6;                // pr. sekund
const TC_UP = 1;                  // pr. sekund
const TC_MAX_DEG = 5;             // over denne glidevinkel kan det være en drift: ingen antispin
const TC_MAX_YAW = 0.35;          // rad/s – drejer bilen hurtigere, er et drift på vej: ingen antispin
const TC_STEER = 0.2;             // styrer spilleren mere end dette, vil han dreje eller drifte: ingen antispin
// Holdt glid (kun High, del 3): en fast vinkel flytter bare ligevægten ned under grænsen – en delvist tunet bil
// fandt én lige under 45°, 40° eller lavere og drev af sig selv. Glider bilen over sustainCut.fromDeg på fuld gas,
// uden at spilleren styrer, i sustainCut.seconds, tages kraften. At dosere gassen eller styre starter uret forfra.
// Under 30° tæller det ikke: dér ligger en drift, som spilleren doserer (fuld gas under 30°, mindre over).
const FULL_THROTTLE = 0.9;
const G = 9.81;
const ratios = new WeakMap();

/**
 * Bilens kraft til at holde en drift: trækkraften i 2. gear ved motorens største moment delt med
 * baghjulenes greb, når bilen holder stille. Over ca. 1,2 kan bilen selv; Supraen ≈ 1,27, AE86'en ≈ 0,93.
 * En bil uden motor-data (fx en ren geometri i testene) giver Infinity: ingen hjælp.
 */
export function powerRatio(car) {
  if (!car?.engine) return Infinity;
  let r = ratios.get(car);
  if (r === undefined) {
    const peak = Math.max(...car.engine.torqueCurve.map(([, nm]) => nm));
    const { ratios: gears, finalDrive, efficiency } = car.gearbox;
    const pull = peak * gears[1] * finalDrive * efficiency / car.wheelRadius;
    const rearGrip = car.mass * G * (car.frontAxleToCg / car.wheelbase) * car.tire.mu * car.tire.muRearFactor;
    r = pull / rearGrip;
    ratios.set(car, r);
  }
  return r;
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * Modstyringen bruger glidningen ved forakslen (dér hvor hjulene sidder): så peger
 * forhjulene næsten derhen hvor fronten kører, og bilen bliver ved at dreje i driften.
 * Den slås kun til når baghjulene glider – i et almindeligt sving med greb gør den intet.
 *
 * initiationTimer: > 0 = grebstabet kører, 0 = klar, < 0 = brugt; venter på at
 * spilleren slipper (så et holdt håndbremse-tryk kun giver ét spark).
 *
 * car: bilens fysik (fx CAR_CONCEPT.physics). Geometrien ({ frontAxleToCg, wheelbase }) bruges til modstyringen,
 * motor, gearkasse og dæk til hjælpen til svage biler (se powerRatio).
 * powerCut: forrige trins `powerCut` (gas-afbrydelsen husker sin tilstand). Ganges throttleFactor på gassen.
 * traction: forrige trins `traction` (antispinnens gasniveau, 1 = fuld gas).
 * slideTime: forrige trins `slideTime` (hvor længe et glid er holdt på fuld gas uden styring).
 */
export function computeAssist(state, rawSteer, throttle, handbrake, level, maxSteerRad,
  initiationTimer = 0, dt = 1 / 120, car = { frontAxleToCg: 0, wheelbase: 0 }, powerCut = false, traction = 1, slideTime = 0) {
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
  const slide = Math.abs(betaDeg);
  const help = a.weakCarHelp;
  const weak = help ? Math.min(1, powerRatio(car) / help.targetRatio) : 1;

  const sustain = a.sustainCut;
  const held = sustain && throttle > FULL_THROTTLE && Math.abs(rawSteer) < TC_STEER && slide > sustain.fromDeg;
  const heldTime = held ? slideTime + dt : 0;

  let cut = powerCut;
  const strong = a.strongCar && powerRatio(car) >= a.strongCar.fromRatio;
  const cutDeg = weak < 1 ? help.powerCutDeg : strong ? a.strongCar.powerCutDeg : a.powerCutDeg;
  if (cut) {
    if (throttle < LIFT_THROTTLE || slide < POWER_CUT_RELEASE_DEG) cut = false;
  } else if ((slide > cutDeg || (held && heldTime >= sustain.seconds)) && throttle > 0.5) {
    cut = true;
  }
  // Er kraften taget, skal hjælpen heller ikke lade som om, bilen har den (ellers drejer en tung bil videre rundt).
  const helping = weak < 1 && !cut && (timer > 0 || (slide > HELP_FROM_DEG && throttle > 0.5));
  const rearGripFactor = (timer > 0 ? 1 - a.initiation : 1) * (helping ? weak : 1);
  const cutFactor = POWER_CUT_FACTOR * Math.min(1, CUT_REF_RATIO / powerRatio(car));
  let tc = 1;
  if (cut) tc = cutFactor;
  else if (a.tractionControl) {
    const spin = Math.max(state.wheels?.[2]?.slipRatio ?? 0, state.wheels?.[3]?.slipRatio ?? 0);
    const watching = moving && slide < TC_MAX_DEG && Math.abs(state.yawRate) < TC_MAX_YAW
      && Math.abs(rawSteer) < TC_STEER && handbrake < 0.5 && timer <= 0;
    // Uden for antispinnens område gives gassen også kun gradvist tilbage, så den aldrig springer til fuld gas.
    tc = clamp(traction + (watching && spin > TC_SLIP ? -TC_DOWN : TC_UP) * dt, cutFactor, 1);
  }
  const throttleFactor = tc;

  return { steerAngle, yawAssistTorque, rearGripFactor, initiationTimer: timer, powerCut: cut, throttleFactor, traction: tc, slideTime: heldTime };
}
