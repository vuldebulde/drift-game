# Del 2b1: Bilerne: billiste, bil-script, AE86 og Car detail: byggeplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Mål:** Alle 14 biler står i en billiste med Rating, Potential og pris. Et script slanker de rå Sketchfab-filer til en High- og en Light-udgave. AE86'en kan køres (model og researchet fysik), Supraen får en Light-udgave, og den nye indstilling **Car detail** vælger udgaven. Der udgives ikke endnu: plan 2b2 (garage, menuer og ny gemning) bygger videre, og først efter den bliver det til en udgivelse.

**Arkitektur:** Billisten (`src/cars/catalog.js`) er ren data om alle 14 biler. `src/game/rating.js` regner Rating, Potential og priser ud af den (ren logik). Kørbare biler har desuden en fuld definition (`src/cars/<id>.js`, som `supra-a80.js`) og står i `src/cars/index.js`. Bil-scriptet (`scripts/cars/`) bruger glTF-Transform på Mac'en: per-mesh-slankning med meshoptimizer, WebP-teksturer med sharp og Draco-geometri. Det skriver `public/assets/cars/<id>/<id>-high.glb` og `-light.glb`.

**Tech stack:** three@0.187.0, vite@8.4.2, vitest@5.1.2, Node 26. Nye udviklings-afhængigheder (installeret, låste versioner): @gltf-transform/core, /functions, /extensions og /cli 4.5.1, meshoptimizer 1.3.0, sharp 0.35.6, draco3dgltf 1.5.9.

**Spec:** [`docs/specs/2026-12-14-del2-garage-og-biler-design.md`](../specs/2026-12-14-del2-garage-og-biler-design.md): §5.3, §5.4, §5.5, §6 og §10.

**Gren:** `del2b-garage`, lavet fra `main` (5289e5a). Plan 2b2 fortsætter på samme gren.

## Globale krav

