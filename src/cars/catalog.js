// Billisten: alle 14 biler med de tal, garagen og priserne bruger. Ren data (ingen three.js).
//
// powerHp/torqueNm/weightKg er fabrikstallene (japanske biler i PS, som de opgives; Mustangen i hp).
// grip er dækgrebet i forhold til en almindelig sportsvogn (1,0): smalle 13–14"-dæk under 1, brede over.
// tuneCap er, hvad bilen realistisk kan nå med tuning (del 3): motorens kendte grænse på originale
// hovedkomponenter med turbo/kompressor eller større turbo, lettere karosseri (fjernet indtræk, lette
// paneler) og bedre dæk. Kilder: typiske builds i ejerklubber og tuning-litteratur – grove loftstal.
// drive er bilens træk fra fabrikken; driveOptions er det, den i virkeligheden kan bygges om til
// (ombygningen kommer i del 3). E30 og Chaser kan få firehjulstræk, fordi 325iX og JZX105 fandtes.
// engineStages er navnene på motorens fire tuning-trin (del 3), fra mildt til fuldt build.
// soundType er motorlyden (del 2d): r4, r4t, wankel, r6, r6t, v8s.
// Bilerne uden fuld definition i src/cars/index.js kan ses i garagen, men ikke køres endnu (del 2c).

