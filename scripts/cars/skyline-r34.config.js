// Nissan Skyline R34 GT-R af Lexyc16 (CC BY 4.0): 62k trekanter rå. High beholder geometrien og får 2048 px-
// teksturer; Light slankes til 50k. Materialerne har kun numre: fælgene (Material.012, 16k) og dækkene
// (Material.010) giver mest, lakken (Material.001) og ruderne bevarer mest.
export default {
  src: 'mockups/sketchfab-raw/nissan-skyline-r34-gt-r/nissan-skyline-r34-gt-r.glb',
  out: 'public/assets/cars/skyline-r34',
  high: { budget: 150000, maxTexture: 2048 },
  light: { budget: 50000, maxTexture: 1024 },
  weights: {
    'Material.012': 0.4, 'Material.010': 0.6, 'Material.003': 1, 'Material.002': 1,
    'Material.006': 3, 'Material.001': 2,
  },
};
