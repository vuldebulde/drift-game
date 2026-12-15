// Firehjulstræk som Nissans ATTESA E-TS: baghjulene trækker, og en lamelkobling sender kraft frem, når
// baghjulene drejer hurtigere end forhjulene (hjulspin). Jo mere glid, jo mere frem – op til maxFront.
//
// awd = { maxFront, fullAtSlip }: maxFront er den største andel til forakslen (R34: 0,5 = 50:50), og
// fullAtSlip er det glid (baghjulenes overfart i forhold til forhjulene), hvor hele maxFront nås.
// Biler uden `awd` har baghjulstræk og sender intet frem.

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Andelen (0 … maxFront) af drivlinjens moment, der går til forhjulene. Fortegnet tæller ikke: bakgear deler ens. */
export function awdFrontShare(awd, rearOmega, frontOmega) {
  if (!awd) return 0;
  const rear = Math.abs(rearOmega), front = Math.abs(frontOmega);
  const slip = (rear - front) / Math.max(front, 1);   // ved stilstand regnes forhjulene som 1 rad/s
  return awd.maxFront * clamp01(slip / awd.fullAtSlip);
}
