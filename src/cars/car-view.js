// Viser fysik-tilstanden på 3D-modellen: interpolerer mellem to fysiktrin (så 120 Hz-fysik ser
// glat ud ved enhver skærmfrekvens), lægger karosseriets heave/pitch/roll på, og drejer hjulene.
//
// Modellens akser følger fysikken: +z frem, +x venstre, y op; rod-origo ligger i tyngdepunktet ved jorden.

const G = 9.81;
const TAU = 2 * Math.PI;
const ORDER = ['fl', 'fr', 'rl', 'rr'];

const lerp = (a, b, t) => a + (b - a) * t;
const wrapPi = v => v - TAU * Math.floor((v + Math.PI) / TAU);
const lerpAngle = (a, b, t) => a + wrapPi(b - a) * t;

/** Kopierer det, bil-visningen bruger, over i `out` (genbruges hvert trin). */
export function copyPose(state, out) {
  out.x = state.x; out.z = state.z; out.yaw = state.yaw;
  out.heave = state.heave; out.pitch = state.pitch; out.roll = state.roll;
  for (let i = 0; i < 4; i++) {
    const s = state.wheels[i], o = out.wheels[i];
    o.omega = s.omega; o.steer = s.steer; o.compression = s.compression;
  }
  return out;
}

export function createPose() {
  return {
    x: 0, z: 0, yaw: 0, heave: 0, pitch: 0, roll: 0,
    wheels: [0, 1, 2, 3].map(() => ({ omega: 0, steer: 0, compression: 0 })),
  };
}

export function createCarView(model, def) {
  const { root, body } = model;
  const wheels = ORDER.map(k => model.wheels[k]);
  const bodyY = body.position.y;
  const wheelY = wheels.map(w => w.steer.position.y);

  // Hjulenes placering fra tyngdepunktet (som i fysikken) og fjedrenes sammentrykning i hvile.
  const a = def.frontAxleToCg, b = def.wheelbase - a;
  const wx = [a, a, -b, -b];
  const wy = [def.trackFront / 2, -def.trackFront / 2, def.trackRear / 2, -def.trackRear / 2];
  const k = [def.suspension.springFront, def.suspension.springFront, def.suspension.springRear, def.suspension.springRear];
  const staticComp = wx.map((_, i) => def.mass * G * (i < 2 ? b : a) / def.wheelbase / 2 / k[i]);
  const spinAngle = [0, 0, 0, 0];

  return {
    sync(prev, curr, alpha, frameDt = 0) {
      root.position.x = lerp(prev.x, curr.x, alpha);
      root.position.z = lerp(prev.z, curr.z, alpha);
      root.rotation.y = lerpAngle(prev.yaw, curr.yaw, alpha);

      const heave = lerp(prev.heave, curr.heave, alpha);
      const pitch = lerp(prev.pitch, curr.pitch, alpha);
      const roll = lerp(prev.roll, curr.roll, alpha);
      body.position.y = bodyY + heave;
      body.rotation.x = pitch;
      body.rotation.z = roll;

      for (let i = 0; i < 4; i++) {
        const w = wheels[i], p = prev.wheels[i], c = curr.wheels[i];
        if (i < 2) w.steer.rotation.y = lerp(p.steer, c.steer, alpha);
        spinAngle[i] = wrapPi(spinAngle[i] + lerp(p.omega, c.omega, alpha) * frameDt);
        w.spin.rotation.x = spinAngle[i];
        // Hjulet bliver på jorden, indtil fjederen er helt udstrakt – så hænger det med karosseriet.
        const comp = lerp(p.compression, c.compression, alpha);
        const mount = heave - pitch * wx[i] + roll * wy[i];
        const lift = comp <= 0 ? Math.max(0, mount - staticComp[i]) : 0;
        w.steer.position.y = wheelY[i] + lift;
      }
    },
  };
}
