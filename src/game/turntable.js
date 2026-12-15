// Drejeskiven i menuen og garagen: bilen drejer langsomt af sig selv og kan drejes med musen.
// Efter et træk venter den lidt, før den drejer videre af sig selv, så man kan se det, man drejede hen til.

const RAD_PER_PX = 0.008;          // et træk over en halv skærm (≈ 600 px) drejer bilen knap en omgang
const MAX_DT = 0.1;                // en skjult fane giver ét langt billede: bilen må ikke springe

/** autoSpeed i rad/s; resumeAfter i sekunder efter, man slipper. */
export function createTurntable({ autoSpeed = 0.3, resumeAfter = 2 } = {}) {
  let yaw = 0;
  let holding = false;
  let still = resumeAfter;         // tid siden sidste træk; fra start drejer den straks

  return {
    get yaw() { return yaw; },
    drag(dxPx) {
      holding = true;
      still = 0;
      yaw += dxPx * RAD_PER_PX;
    },
    release() {
      holding = false;
      still = 0;
    },
    update(dt) {
      if (holding) return;
      const step = Math.min(dt, MAX_DT);
      still += step;
      if (still >= resumeAfter) yaw += autoSpeed * step;
    },
  };
}
