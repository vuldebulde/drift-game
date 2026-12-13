// Drift-point, combo og penge. Ren logik uden three.js.
//
// Bilen drifter, når farten er over 20 km/t og vinklen er mellem 10° og 110°.
// Point pr. sekund = 400 · (vinkel/45°) · (fart/60 km/t) · multiplier.
// En combo bankes efter 1,5 s uden drift og tabes ved et hårdt sammenstød (> 4 m/s).

const MIN_SPEED_KMH = 20;
const MIN_ANGLE = 10, MAX_ANGLE = 110;
const BASE_POINTS = 400;
const BANK_AFTER = 1.5;           // s uden drift
const CRASH_SPEED = 4;            // m/s

/**
 * Hvor meget pointene ganges med, når combo'en har varet `seconds` sekunder.
 * Det er her, spillets "belønning for lange combos" bestemmes: hvor hurtigt den stiger, og hvor højt.
 * Standard: starter på 1, +0.5 hvert 2. sekund, højst 5.
 */
export function defaultMultiplier(seconds) {
  return Math.min(5, 1 + Math.floor(seconds / 2) * 0.5);
}

export function createScorer({ multiplierForComboTime = defaultMultiplier, pointsPerMoney = 10 } = {}) {
  const state = {
    comboPoints: 0, comboTime: 0, idleTime: 0, multiplier: 1,
    totalPoints: 0, money: 0, lastBank: 0,
  };
  let active = false;
  let leftover = 0;                // bankede point, der endnu ikke er blevet til en hel penge-enhed
  const events = [];

  function endCombo() {
    active = false;
    state.comboPoints = 0;
    state.comboTime = 0;
    state.idleTime = 0;
    state.multiplier = 1;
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

  return {
    state,
    /** Returnerer dette billedes events (arrayet genbruges – læs det med det samme). */
    update(dt, { speedKmh, driftAngleDeg, impactSpeed = 0 }) {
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
      state.multiplier = multiplierForComboTime(state.comboTime);
      if (drifting) {
        state.idleTime = 0;
        state.comboPoints += BASE_POINTS * (angle / 45) * (speedKmh / 60) * state.multiplier * dt;
      } else {
        state.idleTime += dt;
        if (state.idleTime >= BANK_AFTER - 1e-9) bank();
      }
      return events;
    },
  };
}
