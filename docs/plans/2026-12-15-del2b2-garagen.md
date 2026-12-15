# Del 2b2: Garagen, menuerne og den nye gemning: byggeplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Mål:** Spillet åbner i en startmenu med den valgte bil i studielys. Man kan gå i garagen, dreje bilerne, se Rating og Potential, købe, sælge, vælge lak og trykke Drive. Settings og ⚙ findes på alle skærme, admin ligger bag en kode, og gemningen bliver v2 med ejede biler, uden at nogen mister penge. Når planen er færdig, kan del 2b udgives (først når brugeren siger ja).

**Arkitektur:** Ren logik ligger i `src/game/` og testes uden three.js: gemning v2 (`save.js`), garagen (`garage-state.js`), admin (`admin.js`), skærmskift (`screens.js`) og drejeskiven (`turntable.js`). UI-delene i `src/ui/` er DOM-komponenter, som kun kender deres egne data og melder tilbage med callbacks, som pausemenuen gør i dag. `main.js` binder det hele sammen: skærmene `menu`, `garage` og `freestyle` deler én scene og én render-løkke. Menuen og garagen viser bilen på et udstillingsgulv i studielyset, mens Freestyle viser drift-pladsen med himlen.

**Tech stack:** three@0.187.0, vite@8.4.2, vitest@5.1.2 (jsdom), Node 26. Ingen nye afhængigheder.

**Spec:** [`docs/specs/2026-12-14-del2-garage-og-biler-design.md`](../specs/2026-12-14-del2-garage-og-biler-design.md): §5.1, §5.2, §5.4 (salg), §5.8, §5.9, §5.10 og §6.

**Gren:** `del2b-garage` (fortsætter efter 2b1).

## Globale krav

