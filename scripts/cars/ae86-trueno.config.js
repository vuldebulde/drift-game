// Toyota AE86 Sprinter Trueno Zenki af Martin Trafas (CC BY 4.0): 706k trekanter og 4096 px-teksturer rå.
// Karosseriet og lygterne ses mest og bevarer mest; kabinen, rattet, selerne og bremserne ses mindst.
// Mønstrene prøves i rækkefølge, så de specifikke (Seatbelt, Reflector) står før de brede (Interior, CarBody).
// Lak, sort underdel og ruder ligger i lag; forenkles de for hårdt, stikker den sorte plade igennem den
// hvide dør. (Med de første vægte blev de skåret til 7 % i Light, og døren fik en takket kant.)
export default {
  src: 'mockups/sketchfab-raw/toyota-ae86-sprinter-trueno-zenki/toyota-ae86-sprinter-trueno-zenki.glb',
  out: 'public/assets/cars/ae86-trueno',
  high: { budget: 150000, maxTexture: 2048 },
  light: { budget: 50000, maxTexture: 1024 },
  weights: {
    Seatbelt: 0.05, SteeringWheel: 0.1, Interior: 0.15, Reflector: 0.2, Caliper: 0.2, 'Brake Disc': 0.2,
    TireMaterial: 0.4, RimMaterial: 0.5, Headlights: 1.2, Trim1: 1.5, Trim2: 2, LampCovers: 1.5, CarBody: 5,
  },
};
