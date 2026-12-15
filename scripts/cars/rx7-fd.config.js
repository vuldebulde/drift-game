// Mazda RX-7 FD af Lexyc16 (CC BY 4.0): kun 37k trekanter, så begge udgaver beholder geometrien;
// Light får mindre teksturer, og begge får Draco og WebP.
export default {
  src: 'mockups/sketchfab-raw/mazda-rx-7-fd/mazda-rx-7-fd.glb',
  out: 'public/assets/cars/rx7-fd',
  high: { budget: 150000, maxTexture: 2048 },
  light: { budget: 50000, maxTexture: 1024 },
  weights: {},
};
