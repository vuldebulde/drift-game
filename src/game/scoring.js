// Drift-point, combo, multiplier, tricks og penge. Ren logik uden three.js.
//
// Bilen drifter, når farten er over 20 km/t og vinklen er mellem 10° og 110°.
// Point pr. sekund = 400 · (vinkel/45°) · (fart/60 km/t) · multiplier.
// Multiplieren stiger af de point, man tjener i combo'en – langsomt i starten, så hurtigere og
// hurtigere – og starter forfra på ×1, når combo'en slutter (bank efter 1,5 s uden drift, eller
// tab ved et hårdt sammenstød). Tricks giver bonuspoint, og jo bedre de laves, jo flere.
// Trick-navnene er engelske, fordi de vises i spillet.
import { POINTS_PER_DOLLAR } from './rating.js';

const MIN_SPEED_KMH = 20;
const MIN_ANGLE = 10, MAX_ANGLE = 110;
const BASE_POINTS = 400;
export const BANK_AFTER = 1.5;     // s uden drift, før combo bankes (HUD-timeren bruger den)
// Et sammenstød er først et crash (combo'en tabes) over 10 m/s ind i væggen. Målt i simulering: snit på
// 4–8 m/s lader bilen beholde ~94 % af farten og køre videre; over ~11 m/s mister den næsten al fart.
const CRASH_SPEED = 10;            // m/s

export const MAX_MULTIPLIER = 10;
const STEP_POINTS = 1000;          // hvert multiplier-trin kræver 1.000 point mere end det forrige

const BIG_ANGLE = 60, BIG_ANGLE_REARM = 50, BIG_ANGLE_HOLD = 1;     // grader, grader, s
const SIDE_ANGLE = 15, CHANGE_WINDOW = 1.2;                         // grader, s
const LONG_DRIFT_EVERY = 5, LONG_DRIFT_BREAK = 0.5;                 // s, s
const TAP_MIN = 0.3, TAP_COOLDOWN = 1;                              // m/s, s

/** Point der skal til for at nå ×(n+1): 2.000, 5.000, 9.000, 14.000 … */
const threshold = n => (STEP_POINTS / 2) * n * (n + 3);

