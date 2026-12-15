# Del 2c: De 12 nye biler, R34'ens firehjulstræk, nummerpladen og kameraet: byggeplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Mål:** Alle 14 biler kan købes og køres. De 12 nye biler kommer gennem bil-scriptet i High og Light og får researchet fysik. R34'en kører med firehjulstræk (ATTESA-agtigt). Spilleren skriver sin egen nummerplade i garagen, og den sidder for og bag på alle bilerne. Jagtkameraet kommer tættere på (variant C). Når planen er færdig, kan 2b og 2c udgives sammen, men kun efter brugerens ja.

**Arkitektur:**
- **Kamera:** kun konstanterne i `src/game/camera-rig.js` ændres.
- **Firehjulstræk:** en ren funktion `awdFrontShare` i `src/physics/awd.js` fordeler drivlinjens moment mellem akslerne. `vehicle.js` bruger den kun, når bilen har `physics.awd`.
- **Pladens tekstregler:** de ligger i `src/game/plate-text.js` (ren logik), og gemningen får feltet `plate`.
- **Pladen på bilen:** når en bil hentes, finder `applyPlate` pladen ud fra bilens `model.plate`. Den lægger nye UV'er fra `plateUVs` (`src/cars/plate-uv.js`, ren logik) og et delt materiale fra `src/cars/plate-art.js`, som tegner teksten på et `<canvas>`.
- **Garagen:** den får et tekstfelt formet som en plade.
- **Hver ny bil** følger "Bil-opskriften" nedenfor: et config til scriptet, en definition i `src/cars/<id>.js`, en kredit og tests, der allerede kører for alle kørbare biler.

**Tech stack:** three@0.187.0, vite@8.4.2, vitest@5.1.2, Node 26. Bil-scriptet bruger @gltf-transform 4.5.1, meshoptimizer, sharp og draco3dgltf, som allerede er installeret. Ingen nye afhængigheder.

**Spec:** [`docs/specs/2026-12-14-del2-garage-og-biler-design.md`](../specs/2026-12-14-del2-garage-og-biler-design.md), afsnit §5.3, §5.5, §5.10, §5.11, §5.12, §6, §7 (punkt 5), §8 og §10.

**Gren:** `del2b-garage` fortsætter (2b er ikke udgivet, og brugeren vil udgive efter 2c).

## Globale krav

- Al tekst i spillet er på **engelsk**. Kode-kommentarer må være på dansk.
- `src/game/*.js`, `src/cars/catalog.js` og `src/cars/plate-uv.js` må ikke importere three.js (ren logik).
- **Udgaver:** High højst **150.000 trekanter** og teksturer højst **2048 px**. Light højst **50.000 trekanter** og teksturer højst **1024 px**. Ingen fil over 100 MB, og alle bilfiler tilsammen helst under ca. 200 MB.
- **Kamera C:** jagtkameraet står **5,4 m** bag bilen og **1,8 m** oppe og sigter på **0,6 m** over bilens midte. Linsen går fra **52°** i stilstand til **62°** ved 160 km/t. Motorhjelms-kameraet er uændret.
- **Nummerplade:**
  - Tegn: A–Z, 0–9, mellemrum og bindestreg, højst **8** tegn. Små bogstaver bliver til store, og alt andet fjernes.
  - Tom plade = **"DRIFT"**.
  - Én plade for hele spillet (`save.plate`).
  - Udseende: hvid plade, sort skrift i Archivo 700 og en tynd mørk kant.
  - Pladen vises på hver bil, spillet viser, også bilerne i garagen, som spilleren ikke ejer endnu *(mit valg: man ser sin egen plade, når man kigger på en bil)*.