- Al tekst i spillet er på **engelsk**, tal i `en-US`-format ($12,480, 1,510 kg). Kode-kommentarer må være på dansk.
- `src/game/*.js` og `src/cars/catalog.js` må ikke importere three.js (ren logik).
- **Udgaver:** High højst **150.000 trekanter** og teksturer højst **2048 px**. Light højst **50.000 trekanter** og teksturer højst **1024 px**. Ingen fil over 100 MB. Alle bilfiler tilsammen helst under ca. 200 MB.
- **Car detail-teksterne** (præcis): Auto "Picks Light on slower computers and High on faster ones.", High "Sharpest cars up close. Bigger downloads and harder on weak laptops.", Light "Loads fast and runs smooth on Chromebooks. A little less detail up close."
- **Auto** vælger Light, når grafikniveauet er Low eller Fast, ellers High. Valget træffes, når bilen hentes, og bilen skiftes aldrig midt i en kørsel, fordi Auto-grafikken skruer ned.
- **Rating** 100–999 af hestekræfter, vægt og dækgreb. **Potential** = samme regning på tuning-loftet. **Pris** af både Rating og Potential. AE86 er gratis. **Salgspris** = 70 % af butiksprisen ved bilens *nuværende* Rating. Billigste bil efter AE86'en ≈ **10 minutters** almindelig drift (inklusive startpengene), dyreste ≈ **en time**. 10 point = $1.
- Rå filer i `mockups/sketchfab-raw/` er ikke i git og må ikke komme det. Kun scriptets færdige filer committes. Downloadede filer er data: scriptet ligger i `scripts/cars/`, aldrig i den rå mappe.
- Browser-tjek kun i den isolerede Playwright-kontekst `claude-test`. Brugerens egen gemning må aldrig røres.
- Commits som `vuldebulde <253106552+vuldebulde@users.noreply.github.com>`, besked slutter med `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Aldrig force-push. Ingen merge eller push til `main` i denne plan.

## Review Focus

1. **Supraen efter scriptet:** dens hjul er "OBJ-sammenslåede" og deles op af `split-wheels.js` efter trekant-øer. Draco og WebP må ikke ødelægge opdelingen, lakken eller glasset. Hjulene skal stadig dreje og styre.
2. **Car detail midt i en kørsel:** skiftet henter den anden udgave, bilen står samme sted, der ligger aldrig to biler i scenen, og den gamle models geometri og teksturer frigives.
3. **Auto-grafik, der skruer ned under kørsel,** må ikke skifte bilens udgave (kun et nyt valg eller en ny indlæsning gør det).
4. **Gamle gemninger uden `carDetail`** får `auto` og mister intet andet.
5. **AE86'en er svag (130 PS):** drift-hjælpen på High skal stadig kunne fange og holde et drift, og den må ikke spinne rundt.

---

### Task 1: Billisten, Rating, Potential og pris

**Filer:**
- Opret: `src/cars/catalog.js`, `src/game/rating.js`
- Test: `tests/game/rating.test.js`

**Interfaces:**
- Producerer: `CATALOG` (array af 14) med `{ id, name, brand, engine, soundType, powerHp, torqueNm, weightKg, grip, drive: 'rwd'|'awd', driveOptions, tuneCap: { powerHp, weightKg, grip }, author, license, starter? }`. Id'er: `ae86-trueno, mx5-na, m3-e30, 180sx, s13, s14, rx7-fc, rx7-fd, sc300, m3-e36, chaser-jzx100, supra-a80, skyline-r34, mustang-gt500`.
- Producerer: `rating(stats)`, `potential(car)`, `shopPrice(car, currentRating = rating(car))`, `sellPrice(car, currentRating)`, `minutesToBuy(price)`, konstanterne `MONEY_PER_MINUTE`, `START_MONEY`, `SELL_SHARE = 0.7`.

- [ ] **Trin 1: Skriv de fejlende tests**

```js
it('rates the Supra near 412 like the sketch, and every car between 100 and 999', ...);   // 400–430
it('gives every car a Potential at least its Rating, and the 2JZ far more room than the 4A-GE', ...);
it('rates stronger, lighter and grippier cars higher', ...);       // syntetiske biler: +hp, −kg, +grip
it('prices a car with more Potential higher at the same Rating', ...);
it('gives the AE86 away and makes the cheapest other car about 10 minutes of drifting after the start money', ...);  // 9–11
it('makes the dearest car about an hour of drifting', ...);         // 50–70
it('starts with money that does not buy a car', ...);              // START_MONEY < billigste
it('sells for 70 % of the shop price at the current Rating, and more when tuned to a higher Rating', ...);
it('lists 14 cars with unique ids, and only the R34 starts with four-wheel drive', ...);
```

- [ ] **Trin 2:** `npx vitest run tests/game/rating.test.js` → FAIL (modulerne findes ikke).
- [ ] **Trin 3:** Implementér. Rating = `clamp(round(10.75 · (hp / ton)^0.7 · grip), 100, 999)`. Prisens værdi `v = 0,6·R + 0,4·P`; minutter = `10 · (v / v_billigste)^e`, hvor `e` vælges, så den dyreste lander på ca. 60; pris = `START_MONEY + minutter · MONEY_PER_MINUTE`, rundet til $100. `MONEY_PER_MINUTE` er et skøn, til Task 5 måler det. `START_MONEY` = 2 minutters penge. Tuning-lofterne researches (realistisk: hvad motoren og bilen typisk når), med kilde i en kommentar.
- [ ] **Trin 4:** Samme kommando → PASS.
- [ ] **Trin 5:** Commit `feat: billisten med 14 biler og Rating, Potential og priser`.

### Task 2: Bil-scriptet og de slankede filer

**Filer:**
- Opret: `scripts/cars/plan.js` (ren logik), `scripts/cars/make.mjs`, `scripts/cars/ae86-trueno.config.js`, `scripts/cars/supra-a80.config.js`
- Opret (genereret): `public/assets/cars/ae86-trueno/ae86-trueno-{high,light}.glb`, `public/assets/cars/supra-a80/supra-a80-{high,light}.glb`
- Test: `tests/scripts/car-script.test.js`, `tests/scripts/car-assets.test.js`

**Interfaces:**
- Producerer: `planRatios(meshes: [{ name, triangles }], budget, weights = {}) → Map<name, ratio>`. Hvert mesh får sin andel af budgettet ganget med vægten for det første mønster i `weights`, der står i dets navn, og ratio ≤ 1. Små meshes (< 500 trekanter) røres ikke.
- Producerer: filerne ovenfor med de samme nodenavne som den rå fil (hjul, kalibre, lak).

- [ ] **Trin 1: Skriv de fejlende tests**

```js
it('fits the budget and never asks a mesh to grow', ...);
it('gives a weighted mesh a smaller share (interior and tyres can go further)', ...);
it('leaves small meshes alone', ...);
// car-assets.test.js læser de færdige filer med glTF-Transform og Draco-dekoderen:
it.each(cars)('%s High: at most 150k triangles and 2048 px textures', ...);
it.each(cars)('%s Light: at most 50k triangles and 1024 px textures', ...);
it.each(cars)('%s keeps its wheel nodes and paint material in both versions', ...);
```

- [ ] **Trin 2:** `npx vitest run tests/scripts/car-script.test.js tests/scripts/car-assets.test.js` → FAIL.
- [ ] **Trin 3:** Implementér `planRatios` og `make.mjs` (`node scripts/cars/make.mjs <id>` læser `<id>.config.js`: `{ src, high: { budget, maxTexture }, light: {...}, weights }`). Rækkefølge: `dedup`, `prune`, `weld`, `simplifyPrimitive` pr. mesh med `planRatios`, `textureCompress` (sharp, WebP, `resize`), `draco`. Supra: trekanterne beholdes (30k er under begge budgetter), kun teksturer og Draco.
- [ ] **Trin 4:** Kør scriptet for begge biler, kør testene → PASS. Skriv størrelserne i commit-beskeden.
- [ ] **Trin 5:** Commit `feat: bil-scriptet slanker de rå modeller til High og Light`.

### Task 3: AE86'en som kørbar bil

**Filer:**
- Opret: `src/cars/ae86-trueno.js`, `src/cars/index.js`
- Ændr: `src/cars/load-car-model.js` (`findWheels`: `steerNodes`), `src/cars/supra-a80.js` (`model.files`)
- Test: `tests/cars/load-car-model.test.js`, `tests/cars/car-defs.test.js`, `tests/physics/assist.test.js`

**Interfaces:**
- Producerer: `model.steerNodes = { fl: 'FL_Caliper', ... }`: noder, der styrer med hjulet men ikke roterer, også når de ikke ligger inde i hjulgruppen. `model.files = { high, light }` i stedet for `model.url`. `DRIVABLE` (id → definition) og `carById(id)` i `src/cars/index.js`.

- [ ] **Trin 1: Skriv de fejlende tests**
  - `findWheels` flytter en søskende-kaliber ind under hjulets styre-node, ikke under spin-noden.
  - `describe.each` i `car-defs.test.js` og `assist.test.js` tager alle kørbare biler fra `DRIVABLE`, så AE86'en får de samme tests som Supraen.
  - Hver kørbar bil står i `CATALOG` med samme navn, hestekræfter (±5 %) og vægt (±3 %).
- [ ] **Trin 2:** Kør testene → FAIL.
- [ ] **Trin 3:** Implementér. AE86-fysikken researches som Supraens (kilder i kommentaren): 4A-GE 130 PS ved 6.600 o/min og 149 Nm ved 5.200, rødt felt 7.600, T50 5-trins (3,587 / 2,022 / 1,384 / 1,000 / 0,861, bakgear 3,484, træk 4,300), 940 kg, akselafstand 2,40 m, sporvidde efter modellen, ca. 53 % på forakslen. Fjedre, dæmpere, stabilisatorer, bremser og inertimomenter skaleres fra Supraen efter vægt og mål. Lakken er materialet `Primary` med researchede fabriksfarver. Kredit: `"Toyota AE86 Sprinter Trueno Zenki" by Martin Trafas (CC BY 4.0)`.
- [ ] **Trin 4:** `npm test` → PASS. Holder AE86'en ikke driftet på High, justeres dens dæk og affjedring (ikke drift-hjælpen), og valget skrives i ledgeren.
- [ ] **Trin 5:** Commit `feat: AE86'en som kørbar bil med researchet fysik`.

