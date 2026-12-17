// Firehjulstræk som Nissans ATTESA E-TS: baghjulene trækker, og en lamelkobling sender kraft frem, når
// baghjulene drejer hurtigere end forhjulene (hjulspin). Jo mere glid, jo mere frem – op til maxFront.
//
// awd = { maxFront, fullAtSlip, openAtLateralG? }: maxFront er den største andel til forakslen (R34: 0,5 = 50:50),
// og fullAtSlip er det glid (baghjulenes overfart i forhold til forhjulene), hvor hele maxFront nås.
// openAtLateralG: den rigtige ATTESA E-TS måler også sidekræfterne med en G-sensor. Her slipper koblingen
// forhjulene gradvist, jo større sideværts G (helt ved openAtLateralG), så firehjulstrækket hjælper ligeud og ud
// af et sving, men ikke trækker bilen lige midt i en drift. Uden den tæller sidekræfterne ikke.
// Biler uden `awd` har baghjulstræk og sender intet frem.

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * Andelen (0 … maxFront) af drivlinjens moment, der går til forhjulene. Fortegnet tæller ikke: bakgear deler ens.
 * lateralG: bilens sideværts acceleration i g (fortegnet tæller ikke).
 */
/** Opsætningen, R34'en har fra fabrikken, og som en ombygning til firehjulstræk (del 3) giver andre biler. */
export const AWD_STANDARD = Object.freeze({ maxFront: 0.5, fullAtSlip: 0.1, openAtLateralG: 0.3 });

export function awdFrontShare(awd, rearOmega, frontOmega, lateralG = 0) {
  if (!awd) return 0;
  const rear = Math.abs(rearOmega), front = Math.abs(frontOmega);
  const slip = (rear - front) / Math.max(front, 1);   // ved stilstand regnes forhjulene som 1 rad/s
  const coupling = awd.openAtLateralG ? 1 - clamp01(Math.abs(lateralG) / awd.openAtLateralG) : 1;
  return awd.maxFront * clamp01(slip / awd.fullAtSlip) * coupling;
}