export const CATALOG = [
  {
    id: 'ae86-trueno', brand: 'Toyota', model: 'AE86 Sprinter Trueno', name: 'Toyota AE86 Sprinter Trueno',
    engine: '4A-GE 1.6 R4', soundType: 'r4', powerHp: 130, torqueNm: 149, weightKg: 940, grip: 0.95,
    drive: 'rwd', driveOptions: ['rwd'],
    tuneCap: { powerHp: 210, weightKg: 880, grip: 1.15 },      // høj kompression, ITB'er, skarpe knaste
    engineStages: ['Intake & exhaust', 'Cams & ECU', 'Individual throttle bodies', 'High-compression build'],
    author: 'Martin Trafas', license: 'CC BY 4.0', starter: true,
  },
  {
    id: 'mx5-na', brand: 'Mazda', model: 'MX-5 (NA)', name: 'Mazda MX-5 (NA)',
    engine: 'B6 1.6 R4', soundType: 'r4', powerHp: 120, torqueNm: 136, weightKg: 950, grip: 0.95,
    drive: 'rwd', driveOptions: ['rwd'],
    tuneCap: { powerHp: 220, weightKg: 900, grip: 1.15 },      // turbosæt på B6'en
    engineStages: ['Intake & exhaust', 'Header & ECU', 'Low-boost turbo kit', 'Built B6, bigger turbo'],
    author: 'Lexyc16', license: 'CC BY 4.0',
  },
  {
    id: 'm3-e30', brand: 'BMW', model: 'M3 (E30)', name: 'BMW M3 (E30)',
    engine: 'S14 2.3 R4', soundType: 'r4', powerHp: 200, torqueNm: 240, weightKg: 1200, grip: 1.0,
    drive: 'rwd', driveOptions: ['rwd', 'awd'],
    tuneCap: { powerHp: 300, weightKg: 1120, grip: 1.15 },     // 2,5-liters stroker, individuelle spjæld
    engineStages: ['Intake & exhaust', 'Cams & chip', 'Individual throttle bodies', '2.5-litre stroker build'],
    author: 'Martin Trafas', license: 'CC BY 4.0',
  },
  {
    id: '180sx', brand: 'Nissan', model: '180SX (1989)', name: 'Nissan 180SX (1989)',
    engine: 'CA18DET 1.8 R4 turbo', soundType: 'r4t', powerHp: 175, torqueNm: 225, weightKg: 1200, grip: 1.0,
    drive: 'rwd', driveOptions: ['rwd'],
    tuneCap: { powerHp: 330, weightKg: 1120, grip: 1.15 },
    engineStages: ['Intake & boost controller', 'Bigger injectors & ECU', 'Hybrid turbo', 'Built CA18, big turbo'],
    author: 'Lexyc16', license: 'CC BY-NC 4.0',
  },
  {
    id: 's13', brand: 'Nissan', model: 'Silvia (S13)', name: 'Nissan Silvia (S13)',
    engine: 'SR20DET 2.0 R4 turbo', soundType: 'r4t', powerHp: 205, torqueNm: 274, weightKg: 1230, grip: 1.0,
    drive: 'rwd', driveOptions: ['rwd'],
    tuneCap: { powerHp: 450, weightKg: 1150, grip: 1.15 },
    engineStages: ['Intake & boost controller', 'Injectors, pump & ECU', 'GT28 turbo upgrade', 'Built SR20, GT30 turbo'],
    author: 'bagged_ls', license: 'CC BY 4.0',
  },
  {
    id: 's14', brand: 'Nissan', model: '200SX Silvia (S14)', name: 'Nissan 200SX Silvia (S14)',
    engine: 'SR20DET 2.0 R4 turbo', soundType: 'r4t', powerHp: 220, torqueNm: 275, weightKg: 1250, grip: 1.0,
    drive: 'rwd', driveOptions: ['rwd'],
    tuneCap: { powerHp: 450, weightKg: 1170, grip: 1.15 },
    engineStages: ['Intake & boost controller', 'S15 injectors & ECU', 'GT2871 turbo', 'Built SR20, GT3076 turbo'],
    author: 'Lexyc16', license: 'CC BY 4.0',
  },
  {
    id: 'rx7-fc', brand: 'Mazda', model: 'RX-7 (FC3S)', name: 'Mazda RX-7 (FC3S)',
    engine: '13B-T rotary turbo', soundType: 'wankel', powerHp: 205, torqueNm: 270, weightKg: 1250, grip: 1.0,
    drive: 'rwd', driveOptions: ['rwd'],
    tuneCap: { powerHp: 400, weightKg: 1170, grip: 1.15 },
    engineStages: ['Intake & boost controller', 'Bigger injectors & ECU', 'Street port & T04 turbo', 'Bridge port, big turbo'],
    author: 'Myedsu', license: 'CC BY 4.0',
  },
  {
    id: 'rx7-fd', brand: 'Mazda', model: 'RX-7 (FD)', name: 'Mazda RX-7 (FD)',
    engine: '13B-REW rotary twin-turbo', soundType: 'wankel', powerHp: 280, torqueNm: 314, weightKg: 1280, grip: 1.05,
    drive: 'rwd', driveOptions: ['rwd'],
    tuneCap: { powerHp: 500, weightKg: 1200, grip: 1.2 },
    engineStages: ['Intake & boost controller', 'Injectors & ECU', 'Single turbo conversion', 'Ported 13B, big single'],
    author: 'Lexyc16', license: 'CC BY 4.0',
  },
  {
    id: 'sc300', brand: 'Lexus', model: 'SC300 (1993)', name: 'Lexus SC300 (1993)',
    engine: '2JZ-GE 3.0 R6', soundType: 'r6', powerHp: 225, torqueNm: 298, weightKg: 1560, grip: 1.0,
    drive: 'rwd', driveOptions: ['rwd'],
    tuneCap: { powerHp: 600, weightKg: 1450, grip: 1.15 },     // 2JZ-GE med turbo (NA-T)
    engineStages: ['Intake & exhaust', 'Cams & ECU', 'NA-T turbo kit', 'Built NA-T, big turbo'],
    author: 'Lexyc16', license: 'CC BY 4.0',
  },
  {
    id: 'm3-e36', brand: 'BMW', model: 'M3 (E36)', name: 'BMW M3 (E36)',
    engine: 'S50 3.0 R6', soundType: 'r6', powerHp: 286, torqueNm: 320, weightKg: 1460, grip: 1.05,
    drive: 'rwd', driveOptions: ['rwd'],
    tuneCap: { powerHp: 420, weightKg: 1380, grip: 1.15 },     // kompressorsæt på S50
    engineStages: ['Intake & exhaust', 'Cams & chip', 'Supercharger kit', 'Built S50, smaller pulley'],
    author: 'Martin Trafas', license: 'CC BY 4.0',
  },
  {
    id: 'chaser-jzx100', brand: 'Toyota', model: 'Chaser Tourer V (JZX100)', name: 'Toyota Chaser Tourer V (JZX100)',
    engine: '1JZ-GTE 2.5 R6 turbo', soundType: 'r6t', powerHp: 280, torqueNm: 378, weightKg: 1510, grip: 1.0,
    drive: 'rwd', driveOptions: ['rwd', 'awd'],
    tuneCap: { powerHp: 550, weightKg: 1420, grip: 1.15 },
    engineStages: ['Intake & boost controller', 'Injectors, pump & ECU', 'Bigger single turbo', 'Built 1JZ, big turbo'],
    author: 'GT Cars: Hyperspeed', license: 'CC BY 4.0',
  },
  {
    id: 'supra-a80', brand: 'Toyota', model: 'Supra (A80)', name: 'Toyota Supra (A80)',
    engine: '2JZ-GTE 3.0 R6 twin-turbo', soundType: 'r6t', powerHp: 280, torqueNm: 432, weightKg: 1510, grip: 1.05,
    drive: 'rwd', driveOptions: ['rwd'],
    tuneCap: { powerHp: 800, weightKg: 1400, grip: 1.2 },      // 2JZ-GTE holder 800 hk på original blok
    engineStages: ['Intake & boost controller', 'Bigger injectors & ECU', 'Single turbo conversion', 'Built engine, big single turbo'],
    author: 'Lexyc16', license: 'CC BY-NC 4.0',
  },
  {
    id: 'skyline-r34', brand: 'Nissan', model: 'Skyline GT-R (R34)', name: 'Nissan Skyline GT-R (R34)',
    engine: 'RB26DETT 2.6 R6 twin-turbo', soundType: 'r6t', powerHp: 280, torqueNm: 392, weightKg: 1560, grip: 1.1,
    drive: 'awd', driveOptions: ['awd', 'rwd'],
    tuneCap: { powerHp: 700, weightKg: 1460, grip: 1.2 },
    engineStages: ['Intake & boost controller', 'Injectors, pump & ECU', 'Upgraded twin turbos', 'Built RB26, big twins'],
    author: 'Lexyc16', license: 'CC BY 4.0',
  },
  {
    id: 'mustang-gt500', brand: 'Ford', model: 'Mustang Shelby GT500', name: 'Ford Mustang Shelby GT500',
    engine: '5.2 V8 supercharged', soundType: 'v8s', powerHp: 760, torqueNm: 847, weightKg: 1890, grip: 1.1,
    drive: 'rwd', driveOptions: ['rwd'],                        // 2020-årgangen: 760 hp, 625 lb-ft, 4.171 lb
    tuneCap: { powerHp: 1000, weightKg: 1820, grip: 1.2 },
    engineStages: ['Intake & smaller pulley', 'Tune & fuel system', 'Bigger supercharger', 'Built engine, max boost'],
    author: 'Jiaxing', license: 'CC BY 4.0',
  },
];
