// Dækeffekter: finder hvert hjuls kontaktpunkt i verden og lægger dækspor og røg der, hvor dækket glider.
// Røgen kommer fra baghjulene i forhold til glid og hjulspin – fra forhjulene kun ved kraftigt glid.
import { createSkidmarks, skidIntensity } from './skidmarks.js';
import { createSmoke } from './smoke.js';

const REAR_RATE = 36;        // puffer pr. sekund pr. baghjul ved fuldt glid
const FRONT_RATE = 30;       // pr. forhjul ved fuldt glid
const FRONT_FROM = 0.6;      // forhjulene ryger først over denne intensitet
const SLIDE_FULL = 6;        // m/s – dækket glider så hurtigt hen over asfalten, at røgen er fuld
const SMOKE_Y = 0.25;        // m – røgen starter ved dækkets nederste halvdel
const CARRY = 0.35;          // røgen får en del af bilens fart med

/**
 * def: bilens fysik-data (hjulplacering). update(dt, pose, state) hvert billede, hvor pose er den viste
 * placering { x, z, yaw } og state er fysikkens tilstand (fart og hjul). `ambient` er himlens lys
 * (lysmiljøets SH-koefficienter), som røgen belyses med. `overlay` sendes videre til røgen (se smoke.js).
 */
export function createTireFx(scene, def, { camera = null, random = Math.random, ambient, overlay = null } = {}) {
  const skid = createSkidmarks(scene, { maxSegments: 4000 });
  const smoke = createSmoke(scene, { maxParticles: 600, camera, random, ambient, overlay });

  // Hjulenes placering fra tyngdepunktet: x frem, y venstre (samme som fysikken).
  let wx, wy;
  function setCar(car) {
    const a = car.frontAxleToCg, b = car.wheelbase - a;
    wx = [a, a, -b, -b];
    wy = [car.trackFront / 2, -car.trackFront / 2, car.trackRear / 2, -car.trackRear / 2];
  }
  setCar(def);

  function update(dt, pose, state) {
    const sin = Math.sin(pose.yaw), cos = Math.cos(pose.yaw);
    for (let i = 0; i < 4; i++) {
      const w = state.wheels[i];
      // frem = (sin, cos), venstre = (cos, −sin)
      const x = pose.x + sin * wx[i] + cos * wy[i];
      const z = pose.z + cos * wx[i] - sin * wy[i];
      const k = skidIntensity(w);
      skid.add(i, x, z, k);
      if (k <= 0) continue;

      const rate = i >= 2 ? REAR_RATE * k : FRONT_RATE * Math.max(0, (k - FRONT_FROM) / (1 - FRONT_FROM));
      if (rate <= 0) continue;
      // Hvor hurtigt dækket glider hen over asfalten: sidelæns glid og hjulspin (også når bilen står stille).
      const v = state.speed;
      const slide = Math.hypot(v * Math.sin(Math.abs(w.slipAngle)), Math.abs(w.slipRatio) * Math.max(v, 1));
      const amount = rate * Math.min(1, slide / SLIDE_FULL) * dt;
      smoke.emit(x, SMOKE_Y, z, state.vx * CARRY, state.vz * CARRY, amount);
    }
    skid.update(dt);
    smoke.update(dt);
  }

  return { update, setCar, meshes: [skid.mesh, smoke.mesh] };
}
