// Dækmodel: forenklet Pacejka "magic formula" med normeret kombineret glid.
// Når hjulet spinner (stor slipRatio), deler længde- og sidekraften det samme greb,
// så sidegrebet falder – det er det, der gør power-over drift muligt.

/** Normeret magic formula: ≈ 1 ved x ≈ 1 (dækkets top), falder blødt bagefter. */
export function magicFormula(x, B, C, E) {
  const bx = B * x;
  return Math.sin(C * Math.atan(bx - E * (bx - Math.atan(bx))));
}

/**
 * Kræfter i hjulets egne akser (newton): fx frem, fy til venstre.
 * slipAngle i radianer (+ = hjulet glider mod venstre), slipRatio = (ω·R − v) / |v|.
 * `out` genbruges, så fysikken ikke laver nye objekter hvert trin.
 */
export function tireForces({ slipAngle, slipRatio, load, tire, isRear }, out = { fx: 0, fy: 0 }) {
  out.fx = 0;
  out.fy = 0;
  if (!(load > 0)) return out;
  const sx = slipRatio / tire.peakSlipRatio;
  const sy = slipAngle / (tire.peakSlipAngleDeg * Math.PI / 180);
  const s = Math.hypot(sx, sy);
  if (s < 1e-9) return out;
  const mu = tire.mu * (isRear ? tire.muRearFactor : 1);
  const f = mu * load * magicFormula(s, tire.B, tire.C, tire.E);
  out.fx = f * sx / s;
  out.fy = -f * sy / s;
  return out;
}