/** Multiplier og hvor langt man er mod næste trin (0..1) for et antal combo-point. */
export function multiplierFor(points) {
  let value = 1;
  while (value < MAX_MULTIPLIER && points >= threshold(value)) value++;
  if (value === MAX_MULTIPLIER) return { value, progress: 1 };
  const lo = threshold(value - 1), hi = threshold(value);
  return { value, progress: (points - lo) / (hi - lo) };
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function createScorer({ pointsPerMoney = POINTS_PER_DOLLAR } = {}) {
  const state = {
    comboPoints: 0, comboTime: 0, idleTime: 0, driftTime: 0,
    multiplier: 1, multiplierProgress: 0,
    totalPoints: 0, money: 0, lastBank: 0,
  };
  let active = false;
  let leftover = 0;                // bankede point, der endnu ikke er blevet til en hel penge-enhed
  const events = [];

  // Trick-tilstand
  let bigHold = 0, bigPeak = 0, bigArmed = true;
  let side = 0, sidePeak = 0, sinceSide = 0;        // nuværende side (±1), største vinkel på den, tid siden ≥ 15°
  let longPaid = 0;
  let tapCooldown = 0;

  function resetTricks() {
    bigHold = 0; bigPeak = 0; bigArmed = true;
    side = 0; sidePeak = 0; sinceSide = 0;
    longPaid = 0;
  }

  function endCombo() {
    active = false;
    state.comboPoints = 0;
    state.comboTime = 0;
    state.idleTime = 0;
    state.driftTime = 0;
    state.multiplier = 1;
    state.multiplierProgress = 0;
    resetTricks();
  }

  function addPoints(points) {
    state.comboPoints += points;
    const m = multiplierFor(state.comboPoints);
    if (m.value > state.multiplier) events.push({ type: 'multiplier', value: m.value, points: 0 });
    state.multiplier = m.value;
    state.multiplierProgress = m.progress;
  }

  function trick(name, base) {
    const points = Math.round(base * state.multiplier);
    events.push({ type: 'trick', name, points });
    addPoints(points);
  }

  function bank() {
    const points = Math.round(state.comboPoints);
    state.totalPoints += points;
    state.lastBank = points;
    const sum = points + leftover;
    state.money += Math.floor(sum / pointsPerMoney);
    leftover = sum % pointsPerMoney;
    events.push({ type: 'bank', points });
    endCombo();
  }

  function updateTricks(dt, angle, signed, drifting, speedKmh, impactSpeed, impactRear) {
    // Big Angle: hold ≥ 60° i 1 s. Betaler (vinkel/60)² · 600, én gang pr. gang man går derop.
    if (drifting && angle >= BIG_ANGLE) {
      bigHold += dt;
      bigPeak = Math.max(bigPeak, angle);
      if (bigArmed && bigHold >= BIG_ANGLE_HOLD) {
        bigArmed = false;
        trick('Big Angle', 600 * (bigPeak / BIG_ANGLE) ** 2);
      }
    } else if (angle < BIG_ANGLE_REARM) {
      bigHold = 0; bigPeak = 0; bigArmed = true;
    }

    // Drift Change: fra ≥ 15° til den ene side til ≥ 15° til den anden inden for 1,2 s.
    sinceSide += dt;
    if (drifting && angle >= SIDE_ANGLE) {
      const s = Math.sign(signed);
      if (side !== 0 && s !== side && sinceSide <= CHANGE_WINDOW) {
        trick('Drift Change', 15 * sidePeak * (2 - sinceSide / CHANGE_WINDOW));
      }
      if (s !== side) sidePeak = 0;
      side = s;
      sidePeak = Math.max(sidePeak, angle);
      sinceSide = 0;
    }

    // Long Drift: hvert 5. sekund uden pause (> 0,5 s), og hver gang mere end sidst.
    if (state.idleTime >= LONG_DRIFT_BREAK) { state.driftTime = 0; longPaid = 0; }
    else state.driftTime += dt;
    if (state.driftTime >= (longPaid + 1) * LONG_DRIFT_EVERY) {
      longPaid++;
      trick('Long Drift', 500 + 250 * (longPaid - 1));
    }

    // Wall Tap: bagenden rører væggen under drift. Mere ved større vinkel og fart, og et let, kontrolleret
    // tap giver mest (×1,5 ved 0 m/s ned til ×0,5 ved crash-grænsen). Højst én pr. sekund.
    tapCooldown -= dt;
    if (drifting && impactRear && impactSpeed >= TAP_MIN && impactSpeed <= CRASH_SPEED && tapCooldown <= 0) {
      tapCooldown = TAP_COOLDOWN;
      const soft = clamp(1.5 - impactSpeed / CRASH_SPEED, 0.5, 1.5);
      trick('Wall Tap', 1000 * clamp(angle / 45, 0.5, 2) * clamp(speedKmh / 60, 0.5, 1.5) * soft);
    }
  }

  return {
    state,
    /**
     * Banker en igangværende combo med det samme – når man forlader banen. Uden combo (eller lige efter en
     * tabt) sker intet. Returnerer events som update (arrayet genbruges).
     */
    bankNow() {
      events.length = 0;
      if (active && Math.round(state.comboPoints) > 0) bank();
      else endCombo();
      return events;
    },
    /** Returnerer dette billedes events (arrayet genbruges – læs det med det samme). */
    update(dt, { speedKmh, driftAngleDeg, impactSpeed = 0, impactRear = false }) {
      events.length = 0;
      if (active && impactSpeed > CRASH_SPEED) {
        events.push({ type: 'lost', points: Math.round(state.comboPoints) });
        endCombo();
        return events;
      }

      const angle = Math.abs(driftAngleDeg);
      const drifting = speedKmh > MIN_SPEED_KMH && angle >= MIN_ANGLE && angle <= MAX_ANGLE;
      if (drifting && !active) {
        active = true;
        events.push({ type: 'start', points: 0 });
      }
      if (!active) return events;

      state.comboTime += dt;
      if (drifting) {
        state.idleTime = 0;
        addPoints(BASE_POINTS * (angle / 45) * (speedKmh / 60) * state.multiplier * dt);
      } else {
        state.idleTime += dt;
      }
      updateTricks(dt, angle, driftAngleDeg, drifting, speedKmh, impactSpeed, impactRear);
      if (!drifting && state.idleTime >= BANK_AFTER - 1e-9) bank();
      return events;
    },
  };
}
