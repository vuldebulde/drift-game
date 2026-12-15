// Ford Mustang Shelby GT500 af Jiaxing (CC BY 4.0): 348k trekanter rå og ingen teksturer, så begge udgaver slankes
// hårdt. Dækkene alene er 136k (34k pr. dæk) og giver mest; kabinen (læder, sæder), undervognen ('plate') og
// bremserne næsten lige så meget. Lak, ruder og lygter bevarer mest. Modellen har så mange skarpe kanter, at Light
// kun når under 50k, når meshoptimizer må slanke hen over dem (permissive).
export default {
  src: 'mockups/sketchfab-raw/ford-mustang-shelby-gt500/ford-mustang-shelby-gt500.glb',
  out: 'public/assets/cars/mustang-gt500',
  high: { budget: 150000, maxTexture: 2048 },
  light: { budget: 50000, maxTexture: 1024, permissive: true },   // ellers står den fast på ~70k (skarpe kanter)
  weights: {
    Fender: 50,   // forskærmene (2 × 2,1k) slankes ikke: med permissive fik de huller ind til det sorte bag dem
    _tire_: 0.15, _leather_: 0.3, _seat_: 0.3, _plate_: 0.3, _brake_: 0.3, _roll_: 0.4, _lambert1_: 0.5,
    _glossblack_: 0.7, _carpaint_: 2, _tinted_glass_: 3, _rearlight_: 2, _light_: 2, _mirror_: 1,
  },
};
