// Udstillingsgulvet i startmenuen og garagen: et rundt gulv i studielyset, hvis kant glider ud i
// baggrunden (ingen hård kant), og kameraet, der stiller bilen til højre for menuen.
import * as THREE from 'three';

/** Bilens midte (bilen står i origo; midten er cirka i hjulnavs-højde). */
export const CAR_CENTRE = new THREE.Vector3(0, 0.55, 0);

const FOV = 30;                     // smal linse: bilen ser ud som på et produktbillede, ikke forvrænget
// across/up: hvor bilens midte står på skærmen (0 = venstre/bund, 1 = højre/top).
// Garagen står lidt tættere på, og bilen lidt højere, fordi bil-felterne ligger forneden.
const PLACES = {
  menu:   { distance: 10.5, height: 1.6, across: 0.66, up: 0.5 },
  garage: { distance: 9.2,  height: 1.5, across: 0.63, up: 0.56 },
};

const RADIUS = 16;                  // m
const SOLID = 0.04;                 // gulvet er fast lige under bilen og mørkner jævnt udad (en lyskegle) …
const GONE = 0.97;                  // … og er glidt helt ud lige før kanten
const FALLOFF = 2.4;                // se fadeTexture
const ALPHA_SIZE = 128;

/**
 * Gulvets kant som alpha-tekstur: 1 i midten, glider blødt ned til 0 ved kanten. Kurven er opløftet i
 * FALLOFF, fordi tonemappingen får halvt gennemsigtigt til at se næsten fuldt lyst ud: uden den sker hele
 * den synlige udtoning i den sammenpressede bagkant, og gulvet får en skarp horisont.
 */
function fadeTexture() {
  const data = new Uint8Array(ALPHA_SIZE * ALPHA_SIZE * 4);
  for (let y = 0; y < ALPHA_SIZE; y++) {
    for (let x = 0; x < ALPHA_SIZE; x++) {
      const r = Math.hypot((x + 0.5) / ALPHA_SIZE - 0.5, (y + 0.5) / ALPHA_SIZE - 0.5) * 2;
      const t = THREE.MathUtils.clamp((r - SOLID) / (GONE - SOLID), 0, 1);
      const a = Math.round(255 * (1 - t * t * (3 - 2 * t)) ** FALLOFF);
      data.fill(a, (y * ALPHA_SIZE + x) * 4, (y * ALPHA_SIZE + x) * 4 + 4);
    }
  }
  const tex = new THREE.DataTexture(data, ALPHA_SIZE, ALPHA_SIZE, THREE.RGBAFormat);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createShowroom(scene) {
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(RADIUS, 96),
    new THREE.MeshStandardMaterial({
      color: 0x2b2e33, roughness: 0.55, metalness: 0, alphaMap: fadeTexture(), transparent: true,
    }),
  );
  floor.name = 'showroom-floor';
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.002;          // over drift-pladsen (som er skjult, men for en sikkerheds skyld)
  floor.receiveShadow = true;
  scene.add(floor);

  const target = new THREE.Vector3();

  return {
    setVisible(visible) { floor.visible = !!visible; },

    /**
     * Stiller kameraet foran bilen, så bilens midte står `across` inde fra venstre og `up` oppe fra bunden.
     * Kameraet drejes kun til siden og op/ned (ingen rulning), så horisonten står vandret i alle formater.
     */
    frame(camera, place) {
      const p = PLACES[place];
      if (camera.fov !== FOV) {
        camera.fov = FOV;
        camera.updateProjectionMatrix();
      }
      camera.up.set(0, 1, 0);
      camera.position.set(0, p.height, p.distance);
      target.copy(CAR_CENTRE).sub(camera.position);

      const tanV = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
      const tanH = tanV * camera.aspect;
      const dh = Math.hypot(target.x, target.z);       // vandret afstand til bilens midte
      const dy = target.y;                             // lodret (negativ: kameraet står højere)
      const delta = Math.atan((2 * p.up - 1) * tanV);  // hvor langt over billedets midte bilen skal stå
      const k = (2 * p.across - 1) * tanH * Math.cos(delta);
      // Drejet til siden (beta), så bilens midte rammer `across` (udledt af den perspektiviske projektion).
      const beta = Math.asin(THREE.MathUtils.clamp(k * Math.hypot(dh, dy) / (dh * Math.sqrt(1 + k * k)), -1, 1));
      const forward = dh * Math.cos(beta);
      const yawToCar = Math.atan2(-target.x, -target.z);
      camera.rotation.set(Math.atan2(dy, forward) - delta, yawToCar + beta, 0, 'YXZ');
      camera.updateMatrixWorld();
    },
  };
}
