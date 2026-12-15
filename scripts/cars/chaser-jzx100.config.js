// Toyota Chaser Tourer V (JZX100) af GT Cars: Hyperspeed (CC BY 4.0): 184k trekanter rå, så begge udgaver slankes.
// Materialerne hedder Meshes…Mtl: lakken ('door', 86k) og den mørke del ('untihgjjtled', 54k: kabine, bund og
// lister) er de store. Lak, ruder og lygter bevarer mest; fælge (23k), kabine og dæk ('Part2Mtl') giver mest.
export default {
  src: 'mockups/sketchfab-raw/toyota-chaser-tourer-v-jzx100/toyota-chaser-tourer-v-jzx100.glb',
  out: 'public/assets/cars/chaser-jzx100',
  high: { budget: 150000, maxTexture: 2048 },
  light: { budget: 50000, maxTexture: 1024 },
  weights: {
    Meshesrim: 0.4, Mesheswood: 0.4, Meshesinteriorwhite: 0.5, Part2Mtl: 0.6, Exhaust: 0.5,
    Meshesuntihgjjtled: 0.7, Meshesuchromar: 1, Mesheswhite: 1, Part1Mtl: 1,
    Meshesred: 1.5, Mesheslightcovers: 1.5, Meshesdoor: 2, Mesheswhindowxz: 3,
  },
};