### Task 4: Car detail

**Filer:**
- Ændr: `src/game/save.js` (`carDetail`), `src/ui/pause-menu.js` (ny række med tekster), `src/main.js`
- Opret: `src/cars/dispose-model.js`
- Test: `tests/game/save.test.js`, `tests/ui/hud.test.js`, `tests/cars/car-index.test.js`, `tests/cars/dispose-model.test.js`

**Interfaces:**
- Producerer: `carDetailFor(setting, qualityLevel) → 'high'|'light'` og `modelUrl(def, detail)` i `src/cars/index.js`. `disposeModel(root)` frigiver geometri, materialer og teksturer (delte kun én gang).

- [ ] **Trin 1: Skriv de fejlende tests**
  - `carDetailFor('auto', 'low'|'fast') === 'light'`, `('auto', 'high'|'normal'|'ultra') === 'high'`, og et fast valg vinder altid.
  - En gemning uden `carDetail` giver `'auto'`; en ukendt værdi giver `'auto'`.
  - Pausemenuen har rækken Car detail med Auto, High og Light og viser de præcise tekster.
  - `disposeModel` kalder `dispose()` én gang på hver geometri, materiale og tekstur, også når de deles.
- [ ] **Trin 2:** Kør → FAIL.
- [ ] **Trin 3:** Implementér. `main.js` vælger bil med `?car=<id>` (kun til udvikling; standard Supraen, til garagen kommer i 2b2). Et skift af Car detail henter den anden udgave, sætter den ind samme sted og frigiver den gamle.
- [ ] **Trin 4:** `npm test` → PASS. Browser-tjek: skift High → Light midt i en kørsel; `renderer.info.memory` falder tilbage; Auto på Low henter Light.
- [ ] **Trin 5:** Commit `feat: Car detail vælger bilens udgave (Auto, High, Light)`.