- **Træk:** kun bilerne med `drive: 'awd'` i billisten (R34'en) har `physics.awd`. Baghjulstræk sender 0 % frem, og de eksisterende fysik-tests skal bestå uændret.
- **Hver bil kører som den rigtige:**
  - Fysikken researches med kilder i bilens kommentar.
  - Hestekræfter skal passe med billisten (±5 %) og vægten med billisten (±3 %).
  - Navnet i spillet er det rigtige navn uden kælenavne.
  - Mustangen må springes over, hvis den riggede model ikke kan laves ordentligt (spec §5.3). Så får brugeren besked, og bilen bliver stående som "Coming soon".
- **Licenser:** hver model krediteres i spillet (`credit`) og i `public/assets/CREDITS.md`, med en note om, at nummerpladen er ændret.
- Rå filer i `mockups/sketchfab-raw/` er ikke i git og må ikke komme det. Downloadede filer er data: scripts ligger i `scripts/cars/` og aldrig i den rå mappe.
- Browser-tjek kun i den isolerede Playwright-kontekst `claude-test`. Brugerens egen gemning må aldrig røres.
- Commits som `vuldebulde <253106552+vuldebulde@users.noreply.github.com>`, og beskeden slutter med `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Aldrig force-push. Ingen merge eller push til `main` i denne plan.

## Review Focus

1. **Når man skriver på pladen i garagen:**
   - Enter må ikke også købe eller køre.
   - Piletasterne må ikke skifte bil.
   - Escape må ikke forlade garagen; den fortryder kun.
   - Bogstaver må ikke nå bil-styringen.
   - Tests i Task 5.
2. **Den delte pladetekstur overlever bilskift:**
   - Når en bil frigives (skift af bil, Car detail eller salg), må pladematerialet og dets canvas-tekstur ikke frigives, for de deles med den anden viste bil.
   - Test i Task 4.
3. **Teksten står rigtigt** for og bag på hver bil, ikke spejlvendt og ikke på hovedet. Det gælder også på en plade, vi selv sætter på (`mounts`), og på en model, der drejes af `yawOffset`. Tests i Task 4 og et skærmbillede pr. bil.
4. **Firehjulstrækket:**
   - Når bilen holder stille, må der ikke divideres med 0.
   - Bakgear skal give samme fordeling som fremad.
   - Fordelingen er aldrig under 0 og aldrig over `maxFront`.
   - Baghjulsbilerne må ikke mærke noget.
   - Tests i Task 2.
5. **Bil-scriptets `dedup`** kan slå et hvidt plademateriale eller et lakmateriale sammen med et andet, så navnet forsvinder. `car-assets.test.js` tjekker lak- og pladematerialet i begge udgaver for hver bil (opskriftens trin 4).

---

## Bil-opskriften (gælder Task 6–17)

Hver ny bil bygges med disse trin. Taskens egen tekst giver id, rå fil og startpunkterne for researchen.

1. **Se på modellen:** `node scripts/cars/inspect.mjs <rå fil>` (laves i Task 6). Notér:
   - titel, forfatter, licens og Sketchfab-adresse;
   - hjulnoder (eller hjulmaterialer, hvis hjulene er slået sammen som på Supraen);
   - lakmaterialet;
   - glasmaterialer;
   - pladen (materiale eller noder; findes den ikke, måles et sted til `mounts`);
   - akselafstanden i modellens enheder. Dækmaterialets ramme går over alle fire hjul, så længden minus en dækdiameter er akselafstanden.
2. **`scripts/cars/<id>.config.js`** som `ae86-trueno.config.js`. Budgetterne skal altid stå i filen. `weights` behøves kun, hvis High eller Light skal slankes: karosseri og lygter skal vægte højt, interiør, seler, bremser og dæk lavt.
3. **`node scripts/cars/make.mjs <id>`.** Skriv trekanter og MB for begge udgaver i commit-beskeden. Forsvinder et lak- eller plademateriale, skal `dedup` i `make.mjs` køre uden materialer (`propertyTypes` uden `MATERIAL`). Det skrives som en ruling.
4. **Tilføj bilen til `CARS` i `tests/scripts/car-assets.test.js`** med `nodes` (hjulnoder, hvis de findes), `paint` og `plate` (pladematerialet, hvis det bruges). Udvid testen, så `plate` tjekkes som `paint`.
5. **`src/cars/<id>.js`:**
   - Som `ae86-trueno.js` (hjulnoder) eller `supra-a80.js` (`wheelParts`).
   - `scale` = rigtig akselafstand / modellens. `yawOffset`, så fronten peger mod +z.
   - `hideNodes`, `glassMaterials`, og `paint` med mindst 5 researchede fabriksfarver.
   - `plate` (se Task 4) og `engineSound: null` (kommer i 2d).
   - `credit: '"<titel>" by <forfatter> (<licens>)'`.
   - Fysikken researches og får kilder i kommentaren:
     - Momentkurven skal give billistens hestekræfter, og rødt felt, gearudvekslinger, bakgear og træk skal stå med.
     - Vægten, akselafstanden og vægtfordelingen (`frontAxleToCg`) skal være den rigtige bils.
     - Sporvidde og hjulradius tages fra modellen, så dæksporene ligger under hjulene.
     - Affjedring, bremser og inertimomenter skaleres fra Supraen efter vægt og mål, som AE86'en gjorde.
     - `tire.mu` sættes efter billistens `grip`. `diff: { type: 'locked' }`. `collision` får de rigtige mål.
6. **Registrér bilen i `DRIVABLE`** i `src/cars/index.js`, i prisrækkefølge (billigste først).
7. **Kredit:** tilføj en række i `public/assets/CREDITS.md` (mappe, titel, forfatter, adresse og licens) og bilen i noten om ændringer.
8. **`npm test`:** testene i `car-defs`, `credits`, `car-assets` og `assist` kører allerede for alle kørbare biler. Holder bilen ikke driftet på High, justeres dens dæk og affjedring inden for det realistiske, ikke drift-hjælpen. Valget skrives som en ruling.
9. **Browser** (1366×768, `claude-test`), High og Light:
   - Bilen i garagen og i Freestyle med kamera C.
   - Hjulene drejer og styrer, lakken skifter, og der er ingen huller.
   - Spillerens plade står rigtigt for og bag.
   - Konsollen er uden `modellens … er … m`-advarsler.
   - Skærmbilleder gemmes i scratchpad-mappen.
10. **Commit** `feat: <bilens navn> som kørbar bil`.

---

### Task 1: Kamera C

**Filer:**
- Ændr: `src/game/camera-rig.js` (konstanterne og noten om linsen)
- Test: `tests/game/camera-rig.test.js`

- [ ] **Trin 1: Ret testene til de nye tal (de fejler først)**

```js
it('sits 5.4 m behind and 1.8 m above a parked car, aiming 0.6 m up', ...);   // hypot ≈ 5.4, y ≈ 1.8, lookAt.y ≈ 0.6
it('goes from 52° at rest to 62° at 160 km/h and no further', ...);           // fovForSpeed(0) = 52, (160/3.6) = 62, (300/3.6) = 62
// de to tests, der i dag forventer z ≈ -8.4 for en bil i origo, forventer -5.4
```

- [ ] **Trin 2:** `npx vitest run tests/game/camera-rig.test.js` → FAIL (8,4 / 2,6 / 48 / 58).
- [ ] **Trin 3:** Sæt `DISTANCE = 5.4`, `HEIGHT = 1.8`, `LOOK_HEIGHT = 0.6`, `FOV_MIN = 52`, `FOV_MAX = 62`. Noten øverst skal forklare variant C (tættere på og en lidt bredere linse, så bilen fylder ca. 26 % af bredden uden at blive pustet op).
- [ ] **Trin 4:** Samme kommando → PASS. `npm test` → PASS.
- [ ] **Trin 5:** Commit `feat: kameraet tættere på bilen (variant C)`.

### Task 2: Firehjulstræk (ATTESA-agtigt)

**Filer:**
- Opret: `src/physics/awd.js`
- Ændr: `src/physics/vehicle.js` (hjulspin-afsnittet)
- Test: `tests/physics/awd.test.js` (ny), `tests/physics/vehicle.test.js`, `tests/cars/car-defs.test.js`

**Interfaces:**
- Producerer `awdFrontShare(awd: { maxFront, fullAtSlip } | undefined, rearOmega, frontOmega) → number` (0 … `maxFront`).
  - `slip = (|rear| − |front|) / max(|front|, 1)`.
  - `share = maxFront · clamp(slip / fullAtSlip, 0, 1)`.
  - Uden `awd` er den 0.
- Producerer `physics.awd = { maxFront, fullAtSlip }` som bilens datafelt. Kun R34'en har det (Task 16).
- Producerer `vehicle.state.frontShare`: den andel af momentet, der gik til forhjulene i sidste trin.

- [ ] **Trin 1: Skriv de fejlende tests**

```js
// awd.test.js – awd = { maxFront: 0.5, fullAtSlip: 0.1 }
it('sends nothing forward without awd (rear drive)', ...);                       // awdFrontShare(undefined, 30, 10) === 0
it('sends nothing forward while front and rear turn alike', ...);                // (awd, 20, 20) === 0
it('sends half of maxFront at half of fullAtSlip, and maxFront beyond it', ...); // (awd, 21, 20) ≈ 0.25; (awd, 23, 20) === 0.5
it('sends nothing forward when the front turns faster (braking, lift-off)', ...); // (awd, 18, 20) === 0
it('handles a standing start without dividing by zero', ...);                    // (awd, 20, 0) === 0.5
it('splits the same in reverse as forwards', ...);                               // (awd, -22, -20) === 0.5
// vehicle.test.js – Supraens fysik med og uden awd
it('rear drive: the front wheels only roll (frontShare stays 0)', ...);          // vagt-test: består allerede
it('four-wheel drive pulls away faster from a standstill on full throttle', ...); // fart efter 1,5 s: awd > rwd
it('four-wheel drive never sends more than maxFront forward', ...);              // 0 < max(frontShare) ≤ 0.5
// car-defs.test.js (describe.each over DRIVABLE)
it('has four-wheel drive exactly when the car list says awd', ...);              // !!physics.awd === (entry.drive === 'awd')
```

- [ ] **Trin 2:** `npx vitest run tests/physics tests/cars/car-defs.test.js` → FAIL (modulet findes ikke, og awd ignoreres).
- [ ] **Trin 3:** Implementér `awd.js`. I `vehicle.js`:
  - `share = awdFrontShare(p.awd, wheels[2].omega, (wheels[0].omega + wheels[1].omega) / 2)`.
  - Hvert forhjul får `drive · share / 2` med i sin implicitte opdatering. Baghjulene får `drive · (1 − share)`.
  - `wheelOmegaDriven` forbliver baghjulene, fordi de er hovedakslen.
  - `state.frontShare = share`.
- [ ] **Trin 4:** `npm test` → PASS. Alle eksisterende fysik-, assist- og økonomitests skal bestå uændret.
- [ ] **Trin 5:** Commit `feat: firehjulstræk, der sender kraft frem, når baghjulene glider`.

### Task 3: Pladens tekst og gemning

**Filer:**
- Opret: `src/game/plate-text.js`
- Ændr: `src/game/save.js`
- Test: `tests/game/plate-text.test.js` (ny), `tests/game/save.test.js`

**Interfaces:**
- Producerer `PLATE_MAX = 8`, `DEFAULT_PLATE = 'DRIFT'`.
- Producerer `normalizePlate(raw: unknown) → string`: store bogstaver, kun `[A-Z0-9 -]`, højst 8 tegn. Mellemrum i enderne fjernes, og to mellemrum i træk bliver til ét. Ikke-tekst giver `''`.
- Producerer `plateOrDefault(raw) → string`: `normalizePlate(raw)`, eller `DEFAULT_PLATE`, hvis resultatet er tomt.
- Producerer `save.plate` (string, altid gyldig).

- [ ] **Trin 1: Skriv de fejlende tests**

```js
it('upper-cases and keeps letters, digits, spaces and hyphens', ...);   // 'ae86-go' → 'AE86-GO'
it('drops other characters, including Japanese and emoji', ...);       // 'dr!ft ø 🚗 群馬' → 'DRFT'
it('cuts to 8 characters and tidies spaces', ...);                     // '  my   drift car ' → 'MY DRIFT'
it('gives an empty string for non-text', ...);                         // null, 42, {} → ''
it('falls back to DRIFT when nothing is left', ...);                   // plateOrDefault('***') === 'DRIFT'
// save.test.js
it('starts new players on the DRIFT plate', ...);                      // defaultSave().plate === 'DRIFT'
it('keeps a saved plate and cleans a bad one', ...);                   // 'vuld3' → 'VULD3'; 99 → 'DRIFT'; 'x'.repeat(50) → 'XXXXXXXX'
it('gives old saves (v1, and v2 without plate) the DRIFT plate and loses nothing else', ...);
```

- [ ] **Trin 2:** `npx vitest run tests/game/plate-text.test.js tests/game/save.test.js` → FAIL.
- [ ] **Trin 3:** Implementér. `defaultSave()` får `plate: DEFAULT_PLATE`. `readV2` læser `plateOrDefault(raw.plate)`. Versionen forbliver 2, fordi et manglende felt giver standarden.
- [ ] **Trin 4:** Samme kommando → PASS, `npm test` → PASS.
- [ ] **Trin 5:** Commit `feat: spillerens nummerplade i gemningen (regler og standarden DRIFT)`.

### Task 4: Pladen på bilerne (AE86 og Supra først)

**Filer:**
- Opret: `src/cars/plate-uv.js` (ren), `src/cars/plate-art.js`
- Ændr: `src/cars/load-car-model.js` (`applyPlate` og kaldet i `loadCarModel`), `src/cars/dispose-model.js`, `src/cars/ae86-trueno.js`, `src/cars/supra-a80.js`, `src/main.js` (sæt teksten ved start), `public/assets/CREDITS.md` (noten om ændringer)
- Test: `tests/cars/plate-uv.test.js` (ny), `tests/cars/plate-art.test.js` (ny), `tests/cars/load-car-model.test.js`, `tests/cars/dispose-model.test.js`, `tests/cars/car-defs.test.js`, `tests/scripts/car-assets.test.js`

**Interfaces:**
- Producerer `plateUVs(points: Float32Array /* xyz i bilens rum: +z frem, y op, meter */) → { uv: Float32Array, aspect: number }`.
  - Punkter med z ≥ 0 er forpladen, og den ses forfra: `u = (x − minX) / w`.
  - Punkter med z < 0 er bagpladen, og den ses bagfra: `u = (maxX − x) / w`.
  - For begge er `v = (y − minY) / h`. Rammen regnes for hver side for sig.
  - `aspect` er gennemsnittet af siderne (bredde/højde).
- Producerer `aspectKey(aspect) → number`: rundet til 0,25 og holdt inden for 1–6.
- Producerer `plateMaterial(aspect) → THREE.MeshStandardMaterial` (ét pr. `aspectKey`, `userData.shared = true`, canvas 128 px høj og `128 · key` bred, højst 1024).
- Producerer `setPlateText(text)`: tegner alle pladematerialers canvas igen og sætter `needsUpdate`. Den tegner igen, når Archivo er hentet (`document.fonts.load('700 100px Archivo')`). Uden 2D-kontekst (jsdom) springes tegningen over.
- Producerer `applyPlate(root, plate, materialFor = plateMaterial) → number` (antal plader). `plate` er netop én af tre former:
  - `{ materials: [navne] }`: alle meshes med et materiale med det navn.
  - `{ nodes: [navne] }`: alle meshes med det navn eller under en node med det navn.
  - `{ mounts: [{ x, y, z, width, height }] }`: et nyt plan i bilens rum, der vender udad (z > 0 frem, z < 0 bagud), lagt under `body`.
  - Punkterne regnes om til bilens rum med `inverse(root.matrixWorld) · mesh.matrixWorld`.
  - Rammer `plate` intet, gives en advarsel i konsollen ligesom de målte afvigelser.
- `loadCarModel` kalder `applyPlate` efter flytningen til tyngdepunktet og returnerer `plates`.
- `disposeModel` springer materialer med `userData.shared` og deres teksturer over.
- AE86: `plate: { materials: ['LicensePlate'] }`. Supra: `plate: { materials: ['numberplate'] }`.

- [ ] **Trin 1: Skriv de fejlende tests**

```js
// plate-uv.test.js – en forplade ved z = 2 og en bagplade ved z = −2, begge x −0,2…0,2, y 0,3…0,4
it('reads the front plate left to right as seen from the front', ...);  // x −0,2 → u 0; x 0,2 → u 1
it('reads the rear plate left to right as seen from behind', ...);      // x −0,2 → u 1; x 0,2 → u 0
it('puts the bottom of each plate at v = 0', ...);                      // y 0,3 → v 0; y 0,4 → v 1
it('measures the plate shape for its texture', ...);                    // aspect ≈ 4; en enkelt 0,33 × 0,165-plade → 2
it('keeps the texture shapes few', ...);                                // aspectKey(4.7) === 4.75; (0.4) === 1; (9) === 6
// plate-art.test.js (jsdom)
it('shares one material per plate shape, marked shared', ...);          // plateMaterial(2) === plateMaterial(2.1); ≠ plateMaterial(4.7)
it('sizes the canvas to the plate shape', ...);                         // key 2 → 256 × 128; key 6 → 768 × 128
it('marks every plate texture for upload when the text changes', ...);  // version stiger efter setPlateText('AE86')
// load-car-model.test.js (three i node, syntetiske meshes)
it('gives meshes with the plate material the shared plate material and new UVs', ...);
it('finds plates by node name too', ...);
it('adds a plate facing outwards at each mount', ...);                  // mount z = −2 → planets normal peger mod −z
it('works in the car space: a model turned by yawOffset still reads right', ...);
// dispose-model.test.js
it('leaves shared plate materials and their textures alone', ...);
// car-defs.test.js (describe.each over DRIVABLE)
it('says where its plate is in exactly one way', ...);                  // én af materials / nodes / mounts, ikke tom
```

Udvid `car-assets.test.js` med `plate: 'LicensePlate'` (AE86) og `plate: 'numberplate'` (Supra), og tjek dem i begge udgaver.

- [ ] **Trin 2:** `npx vitest run tests/cars tests/scripts/car-assets.test.js` → FAIL.
- [ ] **Trin 3:** Implementér. Udseendet tegnes sådan:
  - hvid flade `#f4f4f0` med en tynd kant `#1a1a1a` (ca. 4 % af højden) inden for kanten;
  - teksten i `700 <px> Archivo`, sort `#111`, centreret;
  - højst 72 % af højden, og den gøres mindre med `measureText`, til den holder sig inden for kanten.

  I `main.js`: kald `setPlateText(save.plate)` ved start. Noten i `CREDITS.md`: "nummerpladen viser spillerens egen tekst".
- [ ] **Trin 4:** `npm test` → PASS. Browser (`claude-test`): AE86 og Supra i garagen og i Freestyle, High og Light:
  - "DRIFT" står for og bag, læseligt og ikke spejlvendt.
  - Sæt `save.plate` i testkonteksten, og teksten skifter.
  - Skift bil og Car detail flere gange: pladen er stadig tegnet (Review Focus 2).
- [ ] **Trin 5:** Commit `feat: spillerens nummerplade på AE86 og Supra`.

### Task 5: Pladen i garagen

**Filer:**
- Ændr: `src/ui/garage.js`, `src/ui/ui.css`, `src/main.js`
- Test: `tests/ui/garage.test.js`

**Interfaces:**
- Producerer `garageModel(garage, viewedId, paints = [], plate = DEFAULT_PLATE)` → modellen får `plate`.
- Producerer callback'en `onPlate(text)`. Den kaldes med `plateOrDefault(...)`, når man trykker Enter, eller når feltet mister fokus med en ændret tekst.
- Consumes `normalizePlate`, `plateOrDefault` og `DEFAULT_PLATE` (Task 3) og `setPlateText` (Task 4).

- [ ] **Trin 1: Skriv de fejlende tests**

```js
it('shows the plate under the paint dots as a text field labelled License plate', ...);
it('cleans the text while typing', ...);                    // input 'ab-12 ø' → værdien 'AB-12 '
it('Enter saves the plate once and neither buys nor drives', ...);   // onPlate('AB-12') én gang; onDrive/onBuy ikke kaldt
it('Escape puts the old plate back and stays in the garage', ...);   // værdien = model.plate; onBack ikke kaldt
it('arrow keys move the text cursor, not the car', ...);    // onView ikke kaldt
it('typing keys never reach the page (driving keys stay quiet)', ...); // en keydown-lytter på window får intet fra feltet
it('saves DRIFT when the field is emptied', ...);           // '' + Enter → onPlate('DRIFT')
it('saves on blur only when the text changed', ...);
```

- [ ] **Trin 2:** `npx vitest run tests/ui/garage.test.js` → FAIL.
- [ ] **Trin 3:** Implementér feltet:
  - Under lakken står en `<label class="garage-plate">` med teksten "Plate" og et `<input class="plate-input" maxlength="8" spellcheck="false" autocomplete="off" aria-label="License plate">`.
  - Feltets `keydown` stopper udbredelsen for alle taster. Enter gemmer og fjerner fokus. Escape fortryder og fjerner fokus.
  - Garagens egen `keydown`-lytter ignorerer også hændelser fra feltet.
  - Styling: feltet ligner pladen (hvid, sort Archivo 700, tynd mørk kant, `text-transform: uppercase`, ca. 9 ch bred) med en tydelig fokusring.

  `main.js`: `onPlate(text)` sætter `save.plate = text`, gemmer (`persist()`) og kalder `setPlateText(text)`.
- [ ] **Trin 4:** `npm test` → PASS. Browser: skriv en plade i garagen og tryk Enter.
  - Bilen på drejeskiven skifter med det samme.
  - Genindlæs: pladen huskes.
  - Freestyle viser den samme plade.
  - Enter i feltet købte og kørte ikke.
- [ ] **Trin 5:** Commit `feat: skriv din egen nummerplade i garagen`.

### Task 6: Inspektionsværktøjet og Nissan Silvia (S13)

**Filer:**
- Opret: `scripts/cars/inspect.mjs`, `scripts/cars/s13.config.js`, `src/cars/s13.js`, `public/assets/cars/s13/s13-{high,light}.glb`
- Ændr: `src/cars/index.js`, `tests/scripts/car-assets.test.js`, `public/assets/CREDITS.md`

`inspect.mjs <glb>` er et udviklerværktøj, der kun læser og skriver ud, så det får ingen test (en ruling). Det skriver:
- `asset.extras` (titel, forfatter, licens, kilde);
- trekanter i alt;
- for hvert materiale: navn, trekanter, grundfarve (hex), om det har en tekstur, og rammens midte og størrelse i scenens enheder (med nodernes transformationer);
- nodenavne, der ligner hjul, dæk, fælge, kalibre eller plader.

- [ ] **Bilen:** `1992-nissan-silvia-s13`, bagged_ls (CC BY 4.0). 54k trekanter, så kun Light slankes. Hjulene ligger som separate meshes (`Rim1…`, `Tyre…`). Find deres forældre-noder, eller brug `wheelParts`. Pladen er materialerne `Plate` og `Plateb`.
- [ ] **Startpunkter** (kontrolleres med kilde): Silvia K's med SR20DET.
  - Motor: 205 PS ved 6.000 o/min, 274 Nm ved 4.000, rødt felt ca. 7.500.
  - Gearkasse: 5-trins 3,321 / 1,902 / 1,308 / 1,000 / 0,759, bak ca. 3,38, træk ca. 4,11.
  - 1.230 kg, akselafstand 2.475 mm, 4.470 × 1.690 mm, ca. 55 % foran.
- [ ] Opskriftens trin 1–10.

### Task 7: Nissan 200SX Silvia (S14)

- [ ] **Bilen:** `nissan-200sx-silvia-s14`, Lexyc16 (CC BY 4.0). 18k trekanter, så begge udgaver beholder geometrien. Materialerne har kun numre (`Material.0xx`), så hjul, lak og plade findes med `inspect.mjs`, som på Supraen.
- [ ] **Startpunkter:** kouki med SR20DET.
  - Motor: 220 PS ved 6.000, 275 Nm ved 4.800, rødt ca. 7.500.
  - Gearkasse: 3,321 / 1,902 / 1,308 / 1,000 / 0,759, træk ca. 4,08.
  - 1.250 kg, 2.525 mm, 4.520 × 1.730 mm, ca. 55 % foran.
- [ ] Opskriftens trin 1–10.

### Task 8: Nissan 180SX (1989)

- [ ] **Bilen:** `nissan-180sx-1989-updated`, Lexyc16 (CC BY-NC 4.0, ligesom Supraen). 25k trekanter. Pladen er `number_pl` (geometri) med `number_tex`. Hjulmaterialerne er `wheel_tire`, `wheel_rims` og `wheel_focus`.
- [ ] **Startpunkter:** CA18DET.
  - Motor: 175 PS ved 6.400, 225 Nm ved 4.000, rødt ca. 7.000.
  - Gearkasse: 3,321 / 1,902 / 1,308 / 1,000 / 0,838, træk ca. 4,08.
  - 1.200 kg, 2.475 mm, 4.540 × 1.690 mm, ca. 55 % foran.
- [ ] Opskriftens trin 1–10.

### Task 9: Mazda MX-5 (NA)

- [ ] **Bilen:** `mazda-miata-mx-5-na`, Lexyc16 (CC BY 4.0). 51k trekanter, så kun Light slankes lidt. Materialerne har kun numre.
- [ ] **Startpunkter:** B6ZE 1,6.
  - Motor: 120 PS ved 6.500, 136 Nm ved 5.500, rødt ca. 7.000.
  - Gearkasse: 3,136 / 1,888 / 1,330 / 1,000 / 0,814, bak 3,758, træk 4,30.
  - 950 kg, 2.265 mm, 3.970 × 1.675 mm, ca. 52 % foran.
  - Svag som AE86'en: drift-hjælpens hjælp til svage biler skal tage den.
- [ ] Opskriftens trin 1–10.

### Task 10: BMW M3 (E30)

- [ ] **Bilen:** `free-bmw-m3-e30`, Martin Trafas (CC BY 4.0). 117k trekanter og 4096 px-teksturer (68 MB rå). Begge udgaver får mindre teksturer, og Light slankes. Hjulene er separate meshes (`BMW_E30_M3_RIM…`, `…TIRE…`, `Brembo_Calipers…`). Der er ingen navngiven plade: find den, eller brug `mounts`.
- [ ] **Startpunkter:** S14B23 uden katalysator.
  - Motor: 200 PS ved 6.750, 240 Nm ved 4.750, rødt ca. 7.250.
  - Gearkasse: Getrag 265 3,72 / 2,40 / 1,77 / 1,26 / 1,00, bak 4,23, træk 3,25.
  - 1.200 kg, 2.562 mm, 4.345 × 1.680 mm, ca. 52 % foran.
  - Billisten har allerede `driveOptions: ['rwd', 'awd']`. Det ændres ikke.
- [ ] Opskriftens trin 1–10.

### Task 11: Mazda RX-7 (FC3S)

- [ ] **Bilen:** `mazda-rx-7-fc3s-akagis-white-comet-remake`, Myedsu (CC BY 4.0). 145k trekanter, så Light slankes. Hjulnoderne er `wheel.FR`, `wheel.RR.001` osv. Pladen er materialet `numberplate`.
  - Modellen har dekorationer fra "remaket", der hører til en tegneserie: tekst og mærker på karosseriet (fx materialerne `text_color` og `kit_paint`). Navne og logoer fra tegneserien skjules med `hideNodes` eller `hideTextures`, så bilen hedder og ser ud som en almindelig FC (spec §5.3).
- [ ] **Startpunkter:** 13B-T, sidste serie.
  - Motor: 205 PS ved 6.500, 270 Nm ved 3.500, rødt ca. 7.000.
  - Gearkasse: 3,483 / 2,015 / 1,391 / 1,000 / 0,762, træk ca. 4,10.
  - 1.250 kg, 2.430 mm, 4.335 × 1.690 mm, ca. 51 % foran.
- [ ] Opskriftens trin 1–10.

### Task 12: Mazda RX-7 (FD)

- [ ] **Bilen:** `mazda-rx-7-fd`, Lexyc16 (CC BY 4.0). 37k trekanter, så begge udgaver beholder geometrien. Materialerne har kun numre.
- [ ] **Startpunkter:** 13B-REW, 280 PS-udgaven.
  - Motor: 280 PS ved 6.500, 314 Nm ved 5.000, rødt ca. 8.000.
  - Gearkasse: 3,483 / 2,015 / 1,391 / 1,000 / 0,719, træk 4,10.
  - 1.280 kg, 2.425 mm, 4.295 × 1.760 mm, ca. 50 % foran.
- [ ] Opskriftens trin 1–10.

### Task 13: Lexus SC300 (1993)

- [ ] **Bilen:** `lexus-sc300-1993`, Lexyc16 (CC BY 4.0). 95k trekanter, så Light slankes. Materialerne har kun numre.
- [ ] **Startpunkter:** 2JZ-GE med manuel W58.
  - Motor: 225 hp ved 6.000, 298 Nm ved 4.800, rødt ca. 6.800.
  - Gearkasse: 3,285 / 1,894 / 1,275 / 1,000 / 0,783, træk ca. 3,92.
  - 1.560 kg, 2.690 mm, 4.850 × 1.795 mm, ca. 53 % foran.
- [ ] Opskriftens trin 1–10.

### Task 14: BMW M3 (E36)

- [ ] **Bilen:** `bmw-e36-m3`, Martin Trafas (CC BY 4.0). 67k trekanter, så Light slankes. Der er ingen hjulnoder, så hjulene findes med `inspect.mjs` (materialet `Tire.001`). Pladen er materialet `LicencePlate`.
- [ ] **Startpunkter:** S50B30 (Europa).
  - Motor: 286 PS ved 7.000, 320 Nm ved 3.600, rødt ca. 7.250.
  - Gearkasse: 4,20 / 2,49 / 1,66 / 1,24 / 1,00, træk ca. 3,15.
  - 1.460 kg, 2.700 mm, 4.433 × 1.710 mm, ca. 51 % foran.
- [ ] Opskriftens trin 1–10.

### Task 15: Toyota Chaser Tourer V (JZX100)

- [ ] **Bilen:** `toyota-chaser-tourer-v-jzx100`, GT Cars: Hyperspeed (CC BY 4.0). 184k trekanter, så begge udgaver slankes og skal have `weights`. Materialerne hedder `Meshes…Mtl`. Hjulene er `Meshesrim1Mtl` og et dækmateriale, som findes.
- [ ] **Startpunkter:** 1JZ-GTE VVT-i med R154.
  - Motor: 280 PS ved 6.200, 378 Nm ved 2.400, rødt ca. 7.000.
  - Gearkasse: 3,251 / 1,955 / 1,310 / 1,000 / 0,753, træk ca. 3,91.
  - 1.510 kg, 2.730 mm, 4.715 × 1.755 mm, ca. 53 % foran.
  - `driveOptions: ['rwd', 'awd']` står allerede i billisten.
- [ ] Opskriftens trin 1–10.

### Task 16: Nissan Skyline GT-R (R34) med firehjulstræk

- [ ] **Bilen:** `nissan-skyline-r34-gt-r`, Lexyc16 (CC BY 4.0). 62k trekanter, så Light slankes. Materialerne har kun numre.
- [ ] **Startpunkter:** RB26DETT med Getrag 6-trins.
  - Motor: 280 PS ved 6.800, 392 Nm ved 4.400, rødt ca. 8.000.
  - Gearkasse: 3,827 / 2,360 / 1,685 / 1,312 / 1,000 / 0,793, træk ca. 3,55.
  - 1.560 kg, 2.665 mm, 4.600 × 1.785 mm, ca. 55 % foran.
- [ ] **Firehjulstræk:** `awd: { maxFront: 0.5, fullAtSlip: 0.1 }`. ATTESA E-TS kører på baghjulene og sender op til 50 % frem, når baghjulene glider.
  - Kan R34'en ikke holde driftet i assist-testene på High, hæves `fullAtSlip` i trin op til 0,3, så der skal mere glid til, før forhjulene trækker.
  - `maxFront` bliver 0,5, og drift-hjælpen ændres ikke.
  - Valget skrives som en ruling med testens tal.
- [ ] Opskriftens trin 1–10. Testen "has four-wheel drive exactly when the car list says awd" (Task 2) dækker nu R34'en. I browseren: R34'en kan drifte rundt om cirklen på High (spec §8 punkt 9).

### Task 17: Ford Mustang Shelby GT500

- [ ] **Bilen:** `ford-mustang-shelby-gt500`, Jiaxing (CC BY 4.0). 348k trekanter og ingen teksturer. Modellen er **rigget**: hjulnoderne er `GT500.Wheel.Ft.R` osv., og knoglerne er `DEF-Wheel…`. Materialet `plate` bruges også på undervognen, så pladen findes med `nodes` eller `mounts`.
- [ ] **Først en prøve:** drejer og styrer hjulene, når noderne (eller knoglerne) drejes? Overlever det scriptet?
  - Hvis ikke: Mustangen springes over (spec §5.3).
  - Ruling: `Mustang sprunget over – <grund>`. Bilen bliver stående som "Coming soon", og brugeren får besked i den endelige besked.
  - Resten af tasken droppes.
- [ ] **Startpunkter:** 2020-årgangen, 5,2 V8 med kompressor og Tremec 7-trins dobbeltkobling.
  - Motor: 760 hp ved 7.300, 847 Nm ved 5.000, rødt ca. 7.500.
  - Gearkasse: ca. 3,36 / 2,07 / 1,50 / 1,16 / 0,86 / 0,68 / 0,58, træk 3,73, `shiftTime` ca. 0,1.
  - 1.890 kg, 2.720 mm, 4.818 × 1.916 mm.
  - **Ca. 57 % foran:** testen "45–55 % on the front axle" udvides til 45–58 % med en note om, at den rigtige GT500 ligger der.
- [ ] Opskriftens trin 1–10. Med 760 hk er risikoen størst ved "holding only the throttle does not drift forever". Justér dæk og affjedring, ikke drift-hjælpen.

### Task 18: Samlet tjek

- [ ] `npm test` og `npm run build` → grønne.
- [ ] **Filstørrelser:** alle `public/assets/cars/*/*.glb` tilsammen (mål: under ca. 200 MB, ingen fil over 100 MB). Tallet skrives i ledgeren og i den endelige besked.
- [ ] **Browser** (1366×768, `claude-test`):
  - Et kontaktark med alle kørbare biler i garagen (High) og i Freestyle med kamera C (Light). Hver bil viser spillerens plade for og bag.
  - En ny spiller: start med AE86'en, skriv en plade, kør Freestyle.
  - Chromebook-efterligning: Auto henter Light, og fps-boksen viser Low (auto).
- [ ] **Credits** i Settings viser alle bilerne. `CREDITS.md` har en række pr. bil.
- [ ] **Spec §8:** gennemgå punkterne 4, 5, 9, 11 og 12, og skriv i ledgeren, hvordan hvert er vist.
