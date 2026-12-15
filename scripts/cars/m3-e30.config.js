// BMW M3 E30 af Martin Trafas (CC BY 4.0): 117k trekanter og 4096 px-teksturer rå. High beholder geometrien og
// får 2048 px-teksturer; Light slankes til 50k. Meshene hedder kun Object_0 …, så vægtene rammer materialerne.
// Lak, sort underdel og ruder ligger i lag (som på AE86'en) og bevarer mest; kabinen, hjulene og bremserne
// ses mindst.
export default {
  src: 'mockups/sketchfab-raw/free-bmw-m3-e30/free-bmw-m3-e30.glb',
  out: 'public/assets/cars/m3-e30',
  high: { budget: 150000, maxTexture: 2048 },
  light: { budget: 50000, maxTexture: 1024 },
  weights: {
    Brembo: 0.2, Brake_Disc: 0.2, TIRE: 0.4, _RIM: 0.5, REFLECTOR: 0.5, PLASTIC: 0.6,
    CHROME: 1, EMBLEMS: 1, LENS: 1.5, BLACKOUT: 2, WINDOWS: 3, PAINT: 3,
  },
};