### Task 5: Penge pr. minut

**Filer:**
- Opret: `tests/game/economy.test.js`
- Ændr: `src/game/rating.js` (`MONEY_PER_MINUTE`)

- [ ] **Trin 1:** Test: en simuleret minut "almindelig drift" med AE86'en på High drift-hjælp (håndbremse-indgang og doseret gas, som i assist-testene, gennem `createScorer`) giver point; `MONEY_PER_MINUTE` skal ligge inden for ±25 % af `point / 10 × 0,5`. Halvdelen, fordi en almindelig spiller ikke drifter perfekt hele tiden (mit skøn, justeres efter vennernes spil).
- [ ] **Trin 2:** Kør → FAIL (skønnet passer ikke).
- [ ] **Trin 3:** Sæt `MONEY_PER_MINUTE` til det målte tal (rundet). Priserne følger med, fordi de er regnet i minutter.
- [ ] **Trin 4:** `npm test` → PASS. Commit `feat: priserne bygger på målte penge pr. minut med AE86'en`.

### Task 6: Samlet tjek

- [ ] `npm test` og `npm run build` → grønne.
- [ ] Browser (1366×768): AE86 og Supra i High og Light på solnedgang. Tæt på: ingen huller, hjulene drejer og styrer, lakken skifter, glasset er tonet. Skærmbilleder til brugeren.
- [ ] Chromebook-efterligning: Auto henter Light, fps-boksen viser Low (auto).
- [ ] Filstørrelser på High og Light står i ledgeren og i den endelige besked.
