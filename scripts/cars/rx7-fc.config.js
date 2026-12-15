// Mazda RX-7 FC3S ("Akagi's White Comet") [remake] af Myedsu (CC BY 4.0): 145k trekanter, heraf næsten 100k i
// hjulene og bremseskiverne. High beholder geometrien; Light slankes til 50k, og hjulene slankes mest.
// Tegneseriens tekst (text_color) skjules i spillet, så den må gerne slankes næsten helt væk.
export default {
  src: 'mockups/sketchfab-raw/mazda-rx-7-fc3s-akagis-white-comet-remake/mazda-rx-7-fc3s-akagis-white-comet-remake.glb',
  out: 'public/assets/cars/rx7-fc',
  high: { budget: 150000, maxTexture: 2048 },
  light: { budget: 50000, maxTexture: 1024 },
  weights: {
    text_color: 0.02, 'focus.001': 0.3, 'chrome.00': 0.25, 'tire': 0.3, 'bl.00': 0.3, material_39: 0.3,
    'Material.001': 0.15, 'Material.043': 0.15, 'Material.005': 0.15,
    body_glass: 3, signal_light: 2, body: 3,
  },
};
