// Toyota AE86 Sprinter Trueno Zenki af Martin Trafas (CC BY 4.0): 706k trekanter og 4096 px-teksturer rå.
// Kabinen og dækkene ses mindst, så de slankes mest; karosseriet og fælgene bevarer mest.
export default {
  src: 'mockups/sketchfab-raw/toyota-ae86-sprinter-trueno-zenki/toyota-ae86-sprinter-trueno-zenki.glb',
  out: 'public/assets/cars/ae86-trueno',
  high: { budget: 150000, maxTexture: 2048 },
  light: { budget: 45000, maxTexture: 1024 },
  weights: { Interior: 0.35, SteeringWheel: 0.4, TireMaterial: 0.6, 'Brake Disc': 0.5, Caliper: 0.5 },
};
