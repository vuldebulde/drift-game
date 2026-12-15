// Lexus SC300 1993 af Lexyc16 (CC BY 4.0): 95k trekanter, heraf 82k i de fire hjul (ét mesh pr. materiale).
// High beholder geometrien; Light slankes til 50k, og fælgene slankes mest – karosseriet bevares.
export default {
  src: 'mockups/sketchfab-raw/lexus-sc300-1993/lexus-sc300-1993.glb',
  out: 'public/assets/cars/sc300',
  high: { budget: 150000, maxTexture: 2048 },
  light: { budget: 50000, maxTexture: 1024 },
  weights: {
    'Material.011': 0.15, 'Material.012': 0.25, 'Material.010': 0.25, 'Material.013': 0.5, 'Material.002': 4,
  },
};
