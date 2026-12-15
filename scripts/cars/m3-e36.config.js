// BMW M3 E36 af Martin Trafas (CC BY 4.0): 67k trekanter rå. High beholder geometrien og får 2048 px-teksturer;
// Light slankes til 50k. Hjulene (fælgens to farver, dækket og fælgens teksturdel) er 46k af de 67k, så de
// giver mest; lak, ruder og lygter bevarer mest. Jordpladen ('Scene', Object_18) skjules i spillet.
export default {
  src: 'mockups/sketchfab-raw/bmw-e36-m3/bmw-e36-m3.glb',
  out: 'public/assets/cars/m3-e36',
  high: { budget: 150000, maxTexture: 2048 },
  light: { budget: 50000, maxTexture: 1024 },
  weights: {
    MainColor: 0.3, SeconadryColor: 0.3, Textures: 0.5, Tire: 0.5, Exhaust: 0.5,
    Plastic: 1, Cover: 1.5, Lights: 1.5, CarPaint: 3, Windows: 3,
  },
};