- Al tekst i spillet er på **engelsk**, tal i `en-US`-format ($12,480, 1,510 kg). Kode-kommentarer må være på dansk.
- `src/game/*.js` og `src/cars/catalog.js` må ikke importere three.js.
- **Stil:** menuerne følger HUD'ens "Heat"-stil i `ui.css`: mørke glas-felter, varme-farven kun på den valgte eller vigtigste knap, Archivo. Ingen nye farver ud over dem i `:root`. Synligt tastatur-fokus, og `prefers-reduced-motion` slår animationer fra.
- **Gemning:** samme nøgle `driftgame.save.v1`, `version: 2` indeni. Ødelagte eller ukendte data giver standarder. AE86'en (`ae86-trueno`) ejes altid og kan ikke sælges.
- **Penge:** 5 point = $1 (`POINTS_PER_DOLLAR`, dobbelt så meget som i del 1; brugerens valg 2026-12-15). `START_MONEY` og priserne kommer fra `src/game/rating.js`. Salg giver `sellPrice(car, rating(car))`, altså 70 %.
- **Biler uden model** (12 af 14) står i garagen med tal og pris, men knappen siger `Coming soon`, og de kan ikke købes eller køres.
- **Admin-koden:** kun dens SHA-256-fingeraftryk står i koden. Selve koden står aldrig i repoet, i commits eller i planen.
- **Kun den viste bil** ligger i hukommelsen. En model, man skifter væk fra, frigives med `disposeModel`.
- Browser-tjek kun i den isolerede Playwright-kontekst `claude-test`. Brugerens egen gemning må aldrig røres.
- Commits som `vuldebulde <253106552+vuldebulde@users.noreply.github.com>`, besked slutter med `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Aldrig force-push. Ingen merge eller push til `main` uden brugerens ja.

## Review Focus

1. **En gammel gemning fra den offentlige side** (v1 med penge, point, indstillinger og Supra-lak) bliver til v2 uden tab. Penge, point og indstillinger bevares, AE86'en er ejet og valgt, og Supra-lakken ligger under `cars['supra-a80']`. Pengene fordobles, fordi priserne er fordoblet, og de er mindst `START_MONEY`. *(Task 1)*
2. **Hurtige klik i garagen, mens biler hentes:** kun den sidst valgte bil kommer i scenen, og Drive midt i en indlæsning kører den rigtige bil. Ingen model bliver liggende. *(Task 3: `createModelSlot`; Task 7: browser)*
3. **At forlade banen midt i en combo** (pausemenuen → Garage eller Main menu) banker combo'en og gemmer pengene. En combo, der lige er tabt, giver intet. *(Task 3: `bankNow`; Task 7)*
4. **Taster fra menuerne siver ikke ind i kørslen:** Enter, pile, Esc og Space i menuerne driver ikke bilen. De åbner heller ikke pausemenuen, når Freestyle starter, og ingen taster hænger. *(Task 3: `input.setActive`)*
5. **Bilen kan ikke hentes** (skolens wifi falder ud) i garagen, ved Freestyle eller ved et Car detail-skift.
   - Der kommer en tydelig besked, som forsvinder igen og ikke ligger over bilen.
   - Menuerne virker stadig, og man kan prøve igen.
   - Et fejlet Car detail-skift sætter valget tilbage til den udgave, der vises. Fejler den gemte udgave ved opstart, prøves den anden.
   - *(Task 3: `createModelSlot`; Task 4: `showNotice` og `setValue`; Task 7. Fundet i den afsluttende gennemgang af 2b1.)*

---

### Task 1: Gemning v2

**Filer:**
- Ændr: `src/game/save.js`
- Test: `tests/game/save.test.js`

**Interfaces:**
- Producerer: `defaultSave()` → `{ version: 2, money: START_MONEY, totalPoints: 0, ownedCars: ['ae86-trueno'], selectedCar: 'ae86-trueno', cars: {}, admin: false, settings: { assist, gearbox, quality, carDetail, time, wet, sound } }`. `settings.paint` findes ikke længere: lak ligger pr. bil i `cars[id].paint`.
- Producerer: `STARTER_CAR = 'ae86-trueno'` (eksporteret). `loadSave(storage)` og `saveGame(data, storage)` har samme signatur som før.

- [ ] **Trin 1: Skriv de fejlende tests**

```js
it('gives a new player the AE86, the start money and version 2', ...);       // money === START_MONEY
it('upgrades a v1 save: keeps money, points and settings, owns and selects only the AE86', ...);
it('moves the old Supra paint from settings.paint to cars["supra-a80"].paint', ...);
it('doubles the money of an old save, because prices doubled, and lifts it to at least START_MONEY', ...);  // 0 → START_MONEY, 50000 → 100000
it('keeps owned cars, selected car, paints and admin from a v2 save', ...);
it('drops unknown car ids, always owns the AE86 and selects it when the selected car is not owned', ...);
it('ignores broken cars data and a non-boolean admin', ...);                 // cars: 'x', admin: 'yes'
```

- [ ] **Trin 2:** `npx vitest run tests/game/save.test.js` → FAIL.
- [ ] **Trin 3:** Implementér. Kendte bil-id'er er `CATALOG`s id'er (import fra `src/cars/catalog.js`, ren data). En gemning uden `version: 2` er v1 og opgraderes: `money = max(2 · money, START_MONEY)` (v1-penge blev tjent med $1 pr. 10 point), `ownedCars = [STARTER_CAR]`, og `settings.paint` (streng) bliver til `cars['supra-a80'] = { paint }`. En v2-gemning valideres felt for felt: `ownedCars` filtreres til kendte id'er uden dubletter med AE86'en altid med, `selectedCar` skal være ejet (ellers AE86'en), og `cars` beholder kun kendte id'er med en `paint`-streng.
- [ ] **Trin 4:** Samme kommando → PASS. `npm test` → de gamle save-tests er rettet til v2 (`paint` er flyttet), alt grønt.
- [ ] **Trin 5:** Commit `feat: gemning v2 med ejede biler, lak pr. bil og admin`.

### Task 2: Garagen og admin som ren logik

**Filer:**
- Opret: `src/game/garage-state.js`, `src/game/admin.js`
- Test: `tests/game/garage-state.test.js`, `tests/game/admin.test.js`

**Interfaces:**
- Consumes: gemningen fra Task 1, `CATALOG`, `shopPrice`, `sellPrice` og `rating` fra `rating.js`.
- Producerer: `createGarage(save, { drivable: Set<string>, catalog = CATALOG })` med:
  - `entry(id)` → katalog-posten eller `null`;
  - `sorted()` → hele kataloget sorteret efter butikspris (AE86'en først), lige priser efter navn;
  - `price(id)`, `sellValue(id)`, `owned(id)`;
  - `action(id)` → `{ kind: 'drive' | 'buy' | 'need' | 'soon', price, missing }` (`soon` = ingen model, uanset om bilen er ejet);
  - `canSell(id)`;
  - `buy(id)`, `sell(id)` og `select(id)` → `boolean`;
  - `paintOf(id)` → `string | null` og `setPaint(id, paint)`.
- Producerer: `admin.js`:
  - `ADMIN_HASH` (hex);
  - `normalizeCode(text)` (trim og små bogstaver);
  - `checkAdminCode(text, subtle = globalThis.crypto.subtle)` → `Promise<boolean>`;
  - `MAX_ADMIN_MONEY = 10_000_000`;
  - `adminMoney(value)` → et helt tal mellem 0 og `MAX_ADMIN_MONEY`, eller `null` for noget, der ikke er et tal;
  - `unlockAll(save, catalog = CATALOG)`.

- [ ] **Trin 1: Skriv de fejlende tests**

```js
// garage-state
it('lists all 14 cars, AE86 first, then by price', ...);
it('says drive for an owned drivable car, buy when affordable, need with the missing amount, soon without a model', ...);
it('buys with exactly enough money: pays, owns and selects the car', ...);   // money === price → 0
it('refuses to buy without the money, twice, or a car without a model', ...); // save uændret
it('sells for 70 % at the current Rating and selects the AE86 when the selected car is sold', ...);
it('never sells the AE86', ...);
it('selects only owned cars that can be driven', ...);
it('remembers the paint per car', ...);
// admin
it('accepts the code with any case and spaces around it, and rejects others', ...);  // via node:crypto webcrypto
it('clamps admin money to 0..10,000,000 and rejects text that is not a number', ...); // -5 → 0, 1e12 → 10_000_000, 'abc' → null, '12,500' → 12500
it('unlocks every car in the catalog and keeps the selected car', ...);
```

- [ ] **Trin 2:** `npx vitest run tests/game/garage-state.test.js tests/game/admin.test.js` → FAIL.
- [ ] **Trin 3:** Implementér. `ADMIN_HASH` regnes ud på Mac'en af brugerens opdigtede kodeord (`node -e` med `crypto.createHash('sha256')` på den normaliserede kode). Kun hashen skrives i filen, og testen bruger en test-hash, der sendes ind (`checkAdminCode(text, subtle, hash = ADMIN_HASH)`), så koden heller ikke står i testen.
- [ ] **Trin 4:** Samme kommando → PASS.
- [ ] **Trin 5:** Commit `feat: garagens køb, salg og lak og admin-koden som ren logik`.

### Task 3: Bilskift under motorhjelmen

Alt det, der i dag er bundet til én bil ved opstart, kan nu skiftes.

**Filer:**
- Ændr: `src/input/input.js`, `src/fx/tire-fx.js`, `src/audio/audio.js`, `src/game/scoring.js`, `src/cars/load-car-model.js`, `src/render/environment.js`
- Opret: `src/cars/model-slot.js`
- Test: `tests/input/input.test.js`, `tests/fx/tire-fx.test.js`, `tests/audio/audio.test.js`, `tests/game/scoring.test.js`, `tests/cars/model-slot.test.js`, `tests/render/environment.test.js`

**Interfaces:**
- Producerer:
  - `input.setActive(bool)`: inaktiv betyder, at tastetryk hverken huskes eller får `preventDefault`. Et skift i begge retninger kalder `releaseAll`.
  - `input.setSteerRates(steerRate, centerRate)`.
  - `tireFx.setCar(physics)`: nye hjulplaceringer.
  - `audio.setEngineSound(engineSound | null)`: den gamle motor stoppes, og den nye bygges. Før `start()` huskes den kun.
  - `scorer.bankNow()` → hændelses-array, samme slags som `update` giver (tomt uden combo).
  - `loadCarModel(def, ctx, url, onProgress)`, hvor `onProgress(loaded, total)` får total 0, når den er ukendt.
  - `environment.preload(key)`: henter og bygger en himmel i cachen uden at vise den.
  - `environment.set(key, { onProgress })`.
- Producerer: `createModelSlot({ load(key, onProgress) → Promise<model>, dispose(model) })` med:
  - `show(key, onProgress)` → `Promise<model | null>` (`null` = et nyere valg overtog);
  - `current` → `{ key, model } | null`;
  - `cancel()`.
  
  Den erstatter `carLoad`-tælleren i `main.js`.

- [ ] **Trin 1: Skriv de fejlende tests**

```js
it('ignores keys while inactive: no held keys, no preventDefault, no pause edge on activation', ...);   // Review Focus 4
it('uses new steering rates after setSteerRates', ...);
it('puts skid marks under the new car’s wheels after setCar', ...);
it('stops the old engine and starts the new one when the engine sound changes after start', ...);
it('only remembers a new engine sound before start, and builds just that one', ...);
it('bankNow banks a running combo straight away and does nothing without one', ...);                 // Review Focus 3
it('bankNow after a lost combo gives nothing', ...);
it('model slot: only the newest show() lands; older results are disposed and resolve null', ...);    // Review Focus 2
it('model slot: a failed older load is ignored, a failed newest load rejects and keeps the old model', ...); // Review Focus 5
it('model slot: showing the key that is already shown does not load again', ...);
it('preload builds the sky once and a later set() of the same key uses it without fetching again', ...);
```

- [ ] **Trin 2:** Kør de seks testfiler → FAIL.
- [ ] **Trin 3:** Implementér. Hver motor-bygger i `audio.js` returnerer `{ drive(d), stop() }`, hvor `stop` stopper og frakobler dens kilder. `loadCarModel` sender `onProgress` videre til `GLTFLoader.loadAsync(url, onProgress)`. `model-slot` skifter først den viste model, når den nye er klar, og først derefter frigives den gamle.
- [ ] **Trin 4:** Samme kommandoer → PASS, `npm test` → grønt (`main.js` bruger stadig de gamle veje).
- [ ] **Trin 5:** Commit `feat: bil, motorlyd, dækspor og taster kan skiftes, mens spillet kører`.

### Task 4: Startmenu, Settings, ⚙ og pausemenuens nye knapper

**Filer:**
- Opret: `src/ui/settings-panel.js`, `src/ui/main-menu.js`, `src/ui/gear-button.js`
- Ændr: `src/ui/pause-menu.js` (bygger på settings-panel), `src/ui/hud.js` (`setVisible`), `src/ui/ui.css`
- Test: `tests/ui/settings-panel.test.js`, `tests/ui/main-menu.test.js`, `tests/ui/hud.test.js`

**Interfaces:**
- Producerer: `buildSettings(parent, settings, onChange, { paints = [] })` → `{ setPaints(list, current), setValue(key, value) }` med de nuværende `GROUPS`, flyttet fra `pause-menu.js`. Er `paints` tom, er der ingen Paint-række. `setValue` markerer et valg uden at melde det tilbage (bruges, når et Car detail-skift fejler og sættes tilbage).
- Producerer: `createPauseMenu(root, settings, onChange, { paints, credits, onClose, onGarage, onMainMenu })`. Det gamle API virker stadig, og de nye knapper `Garage` og `Main menu` sidder ved `Resume`. Den har `setPaints(list, current)`.
- Producerer: `createSettingsMenu(root, settings, onChange, { credits, onClose, onAdminCode(text) → Promise<boolean> })`. Den har titlen `Settings`, knappen `Close` og de samme rækker uden Paint. Derudover har den feltet `Admin code` med knappen `Unlock`. Svaret er `Admin is on. Find it in the main menu.` eller `That code is not right.`. Under feltet står tasterne og credits. Esc lukker.
- Producerer: `createMainMenu(root, { onFreestyle, onGarage, onSettings, onAdmin })` → `{ show({ money, carName, admin }), hide(), isOpen }`.
  - Knapperne er `Freestyle`, `Garage`, `Campaign` (deaktiveret, med `Coming soon`), `Settings` og `Admin` (kun når admin er slået til).
  - Titlen `DRIFT`, pengene øverst og bilens navn nederst.
  - ↑/↓ flytter fokus mellem de aktive knapper. Enter aktiverer den fokuserede knap, og uden fokus starter Enter Freestyle (præcis én gang).
- Producerer: `createGearButton(root, onClick)` → `{ setVisible(bool) }`: ⚙ øverst til højre med `aria-label="Settings"`. HUD'ens fps-boks flyttes til venstre for den.
- Producerer: `hudView.setVisible(bool)` og `hudView.showNotice(message)`: en besked øverst, der forsvinder efter 6 s, til fejl man kan leve med. En ny besked erstatter den gamle. `showError` er stadig den faste boks i midten, men kun til fejl, hvor intet kan køre.

- [ ] **Trin 1: Skriv de fejlende tests**

```js
it('settings panel: same rows and hints as before, and no Paint row without paints', ...);
it('pause menu: Garage and Main menu buttons call back, and the old tests still pass', ...);
it('pause menu: setPaints swaps the paint buttons for the new car and marks its paint', ...);
it('settings menu: a right code says Admin is on, a wrong code says it is not right', ...);
it('settings menu: Escape closes it', ...);
it('main menu: Enter with nothing focused starts Freestyle once', ...);
it('main menu: arrows skip the disabled Campaign, and Enter on Garage opens the garage once', ...);
it('main menu: shows Admin only for admins, the money and the car name', ...);
it('gear button opens settings and can be hidden', ...);
it('hud can be hidden and shown', ...);
it('a notice shows at the top, is replaced by a newer one and disappears after 6 s', ...);
it('settings panel: setValue marks a choice without calling back', ...);
```

- [ ] **Trin 2:** `npx vitest run tests/ui` → FAIL.
- [ ] **Trin 3:** Implementér og style i `ui.css`. Titlen `DRIFT` sættes i Archivo 900, kursiv og bred (`font-stretch: 125%`). Den valgte menuknap får varme-farven, og resten er glas.
- [ ] **Trin 4:** Samme kommando → PASS, `npm test` → grønt.
- [ ] **Trin 5:** Commit `feat: startmenu, Settings med admin-felt, tandhjul og pausemenuens Garage og Main menu`.

### Task 5: Garagen (layout A)

**Filer:**
- Opret: `src/ui/garage.js`
- Ændr: `src/ui/ui.css`
- Test: `tests/ui/garage.test.js`

**Interfaces:**
- Consumes: `createGarage` fra Task 2 (sendes ind, så testen kan bruge en ægte garage på en test-gemning).
- Producerer: `garageModel(garage, viewedId, paints)` (ren). Den giver `{ money, viewed: { id, brand, model, rating, potential, powerHp, weightKg, torqueNm, action, sell, paints, paint }, tiles: [{ id, name, label, ratingFrac, owned, viewed }] }`.
  - `label` er `Owned` eller prisen, `$0` vises som `Owned`.
  - `ratingFrac` er Rating/999.
- Producerer: `createGarageView(root, { onBack, onView(id), onBuy(id), onSell(id), onDrive(id), onPaint(id, paint) })` → `{ show(model), update(model), hide(), isOpen, confirming }`.
- Teksterne (præcis):
  - knapperne `Drive`, `Buy $27,400`, `Need $2,300 more` (grå) og `Coming soon` (grå), og `Sell $19,200`;
  - bekræftelserne `Buy Toyota Supra (A80) for $27,400?` og `Sell Toyota Supra (A80) for $19,200?` med knapperne `Buy`/`Sell` og `Cancel`;
  - tallene `Rating 412`, `Potential 905`, `Power 280 hp`, `Weight 1,510 kg` og `Torque 432 Nm`;
  - tilbage-knappen `Back`.

- [ ] **Trin 1: Skriv de fejlende tests**

```js
it('shows brand, name, Rating and Potential bar and Power, Weight and Torque of the viewed car', ...);
it('lists all cars as tiles with Owned or the price and a small rating bar, sorted like the garage', ...);
it('says Drive, Buy $X, Need $X more or Coming soon, and only Drive and Buy can be pressed', ...);
it('asks once before buying and only buys after Buy is pressed in the question', ...);
it('asks once before selling and has no Sell for the AE86', ...);
it('paint dots show the car’s factory colours and report the chosen one', ...);
it('Left and Right view the previous and next car, Enter presses the main button, Escape goes back', ...);
it('Escape in a question closes the question, not the garage', ...);
```

- [ ] **Trin 2:** `npx vitest run tests/ui/garage.test.js` → FAIL.
- [ ] **Trin 3:** Implementér som skitsen i spec §5.2.
  - Til venstre står mærke og navn, så Rating/Potential-bjælken (fyldt del = Rating, stiplet del op til Potential), tallene, hovedknappen, Sell og lakprikkerne.
  - Forneden ligger felterne på én række, der kan rulles vandret. Den viste bil rulles ind i synsfeltet.
  - Pengene står øverst til højre ved siden af ⚙.
- [ ] **Trin 4:** Samme kommando → PASS.
- [ ] **Trin 5:** Commit `feat: garagen med biler, Rating og Potential, køb, salg og lak`.

### Task 6: Admin panel

**Filer:**
- Opret: `src/ui/admin-panel.js`
- Ændr: `src/ui/ui.css`
- Test: `tests/ui/admin-panel.test.js`

**Interfaces:**
- Consumes: `adminMoney`, `MAX_ADMIN_MONEY` og `unlockAll` fra Task 2 (kaldes af `main.js` via callbacks).
- Producerer: `createAdminPanel(root, { onSetMoney(n), onUnlockAll(), onLeave(), onClose() })` → `{ show({ money }), hide(), isOpen }`.
  - Titlen er `Admin`. Feltet `Money` har knappen `Set` og hurtigknapperne `+$10,000`, `+$100,000` og `+$1,000,000`.
  - Derudover er der `Unlock all cars` (svar: `All cars are yours.`), `Leave admin` og `Close`. Esc lukker.
  - Et felt, der ikke er et tal, giver `Type a number, like 50000.` og sender intet.

- [ ] **Trin 1: Skriv de fejlende tests**

```js
it('sets the typed money, clamped, and refuses text that is not a number', ...);
it('quick buttons add to the money shown, capped at the maximum', ...);
it('unlock all and leave admin call back', ...);
it('Escape closes the panel', ...);
```

- [ ] **Trin 2:** `npx vitest run tests/ui/admin-panel.test.js` → FAIL.
- [ ] **Trin 3:** Implementér.
- [ ] **Trin 4:** → PASS.
- [ ] **Trin 5:** Commit `feat: admin panel med penge, alle biler og Leave admin`.

### Task 7: Skærmene, udstillingsgulvet og indlæsningsbjælken

Her bliver det til et spil: `main.js` binder Task 1–6 sammen.

**Filer:**
- Opret: `src/game/screens.js`, `src/game/turntable.js`, `src/render/showroom.js`, `src/ui/loading-bar.js`
- Ændr: `src/main.js`, `src/ui/ui.css`
- Test: `tests/game/screens.test.js`, `tests/game/turntable.test.js`, `tests/render/showroom.test.js`, `tests/ui/loading-bar.test.js`

**Interfaces:**
- Producerer:
  - `createScreens(handlers)` → `{ current, go(name) }`. `go` kalder `handlers[old].leave(name)` før `handlers[name].enter(old)`. Samme skærm gør intet, og en ukendt skærm kaster.
  - `createTurntable({ autoSpeed = 0.3, resumeAfter = 2 })` → `{ yaw, drag(dxPx), release(), update(dt) }`. Den drejer langsomt af sig selv, følger musen og venter `resumeAfter` sekunder efter et træk.
- Producerer: `createShowroom(scene)` → `{ setVisible(bool), frame(camera, place: 'menu' | 'garage') }`.
  - Et rundt gulv i studielyset, hvor kanten forsvinder i baggrunden (ingen hård kant på skærmbilledet).
  - `frame` sætter kameraet, så bilens midte står 60–70 % inde fra venstre (garagen lidt tættere på).
- Producerer: `createLoadingBar(root)` → `track(label)` → `{ progress(loaded, total), done() }`.
  - Bjælken ses, så længe mindst én indlæsning kører.
  - Ukendt total giver en bjælke, der bølger.
  - Teksterne er `Loading Toyota Supra (A80)` og `Loading the sky`.
- `main.js`:
  - **Skærmene:**
    - `menu` og `garage` viser studielyset, udstillingsgulvet og drejeskiven. Banen og dæksporene er skjult, og input er inaktivt.
    - `freestyle` viser den valgte bil på drift-pladsen med tidspunktet fra Settings.
  - **Opstart:** Spillet starter i `menu`, så den første skærm ikke henter en himmel. Når menu-bilen er vist, hentes himlen i baggrunden (`preload`), så Freestyle starter med det samme.
  - **Kørsel:** `freestyle` laver bilens fysik (`createVehicle`) og sætter `setSteerRates`, `tireFx.setCar` og `audio.setEngineSound`. Den sætter scorerens penge fra `save.money` og kalder `input.setActive(true)`.
  - **Pause og ⚙:** Esc og ⚙ åbner pausemenuen. Garage og Main menu kalder `bankNow`, gemmer og skifter skærm.
  - **Garagen:** Et klik på et felt viser den bil (`createModelSlot`). Biler uden model viser et tomt gulv.
  - **Car detail og Settings:** Car detail henter den viste bil igen. Fejler det, viser `showNotice` det, og valget sættes tilbage med `setValue` og gemmes. Fejler den gemte udgave ved opstart, prøves den anden én gang, før fejlen vises. Tidspunkt og våd asfalt sættes kun i scenen under `freestyle`; i menuerne huskes de blot. Auto-grafikken måler kun under kørsel.

- [ ] **Trin 1: Skriv de fejlende tests**

```js
it('screens: leaves the old screen before entering the new one, and ignores going to the same screen', ...);
it('screens: throws on an unknown screen', ...);
it('turntable: turns slowly by itself, follows a drag, and waits before turning by itself again', ...);
it('showroom: frames the car centre 60–70 % across in 16:9 and 4:3, a little closer in the garage', ...);  // three.js Vector3.project
it('loading bar: shows while something loads, shows percent, waves when the size is unknown, hides when all are done', ...);
```

- [ ] **Trin 2:** Kør de fire testfiler → FAIL.
- [ ] **Trin 3:** Implementér modulerne, og byg `main.js` om. `?car=` forsvinder, fordi garagen vælger bilen.
- [ ] **Trin 4:** `npm test` og `npm run build` → grønne.
- [ ] **Trin 5: Browser-tjek** (1366×768, `claude-test`):
  - Frisk gemning: menuen viser AE86'en i studielys med $1,600. Enter → Freestyle på solnedgang.
  - En falsk v1-gemning (penge $50,000, Supra-lak `Red`) bliver til v2.
  - Køb Supraen og vælg en lak. Drive → Supraen kører med sin motorlyd.
  - Pausemenuen midt i en combo → Main menu: combo'en er banket.
  - Klik hurtigt gennem fem felter i garagen: én bil i scenen, og `renderer.info.memory` vender tilbage.
  - Time of day sat i menuen ændrer ikke studielyset.
  - Bil-filen blokeret (Playwright `route.abort`): beskeden forsvinder igen, menuen virker, og et nyt klik prøver igen.
  - Light-filen blokeret under et Car detail-skift: beskeden kommer, High-bilen kører videre, og menuen viser High igen.
  - Chromebook-efterligning: menuen kommer uden en `.hdr`-forespørgsel før bilen er vist, og der hentes Light.
  - Skærmbilleder af menuen, garagen (AE86, Supra og en "Coming soon"-bil) og kørslen til brugeren.
- [ ] **Trin 6:** Commit `feat: startmenu, garage og kørsel på én side med udstillingsgulv og indlæsningsbjælke`.

### Task 8: Credits i spillet og samlet tjek

**Filer:**
- Ændr: `src/cars/index.js` (`creditLines()`), `src/main.js` (`CREDITS.md` fik AE86'en i 2b1's afsluttende rettelser, og `tests/cars/credits.test.js` holder den opdateret)
- Test: `tests/cars/car-index.test.js`

**Interfaces:**
- Producerer: `creditLines()` → linjerne til Settings og pausemenuen.
  - Bilerne: `Car: <credit>` for hver kørbar bil.
  - Lydene: `Engine sound: <credit>` for hver optagelse, uden dubletter.
  - Til sidst himlene og skrifttypen.

- [ ] **Trin 1:** Test: `it('credits every drivable car and each engine recording once, then skies and font', ...)` → FAIL.
- [ ] **Trin 2:** Implementér, og brug linjerne i begge menuer.
- [ ] **Trin 3:** `npm test` og `npm run build` → grønne. Commit `docs: credits for alle biler i spillet og i CREDITS.md`.
