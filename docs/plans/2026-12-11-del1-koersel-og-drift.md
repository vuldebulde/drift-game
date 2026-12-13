# Del 1: Kørsel og drift: byggeplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Mål:** En bil, der kører og drifter med en CarX-inspireret følelse på drift-pladsen fra grafiktesten. Den giver point, multiplier, combo og penge, der gemmes, og har røg, dækspor, lyd og en HUD.

**Arkitektur:** Vite-projekt i `drift-game/`. Rendering (three.js) og fysik er helt adskilt: fysikken er ren JavaScript uden three-afhængigheder og kører med fast tidsskridt (120 Hz med 4 delskridt). Grafikken læser fysik-tilstanden og interpolerer. Alle bilens tal ligger i én data-fil pr. bil. Banen er data (meter) plus en bygger, der laver 3D-objekterne.

**Tech stack:** three@0.187.0, vite@8.4.2, vitest@5.1.2, Node 26, Web Audio API, Gamepad API, localStorage.

**Spec:** [`drift-game/docs/specs/2026-12-11-del1-koersel-og-drift-design.md`](../specs/2026-12-11-del1-koersel-og-drift-design.md). Læs den først. Grafiktesten i [`spike-showroom/`](../../../spike-showroom/) er reference for grafikken (`scene.js`), men den er smid-væk-kode: flyt logikken over, ikke filen.

## Globale krav

- Spillet er originalt: ingen navne, biler, baner, grafik eller lyd fra CarX, Drift Hunters eller andre spil. Ingen rigtige bilmærker eller logoer.
- Kun indhold med licensen CC0 eller CC BY. Hvert stykke indhold står i `public/assets/CREDITS.md`, og krediteringen vises i pausemenuen.
- Enheder: **1 enhed = 1 meter**, sekunder, kg, radianer internt. km/t og grader bruges kun i UI og pointregler.
- Ydelse: **60 billeder/sek på "Høj" i Retina-opløsning** på Apple M5. Fysikken må højst bruge **ca. 1 ms pr. billede**.
- Grafikvalg fra testen: HDRI kun som himmel (ingen fotojord), dis i horisontfarven, GTAO, bloom i halv opløsning, **intet glas med `transmission`**, kvalitetsniveauer Høj/Normal/Hurtig + Auto med FPS-måler.
- Al tekst, brugeren ser, er på **engelsk** (ændret 2026-12-13, se spec "Ændring 2026-12-13"). Kode-kommentarer må være på dansk.
- Fysikmoduler (`src/physics/`, `src/game/scoring.js`, `src/game/save.js`) må ikke importere three.js. Det holder dem testbare og hurtige.

## Review-fokus

Fem situationer, som spec'en ikke nævner, men som en spiller vil ramme. Hver har en test i den opgave, der ejer koden:

1. **Fanen skjules og kommer tilbage** (et billede på flere sekunder): bilen må ikke eksplodere, og fysikken skal fortsætte normalt. Test: Opgave 4 (`advance` med dt = 5 s).
2. **Taster holdes nede, når vinduet mister fokus** (Cmd+Tab): bilen må ikke blive ved med at køre. Alle input skal slippes ved `blur`/`visibilitychange`. Test: Opgave 6.
3. **Ødelagte eller gamle gemte data** i localStorage: spillet skal starte med standardværdier og ikke gå ned. Test: Opgave 9.
4. **Ekstreme input** (fuld gas + håndbremse + fuld styring i 60 s, eller 250 km/t ind i et autoværn): tilstanden skal forblive endelige tal (ingen NaN), og bilen må ikke ende uden for autoværnet. Test: Opgave 4 (fuzz) og Opgave 8.
5. **Browserens autoplay-regel**: lyden må først startes efter første tastetryk eller klik, uden fejl i konsollen. Test: Opgave 12.

---

## Filstruktur

```
drift-game/
  package.json  index.html  vite.config.js
  public/assets/{hdri,textures,cars/car-concept}/  public/assets/CREDITS.md
  public/libs/{basis,draco}/                 (kopieret fra three via scripts/copy-libs.mjs)
  scripts/copy-libs.mjs
  src/main.js                                (opstart + spil-løkke)
  src/render/renderer.js                     (renderer, composer, GTAO, bloom, kvalitet)
  src/render/quality.js                      (ren logik: kvalitetsniveauer + Auto)
  src/render/hdr-analysis.js                 (ren logik: sol-retning + horisontfarve)
  src/render/environment.js                  (tidspunkter, sol, dis, lamper)
  src/tracks/drift-pad.js                    (banedata i meter)
  src/tracks/build-track.js                  (3D-objekter ud fra banedata)
  src/cars/car-concept.js                    (bilens data: fysik + model-info)
  src/cars/load-car-model.js                 (indlæs glTF, ret materialer, find hjul, lak)
  src/cars/car-view.js                       (synkroniser 3D-model med fysik-tilstand)
  src/physics/fixed-step.js  tire.js  drivetrain.js  vehicle.js  assist.js  collision.js
  src/input/input.js                         (tastatur + controller → kontrol-objekt)
  src/game/camera-rig.js  scoring.js  save.js
  src/fx/skidmarks.js  smoke.js
  src/audio/audio.js
  src/ui/hud.js  pause-menu.js  ui.css
  tests/… (spejler src/)
```

---

### Task 1: Projekt, renderer og kvalitet

**Files:**
- Create: `drift-game/package.json`, `index.html`, `vite.config.js`, `scripts/copy-libs.mjs`, `src/main.js`, `src/render/renderer.js`, `src/render/quality.js`, `src/ui/ui.css`
- Test: `tests/render/quality.test.js`

**Interfaces:**
- Produces: `createRenderer(canvasParent) → { renderer, composer, gtao, bloom, scene, camera, applyQuality(levelKey), render() }`; `QUALITY_LEVELS` og `createAutoQuality({ thresholdFps: 50, windowMs: 2000, slowWindowsToDrop: 2 }) → { tick(nowMs) → { fps, level, changed } | null, reset(nowMs), setManual(levelKey|null) }`.

- [ ] **Trin 1: Opret projektet.** `package.json` med `"type": "module"`, scripts `dev`, `build`, `test` (`vitest run`) og `postinstall: node scripts/copy-libs.mjs`. Afhængigheder: `three@0.187.0`, dev: `vite@8.4.2`, `vitest@5.1.2`. `copy-libs.mjs` kopierer `node_modules/three/examples/jsm/libs/basis/*` → `public/libs/basis/` og `…/libs/draco/gltf/*` → `public/libs/draco/`. Kør `npm install`. Forventet: mapperne `public/libs/basis` og `public/libs/draco` findes.

- [ ] **Trin 2: Skriv fejlende tests** i `tests/render/quality.test.js`:
  - `QUALITY_LEVELS` har `high {dpr:2, samples:4, bloomScale:0.5, ao:true, aoScale:0.5}`, `normal {dpr:1.5, samples:4, bloomScale:0.5, ao:true, aoScale:0.5}`, `fast {dpr:1, samples:2, bloomScale:0.25, ao:false}`.
  - `auto drops one level after two consecutive slow windows`: 2 vinduer à 2000 ms med 40 fps → `level` går fra `high` til `normal` (kun ét trin).
  - `one slow window does not drop`: ét vindue med 40 fps og ét med 60 → forbliver `high`.
  - `reset ignores loading hitch`: `reset()` midt i et langsomt vindue → det tæller ikke.
  - `manual level disables auto`: `setManual('fast')` + langsomme vinduer → forbliver `fast`.
  - `never drops below fast`.

- [ ] **Trin 3: Kør** `npx vitest run tests/render/quality.test.js`. Forventet: FAIL (modul findes ikke).

- [ ] **Trin 4: Implementer `quality.js`** (ren logik, kaldes én gang pr. billede med `performance.now()`) **og `renderer.js`**. Renderer-delen overføres fra `spike-showroom/scene.js`: ACES tone mapping, `PCFShadowMap`, EffectComposer med HalfFloat render target og MSAA, `GTAOPass` (radius 1.6, distanceExponent 2, thickness 2, scale 1.6, samples 12; denoise samples 8) og `UnrealBloomPass` (radius 0.5, threshold 1.5) med skalerede `setSize`, plus `OutputPass`. `applyQuality` sætter pixel ratio `min(devicePixelRatio, level.dpr)`, MSAA-samples (dispose render targets), bloom/AO-skala og `gtao.enabled`. `?dpr=2` i URL'en overskriver devicePixelRatio (til test). `main.js` viser en tom scene og FPS-måleren i et HUD-hjørne.

- [ ] **Trin 5: Kør testene.** Forventet: PASS. Kør `npm run dev` og åbn siden. Forventet: et sort lærred med "60 fps · Høj (auto)" i hjørnet og ingen fejl i konsollen.

- [ ] **Trin 6: Commit** `feat: vite-projekt, renderer og kvalitetsniveauer`.

---

### Task 2: Lysmiljø og drift-plads

**Files:**
- Create: `src/render/hdr-analysis.js`, `src/render/environment.js`, `src/tracks/drift-pad.js`, `src/tracks/build-track.js`, `public/assets/CREDITS.md`
- Copy: HDRI'er og teksturer fra `spike-showroom/assets/` → `public/assets/hdri/` og `public/assets/textures/` (ikke `ferrari*`)
- Test: `tests/render/hdr-analysis.test.js`, `tests/tracks/drift-pad.test.js`

**Interfaces:**
- Produces: `uvToDir(u, v) → {x,y,z}`, `analyseHDR({data, width, height}) → { sunDir:{x,y,z}, horizon:{r,g,b} }`; `createEnvironment(ctx) → { set(timeKey: 'day'|'sunset'|'night'|'studio') → Promise, setWet(bool), followTarget(x, z) }` (flytter sol og skyggekamera med bilen); `DRIFT_PAD` (se nedenfor); `buildTrack(DRIFT_PAD, ctx) → THREE.Group`.
- `DRIFT_PAD` (meter): `{ spawn:{x:0,z:-22,yaw:0}, barriers:[{a:{x,z}, b:{x,z}, radius:0.35}], poles:[{x,z,radius:0.2}], lamps:[{x,z}], markings:{circle:{x:0,z:0,r:15}, boundary:{hx:52,hz:34}}, groundRadius:2000 }`. Autoværnenes rektangel er **±56 × ±38 m** (grafiktestens ±46 × ±32 skaleret til meter og forstørret, så der er plads til at drifte). Seks lamper ved `(±60, ±22)` og `(0, ±42)`, højde 11 m.

- [ ] **Trin 1: Skriv fejlende tests:**
  - `uvToDir(0.75, 0.5)` ≈ `(0, 0, 1)`, `uvToDir(0.5, 1)` ≈ `(0, 1, 0)` (tolerance 1e-6). Det er three.js' equirect-konvention.
  - `analyseHDR` på et syntetisk 64×32 RGBA-float-billede med én lys pixel i række 4, kolonne 48: `sunDir.y > 0`, og retningen svarer til `uvToDir((48.5)/64, 1-(4.5)/32)`. `horizon` er gennemsnittet af rækkerne 46-50 % af højden, med hver kanal klippet til 3.
  - `DRIFT_PAD`: alle autoværn ligger inden for ±57 m, `spawn` ligger mindst 3 m fra alle autoværn og pæle, og drift-cirklens radius er 15.

- [ ] **Trin 2: Kør** `npx vitest run tests/render tests/tracks`. Forventet: FAIL.

- [ ] **Trin 3: Implementer.** Overfør fra `scene.js`: tidspunkter (dag `kloofendal…4k` eksponering 0.75; solnedgang `belfast…4k` eksponering 0.55 og fogTint 0.45; nat `qwantani_night…2k` sky 0.05 og lamper 2600; studie `RoomEnvironment`), `sky` skalerer `backgroundIntensity`, `environmentIntensity` og dis, solretning fra `analyseHDR` med minimumhøjde pr. tidspunkt, våd asfalt (roughness 0.15, farve 0x6f6f6f). Nyt: skyggekamera **±25 m, mapSize 2048**, centreret på bilen via `followTarget`. `buildTrack` laver asfalt (teksturgentagelse, så ét fliseelement er ca. 2,5 m), lærred med linjer, cirkel og slitage (uden de forudtegnede dækspor; de rigtige kommer i Opgave 11), autoværn som `InstancedMesh` ud fra `barriers` og lygtepæle med SpotLights, der kun er `visible`, når tidspunktet har lamper.

- [ ] **Trin 4: Kør testene.** Forventet: PASS. Åbn i browseren. Forventet: drift-pladsen ser ud som i grafiktesten, og tidspunkterne kan skiftes (midlertidigt med tasterne 1-4).

- [ ] **Trin 5: Commit** `feat: lysmiljøer og drift-plads i meter`.

---

### Task 3: Bilen (data og model)

**Files:**
- Create: `src/cars/car-concept.js`, `src/cars/load-car-model.js`
- Download: Khronos `Models/CarConcept/glTF-KTX-BasisU-Draco/*` → `public/assets/cars/car-concept/` (gltf, bin og ktx2-filer, ca. 3,5 MB). Tilføj kreditering (CC BY 4.0, Eric Chadwick / Darmstadt Graphics Group) i `CREDITS.md`.
- Test: `tests/cars/car-concept.test.js`, `tests/cars/load-car-model.test.js`

**Interfaces:**
- Produces: `CAR_CONCEPT` = `{ id, name:'Konceptbil', model:{ url, scale, yawOffset, wheelNodes:{fl:'WheelFrontL', fr:'WheelFrontR', rl:'WheelRearL', rr:'WheelRearR'}, nonRotatingSuffix:'BrakePad', hideNodes:['License Plate'], hideTextures:['Khronos_C'] }, physics:{…} }`. `physics` indeholder: `mass` (1250), `cgHeight` (0.48), `wheelbase` (2.6), `frontAxleToCg` (1.25), `trackFront`/`trackRear` (1.6/1.6), `wheelRadius` (0.33), `wheelInertia` (1.2), `inertiaYaw` (1900), `inertiaPitch` (1600), `inertiaRoll` (500), `suspension:{ restLength:0.32, maxTravel:0.18, springFront:45000, springRear:42000, damperFront:4200, damperRear:4000, antiRollFront:18000, antiRollRear:12000 }`, `tire:{ mu:1.05, muRearFactor:0.97, B:9, C:1.45, E:0.97, peakSlipAngleDeg:7, peakSlipRatio:0.1 }`, `steering:{ maxAngleDeg:52, keyboardRate:3.0, centerRate:5.0 }`, `engine:{ idleRpm:900, redlineRpm:7800, inertia:0.2, torqueCurve:[[1000,210],[3000,300],[5000,360],[6500,350],[7800,300]], frictionTorque:25 }`, `gearbox:{ ratios:[3.4,2.36,1.78,1.36,1.06,0.86], reverse:3.2, finalDrive:3.9, efficiency:0.9, shiftTime:0.18, autoUpRpmFrac:0.92, autoDownRpmFrac:0.45 }`, `clutch:{ maxTorque:520, stiffness:40 }`, `diff:{ type:'locked' }`, `brakes:{ maxTorque:3000, frontBias:0.65, handbrakeTorque:2600 }`, `aero:{ cdA:0.7, rollingResistance:0.015 }`, `collision:{ length:4.4, width:1.9, circles:4 }`. Tallene er startværdier, og de justeres ved prøvekørsel (spec §8).
- `loadCarModel(def, ctx) → Promise<{ root, body, wheels:{fl,fr,rl,rr}:{ spin:Object3D, steerOnly:Object3D[] }, paintVariants:string[], setPaint(name) }>`.

- [ ] **Trin 1: Skriv fejlende tests:**
  - `car-concept`: statisk belastning foran = `mass·g·(wheelbase−frontAxleToCg)/wheelbase` ligger mellem 45 og 55 % af vægten, alle tal er endelige og positive, og `torqueCurve` er sorteret efter omdrejninger.
  - `load-car-model` (på en falsk scenegraf bygget med `THREE.Group`, ingen netværk): `findWheels(root, def.model)` finder de fire grupper. Børn, hvis navn slutter på `BrakePad`, havner i `steerOnly`, og resten af hjulet roterer. `fixMaterials(root)` erstatter alle materialer med `transmission > 0` med vores glas (`transparent`, `opacity 0.32`, farve `0x0e1216`, `transmission 0`). `hideNodes` sætter `visible=false`.

- [ ] **Trin 2: Kør** `npx vitest run tests/cars`. Forventet: FAIL.

- [ ] **Trin 3: Implementer.** `GLTFLoader` med `KTX2Loader` (`/libs/basis/`, `detectSupport(renderer)`) og `DRACOLoader` (`/libs/draco/`). Skaler modellen, så længden ≈ `collision.length`. **Hjulgrupperne flyttes ud fra karosseriet til `root`**, så karosseriet kan rulle uafhængigt af hjulene. For `KHR_materials_variants`: læs mapningen fra `gltf.parser.json` som i three.js-eksemplet `webgl_loader_gltf_variants`, og `setPaint(name)` skifter materialerne. Skjul Khronos-logoet ved at finde materialer, hvis tekstur hedder `Khronos_C`, og skjule deres mesh. `castShadow`/`receiveShadow` slås til på alle meshes.

- [ ] **Trin 4: Kør testene.** Forventet: PASS. Vis bilen stillestående ved `spawn` i browseren. Forventet: ingen logo eller nummerplade, mørkt tonet glas, korrekt størrelse (ca. 4,4 m lang), og stadig 60 fps på Høj med `?dpr=2`.

- [ ] **Trin 5: Commit** `feat: konceptbil med data-fil, hjul og lakvarianter`.

---

### Task 4: Fysik-kernen (dæk, drivlinje, bil, fast tidsskridt)

**Files:**
- Create: `src/physics/fixed-step.js`, `tire.js`, `drivetrain.js`, `vehicle.js`
- Test: `tests/physics/fixed-step.test.js`, `tire.test.js`, `drivetrain.test.js`, `vehicle.test.js`

**Interfaces:**
- Produces:
  - `createFixedStepper({ hz:120, maxSteps:8 }) → { advance(frameDt, stepFn) → alpha }`
  - `magicFormula(x, B, C, E) → number` (normeret, top ≈ 1)
  - `tireForces({ slipAngle, slipRatio, load, tire, isRear }) → { fx, fy }` (newton, i hjulets koordinater: x frem, y venstre)
  - `engineTorque(rpm, throttle, engine) → Nm`, `createDrivetrain(def) → { rpm, gear, update(dt, { throttle, clutchPedal, wheelOmegaDriven, shiftUp, shiftDown, auto }) → { driveTorque } }` (`gear` 0 = frigear, −1 = bak)
  - `createVehicle(physicsDef, spawn) → { state, step(dt, controls, ground) }` med `controls = { throttle, brake, steerAngle, handbrake, clutch, shiftUp, shiftDown, autoGear, yawAssistTorque }`. `state = { x, z, yaw, vx, vz, yawRate, heave, pitch, roll, wheels:[{ omega, load, slipAngle, slipRatio, compression, steer }]×4 (fl,fr,rl,rr), rpm, gear, speed, driftAngle }`.
  - `ground(x, z) → height` (flad bane: `() => 0`).

**Konventioner (låst her, fordi testene afhænger af dem):** Y op. Bilens fremad-retning er `(sin yaw, 0, cos yaw)`. Positiv yaw drejer mod venstre set oppefra. `steerAngle > 0` drejer til venstre. `driftAngle` = vinklen mellem fremad-retningen og hastigheden i grader, med fortegn.

**Algoritme for `vehicle.step` (4 delskridt pr. kald, dvs. 480 Hz integration):**
1. Lokal hastighed i hvert hjuls kontaktpunkt: `v_i = v_cg + ω_yaw × r_i`, roteret ind i hjulets ramme (forhjul ekstra roteret med `steerAngle`).
2. Affjedring: monteringshøjde pr. hjul ud fra `heave`, `pitch` og `roll` (små vinkler) og `ground()`. `compression = clamp(restLength − (mount − ground), 0, maxTravel)`. `load = max(0, k·compression + c·compressionRate ± antiRoll·(s_venstre − s_højre))`. Karosseriets heave/pitch/roll integreres med fjederkræfterne plus inertimomenter fra den vandrette acceleration (`m·a_long·cgHeight`, `m·a_lat·cgHeight`). **Vægtoverførslen opstår her** og skal ikke beregnes separat.
3. Glid: `slipAngle = atan2(v_lat, max(|v_long|, 0.5))`, `slipRatio = (ω·R − v_long) / max(|v_long|, 1)`. Under 1 m/s blendes begge lineært mod 0, så bilen står stille uden at ryste.
4. Kombineret dækkraft (normeret kombineret glid, det er det, der gør power-over drift mulig):
   ```
   sx = slipRatio / peakSlipRatio ; sy = slipAngle / peakSlipAngle ; s = hypot(sx, sy)
   F  = mu_wheel · load · magicFormula(s, B, C, E)        (mu_wheel = mu · (isRear ? muRearFactor : 1))
   fx = F · sx / s ; fy = −F · sy / s                      (s = 0 → 0 kraft)
   ```
5. Hjulspin: `I_w·ω̇ = T_drive − T_brake·sign(ω) − fx·R`. Ved låst diff deler baghjulene én ω (fælles inerti, summeret fx). Håndbremsen giver `handbrakeTorque` på baghjulene. Bremser fordeles med `frontBias`.
6. Drivlinje: motorens ω og koblingens moment `clamp(stiffness·(ω_motor − ω_hjul·ratio), ±maxTorque·engagement)`. `clutch=1` (pedal i bund) giver engagement 0. Det muliggør clutch-kick. Automatisk kobling under 2,5 m/s i 1. gear, så motoren ikke går i stå. Rev-limiter ved redline. Autogear bruger `autoUpRpmFrac`/`autoDownRpmFrac`. Bremse holdt ved < 1 m/s skifter til bak.
7. Luftmodstand `−½·1.2·cdA·v|v|` og rullemodstand. Summer kræfter og drejningsmoment om Y. Integrer semi-implicit: hastigheder først, derefter positioner. Til sidst `yawRate += yawAssistTorque/inertiaYaw·dt`.

- [ ] **Trin 1: Skriv fejlende tests:**
  - `fixed-step`: `advance(1/60)` ved 120 Hz kalder `stepFn` 2 gange, og alpha ∈ [0,1). **`advance(5)` kalder højst 8 gange og nulstiller overskuddet** (review-fokus 1).
  - `tire`: `magicFormula` top ∈ [0.95, 1.05] for x i [0.8, 1.3], og den falder blødt bagefter (værdien ved x=3 er > 0.6). `tireForces` med kun sideglid giver |fy| ≈ mu·load·MF(1) ved peak. **Ved samme sideglid falder |fy| med mindst 30 %, når slipRatio = 3·peakSlipRatio** (spinnende hjul mister sidegreb). load = 0 giver 0 kraft.
  - `drivetrain`: `engineTorque` interpolerer lineært i kurven og giver 0 ved throttle 0 (kun friktion). Rpm går aldrig over redline + 50. Autogear skifter op fra 1→2, når rpm > 0.92·redline. Clutch-kick: med pedal i bund og fuld gas stiger rpm til nær redline. Når pedalen slippes, får hjulene et moment > 2× det, de får ved konstant gas samme omdrejninger.
  - `vehicle`:
    - `at rest stays at rest`: 5 s uden input giver |v| < 0.01 og yaw uændret.
    - `settles to static loads`: efter 2 s er hvert hjuls load inden for 2 % af den statiske belastning.
    - `accelerates plausibly`: fuld gas med autogear giver 0→100 km/t på 4-9 s.
    - `load transfers rearward under acceleration`: summen af baghjulenes load > statisk værdi.
    - `steer left turns left`: 60 km/t og `steerAngle +0.1` giver yaw, der stiger, og en kurve mod +x.
    - `roll outward in a left turn`: højre hjul (fr, rr) får mere load end venstre.
    - `handbrake at speed induces yaw`: 70 km/t, let styring og håndbremse 0,5 s giver |driftAngle| > 15°.
    - `feint (weight shift) starts a drift`: 70 km/t, styring venstre 0,4 s og derefter fuld styring højre med gas slippet og så fuld gas, giver |driftAngle| > 15° inden for 1,5 s.
    - `power-over drift is possible`: 50 km/t, styring venstre, fuld gas i 2. gear giver |driftAngle| > 20° inden for 2 s.
    - **`fuzz stays finite`**: 60 s med tilfældige input (seed 1), inklusive fuld gas + håndbremse + fuld styring. Alle tal i `state` er endelige, og |v| < 120 m/s (review-fokus 4).
    - `performance`: 1200 kald af `step(1/120)` tager < 120 ms i Node (svarer til < 1 ms pr. billede).

- [ ] **Trin 2: Kør** `npx vitest run tests/physics`. Forventet: FAIL.

- [ ] **Trin 3: Implementer** `fixed-step.js`, `tire.js`, `drivetrain.js` og `vehicle.js` efter algoritmen ovenfor. Der må ikke allokeres objekter i `step` (genbrug arrays), så skraldespanden ikke giver hak.

- [ ] **Trin 4: Kør testene.** Forventet: PASS. Hvis en følelses-test (accelerates, handbrake, power-over) fejler, justeres tallene i `CAR_CONCEPT.physics`, ikke testen.

- [ ] **Trin 5: Commit** `feat: bilfysik med affjedring, dækmodel og drivlinje`.

---

### Task 5: Drift-hjælp

**Files:**
- Create: `src/physics/assist.js`
- Test: `tests/physics/assist.test.js`

**Interfaces:**
- Consumes: `state` fra Opgave 4.
- Produces: `ASSIST_LEVELS` og `computeAssist(state, rawSteer, throttle, handbrake, level, maxSteerRad, initiationTimer) → { steerAngle, yawAssistTorque, rearGripFactor, initiationTimer }`.

| niveau | counterSteer | yawDamping (N·m·s/rad) | spinGuardDeg | initiation (grebstab bag) |
|---|---|---|---|---|
| `high` | 0.9 | 1400 | 55 | 0.25 i 0,4 s |
| `medium` | 0.6 | 800 | 70 | 0.15 i 0,4 s |
| `low` | 0.3 | 300 | 85 | 0 |
| `off` | 0 | 0 | — | 0 |

Regler: `steerAngle = clamp(rawSteer·maxSteer + counterSteer·β, ±maxSteer)`, hvor β = bilens glidevinkel (kun over 3 m/s). Dæmpning: `−yawDamping·yawRate`, men kun når |β| > 8° og drejningen gør |β| større. Spin-vagt: over `spinGuardDeg` skaleres dæmpningen ×3. Initiation: håndbremse-tryk, eller gas med |rawSteer| > 0.5 over 30 km/t, starter timeren. Mens den kører, er `rearGripFactor = 1 − initiation`. `vehicle.step` ganger baghjulenes `mu` med `rearGripFactor` (tilføj feltet `rearGripFactor` til `controls`).

- [ ] **Trin 1: Skriv fejlende tests:**
  - `off`: steer = raw·max, torque = 0, rearGripFactor = 1.
  - `high` med β = +20° og raw = 0: steerAngle har samme fortegn som β og ≈ 0.9·β.
  - Dæmpningen virker kun, når drejningen øger |β|.
  - Spin-vagt: ved β = 60° på `high` er |torque| ≥ 3× værdien ved β = 30° (samme yawRate).
  - Integration med `createVehicle`: på `high` holder en håndbremse-drift ved 50 km/t i 3 s med fuld gas og raw = 0 en |driftAngle| mellem 15° og 60° uden at spinne (> 120°). På `off` spinner samme input (> 90°) eller retter sig ud, men holder ikke stabilt.

- [ ] **Trin 2: Kør** `npx vitest run tests/physics/assist.test.js`. Forventet: FAIL.
- [ ] **Trin 3: Implementer** `assist.js`, og tilføj `rearGripFactor` i `vehicle.js`.
- [ ] **Trin 4: Kør** `npx vitest run tests/physics`. Forventet: PASS (også Opgave 4's tests).
- [ ] **Trin 5: Commit** `feat: drift-hjælp i fire niveauer`.

---

### Task 6: Input, kamera og første prøvetur

**Files:**
- Create: `src/input/input.js`, `src/game/camera-rig.js`, `src/cars/car-view.js`
- Modify: `src/main.js` (spil-løkke: input → assist → fixed-step fysik → car-view interpolation → kamera → render)
- Test: `tests/input/input.test.js`, `tests/game/camera-rig.test.js`

**Interfaces:**
- Produces: `createInput(target = window, { gamepads = navigator.getGamepads?.bind(navigator) }) → { poll(dt) → controls, releaseAll(), onFirstInteraction(cb) }`. `controls = { throttle, brake, steer (−1..1, + = venstre), handbrake, clutch, shiftUp, shiftDown (kant-udløst), cameraToggle, reset, pause }`. `smoothSteer(current, target, dt, rate, centerRate) → number`.
- `createCameraRig(camera) → { mode:'chase'|'hood', update(dt, carPose, velocity, speed) }`, `chaseTarget(carPose, velocity, driftAngle) → { position, lookAt }`.
- `createCarView(model) → { sync(prevState, currState, alpha) }` (interpolerer position og yaw, sætter karosseriets heave/pitch/roll og hjulenes rotation, styring og affjedringshøjde).

- [ ] **Trin 1: Skriv fejlende tests:**
  - Tastatur: W og ↑ giver throttle 1. A og D samtidig giver steer → 0. Mellemrum giver håndbremse. Q/E giver shiftDown/shiftUp kun i det billede, hvor tasten trykkes ned.
  - `smoothSteer` når målet uden at skyde over, bruger `centerRate` på vej mod 0, og 1 s ved rate 3.0 fra 0 mod 1 giver 1.
  - **`releaseAll on blur`**: tryk W, send `blur` (og `visibilitychange` til hidden), og `poll` giver throttle 0 (review-fokus 2).
  - Controller (falsk `getGamepads`): stik-dødzone 0.12, RT → throttle, LT → brake, knap 0 → håndbremse, og en frakoblet controller giver ingen input.
  - `chaseTarget`: når bilen holder stille med yaw 0, er kameraet bag bilen (z < bilens z) og 2,2 m over. Ved driftAngle 30° drejes kameraets position mod hastighedsretningen (mellem heading og velocity).

- [ ] **Trin 2: Kør** `npx vitest run tests/input tests/game/camera-rig.test.js`. Forventet: FAIL.
- [ ] **Trin 3: Implementer.** Kameraet følger med fjeder-udglatning, afstand 6,5 m og højde 2,2 m, og FOV går fra 60° til 72° mellem 0 og 160 km/t. Motorhjelm-kamera på C. R sætter bilen tilbage ved `spawn`. I `main.js`: `environment.followTarget(car.x, car.z)` hvert billede, og assist-niveau `high` midlertidigt.
- [ ] **Trin 4: Kør testene.** Forventet: PASS. **Manuel prøve i browseren:** du kan køre, karosseriet ruller i sving og dykker ved bremsning, hjulene drejer og styrer, kaliberen roterer ikke, og en håndbremse-drift kan holdes på `high`. Stadig 60 fps på Høj med `?dpr=2`.
- [ ] **Trin 5: Commit** `feat: styring, kamera og kørsel`.

---

### Task 7: Sammenstød

**Files:**
- Create: `src/physics/collision.js`
- Modify: `src/physics/vehicle.js` (kald kollision efter integration), `src/main.js`
- Test: `tests/physics/collision.test.js`

**Interfaces:**
- Modifies: `vehicle.step(dt, controls, ground, track) → { impactSpeed }` (største stød-fart i de 4 delskridt; `track` udeladt giver ingen kollision, så Opgave 4's tests er uændrede).
- Produces: `carCircles(state, collisionDef) → [{x,z,r}]` (4 cirkler langs midterlinjen, r = width/2). `resolveCollisions(state, collisionDef, track, physicsDef) → { impactSpeed }` (skubber ud langs normalen, impuls med restitution 0.2 og friktion 0.3 i kontaktpunktet, så sammenstødet også påvirker drejningen).

- [ ] **Trin 1: Skriv fejlende tests:**
  - En cirkel mod en kapsel (autoværn) giver korrekt normal og penetration.
  - **Bilen kører 250 km/t vinkelret ind i autoværnet**: efter 2 s er bilens midte stadig inden for autoværnet, `impactSpeed` > 60 m/s rapporteres én gang, og alle tal er endelige (review-fokus 4).
  - Bilen glider langs et autoværn i 10°: den mister fart, men sidder ikke fast (fart > 30 % efter 1 s).
  - Bilen mod en lygtepæl: skubbes væk og passerer ikke igennem.
- [ ] **Trin 2: Kør** `npx vitest run tests/physics/collision.test.js`. Forventet: FAIL.
- [ ] **Trin 3: Implementer.** Kollisionen køres i hvert af de 4 delskridt, så den ikke tunnelerer.
- [ ] **Trin 4: Kør** `npx vitest run tests/physics`. Forventet: PASS.
- [ ] **Trin 5: Commit** `feat: sammenstød med autoværn og pæle`.

---

### Task 8: Point, combo og penge

**Files:**
- Create: `src/game/scoring.js`
- Test: `tests/game/scoring.test.js`

**Interfaces:**
- Produces: `createScorer({ multiplierForComboTime, pointsPerMoney:10 }) → { update(dt, { speedKmh, driftAngleDeg, impactSpeed }) → events[], state:{ comboPoints, comboTime, idleTime, multiplier, totalPoints, money, lastBank } }` (`idleTime` = sekunder siden sidste drift, bruges til combo-bjælken). Events: `{type:'start'|'bank'|'lost', points}`.

Regler (fra spec §6.3): Bilen drifter, når `speedKmh > 20` og `10° ≤ |driftAngleDeg| ≤ 110°`. Point pr. sekund = `400 · (|angle|/45) · (speedKmh/60) · multiplier`. Bank efter **1,5 s** uden drift. Tab ved `impactSpeed > 4` m/s. `money += floor(bankede point / pointsPerMoney)`, og resten gemmes til næste bank, så der ikke forsvinder point.

> **👤 Brugerbidrag:** `multiplierForComboTime(seconds) → number` bestemmer, hvor hurtigt multiplieren stiger, og hvor højt den kan nå. Det er en ren spilfølelses-beslutning (5-10 linjer). Brugeren skriver den, hvis brugeren vil. Ellers bruges standarden `1 + floor(seconds / 2) · 0.5`, med loft 5.

- [ ] **Trin 1: Skriv fejlende tests:**
  - Ingen point under 20 km/t eller under 10°.
  - 45° ved 60 km/t i 1 s med multiplier 1 giver 400 point (±1 %).
  - Bank efter 1,5 s uden drift giver præcis ét `bank`-event, og totalPoints stiger.
  - Hårdt sammenstød giver `lost`, comboPoints 0 og ingen penge.
  - 1234 bankede point giver 123 penge, og resten 4 tælles med ved næste bank.
  - Multiplieren stiger med comboTime efter `multiplierForComboTime` (testen bruger en injiceret funktion).
- [ ] **Trin 2: Kør** `npx vitest run tests/game/scoring.test.js`. Forventet: FAIL.
- [ ] **Trin 3: Implementer** `scoring.js`, og spørg brugeren, om brugeren vil skrive `multiplierForComboTime`.
- [ ] **Trin 4: Kør testene.** Forventet: PASS.
- [ ] **Trin 5: Commit** `feat: drift-point, combo og penge`.

---

### Task 9: Gemte data

**Files:**
- Create: `src/game/save.js`
- Test: `tests/game/save.test.js`

**Interfaces:**
- Produces: `loadSave(storage = localStorage) → { version:1, money, totalPoints, settings:{ assist:'high', gearbox:'auto', quality:'auto', time:'sunset', wet:false, sound:true, paint:null } }` og `saveGame(data, storage)`. Nøgle: `driftgame.save.v1`.

- [ ] **Trin 1: Skriv fejlende tests** (med falsk storage): manglende data giver standarder. **Ødelagt JSON, `money: -5`, `money: "abc"`, ukendt `assist: 'mega'` og `version: 99`** giver standarder for de ugyldige felter, uden at kaste en fejl (review-fokus 3). En rundtur save → load giver de samme data. `storage.setItem` kaster `QuotaExceededError`, og `saveGame` returnerer `false` uden at kaste.
- [ ] **Trin 2: Kør** `npx vitest run tests/game/save.test.js`. Forventet: FAIL.
- [ ] **Trin 3: Implementer.** Gem ved hver bank og ved ændring af indstillinger.
- [ ] **Trin 4: Kør testene.** Forventet: PASS.
- [ ] **Trin 5: Commit** `feat: gem penge og indstillinger`.

---

### Task 10: HUD og pausemenu

**Files:**
- Create: `src/ui/hud.js`, `src/ui/pause-menu.js`; Modify: `src/ui/ui.css`, `src/main.js`
- Test: `tests/ui/hud.test.js` (jsdom-miljø: `// @vitest-environment jsdom`, tilføj dev-afhængigheden `jsdom`)

**Interfaces:**
- Consumes: scorer-state (Opgave 8), vehicle-state (Opgave 4), save (Opgave 9), environment (Opgave 2), quality (Opgave 1).
- Produces: `createHud(root) → { update(view) }` med `view = { comboPoints, multiplier, comboFrac (= 1 − idleTime/1.5), totalPoints, money, speedKmh, gear, rpmFrac, fps, qualityName }`, og `createPauseMenu(root, settings, onChange) → { open(), close(), isOpen }`.

Layout som i spec §5.4: combo-tal, multiplier og combo-bjælke øverst i midten (skjult uden combo), total og penge nederst til venstre, km/t, gear (`R`, `N`, 1-6) og RPM-bjælke nederst til højre (rød over 90 %), FPS diskret i hjørnet. Tal formateres med `toLocaleString('da-DK')`. Ved bank vises "+1.234" kort, og ved tab vises "Combo tabt!". Pausemenu (Esc): drift-hjælp (Høj/Mellem/Lav/Fra), gear (Auto/Manuelt), kvalitet (Auto/Høj/Normal/Hurtig), tidspunkt (Dag/Solnedgang/Nat/Studie), asfalt (Tør/Våd), lak (bilens varianter), lyd (Til/Fra), en oversigt over tasterne og en kreditlinje. Fysikken står stille, mens menuen er åben.

- [ ] **Trin 1: Skriv fejlende tests:** `update` med comboPoints 12480 viser "12.480". `gear: -1` vises som "R", og 0 som "N". rpmFrac 0.95 sætter en "redline"-klasse. comboPoints 0 skjuler combo-blokken. Pausemenuen kalder `onChange({assist:'low'})`, når "Lav" vælges.
- [ ] **Trin 2: Kør** `npx vitest run tests/ui`. Forventet: FAIL.
- [ ] **Trin 3: Implementer.** HUD'en opdateres højst 30 gange pr. sekund, og kun når en værdi ændrer sig.
- [ ] **Trin 4: Kør testene.** Forventet: PASS. Tjek i browseren, at tallene følger kørslen, og at menuen ændrer indstillingerne med det samme og husker dem efter genindlæsning.
- [ ] **Trin 5: Commit** `feat: HUD og pausemenu`.

---

### Task 11: Røg og dækspor

**Files:**
- Create: `src/fx/skidmarks.js`, `src/fx/smoke.js`; Modify: `src/main.js`
- Test: `tests/fx/skidmarks.test.js`

**Interfaces:**
- Produces: `createSkidmarks(scene, { maxSegments: 4000 }) → { add(wheelIndex, x, z, intensity), update(dt) }` (ringbuffer pr. hjul, bånd 0,22 m bredt, alpha ∝ intensitet, falmer over 60 s). `skidIntensity(wheel) → 0..1` ud fra |slipRatio| og |slipAngle| over grænsen (0 når hjulet ikke glider). `createSmoke(scene, { maxParticles: 600 }) → { emit(x, y, z, vx, vz, amount), update(dt) }` (instanced billboards, der vokser og falmer over 2,5 s, farve fra scenens lys).

- [ ] **Trin 1: Skriv fejlende tests:** `skidIntensity` er 0 ved normal kørsel (slipAngle 2°, slipRatio 0.02) og > 0.5 ved slipAngle 25°. Ringbufferen genbruger de ældste segmenter, når den er fuld (antal synlige ≤ maxSegments). Et hul i sporet (intensitet 0 i et skridt) starter et nyt bånd i stedet for at forbinde over hullet.
- [ ] **Trin 2: Kør** `npx vitest run tests/fx`. Forventet: FAIL.
- [ ] **Trin 3: Implementer.** Dæksporene ligger 1 cm over asfalten med `polygonOffset`. Røgen udsendes fra baghjulene ∝ hjulspin og glid, og fra forhjulene kun ved kraftig glid.
- [ ] **Trin 4: Kør testene.** Forventet: PASS. **Tjek i browseren**: der kommer spor og røg i drift, ikke ved normal kørsel. Om natten tones røgen orange af lamperne. Mål ms pr. billede med `?dpr=2` på Høj under en lang drift (samme benchmark-metode som i grafiktesten). Forventet: < 16,7 ms.
- [ ] **Trin 5: Commit** `feat: røg og dækspor`.

---

### Task 12: Lyd

**Files:**
- Create: `src/audio/audio.js`; Modify: `src/main.js`
- Test: `tests/audio/audio.test.js`

**Interfaces:**
- Consumes: `skidIntensity` (Opgave 11). `tireSlip` = største `skidIntensity` af de fire hjul.
- Produces: `createAudio({ AudioContextCtor = window.AudioContext }) → { start(), update({ rpm, throttle, tireSlip, speed }), setMuted(bool), started }`.

Lydene laves i koden (spec §8: byggerens valg): motoren er 2 savtakkede oscillatorer + 1 firkant, hvor grundtonen = `rpm/60 · 2` (4-cylindret), med et lavpasfilter, hvis cutoff følger gassen, og lidt støj. Dækhvinet er båndpas-filtreret støj (ca. 1,1 kHz), hvis styrke følger `tireSlip`. Alle ændringer bruger `setTargetAtTime`, så lyden ikke klikker.

- [ ] **Trin 1: Skriv fejlende tests** (med en falsk AudioContext): **intet AudioContext oprettes, før `start()` kaldes**. `main.js` kalder `start()` via `input.onFirstInteraction` (review-fokus 5). `update` med rpm 6000 sætter oscillatorfrekvensen til 200 Hz. `setMuted(true)` sætter master-gain mod 0. `update` før `start()` er en no-op uden fejl.
- [ ] **Trin 2: Kør** `npx vitest run tests/audio`. Forventet: FAIL.
- [ ] **Trin 3: Implementer.**
- [ ] **Trin 4: Kør testene.** Forventet: PASS. I browseren: ingen konsolfejl ved indlæsning, lyd efter første tastetryk, motoren følger omdrejningerne, og dækhvin i drift.
- [ ] **Trin 5: Commit** `feat: motorlyd og dækhvin`.

---

### Task 13: Slut-tjek mod succeskriterierne

**Files:** ingen nye. Kun justeringer af tal i `car-concept.js` og `assist.js`, hvis prøvekørslen kræver det.

- [ ] **Trin 1:** Kør `npm test`. Forventet: alle tests PASS.
- [ ] **Trin 2:** Kør `npm run build` og derefter `npx vite preview`. Forventet: bygget lykkes, og spillet virker fra build-versionen.
- [ ] **Trin 3: Ydelse:** ms pr. billede med `?dpr=2` på Høj og Normal, ved dag og nat, under drift med røg. Forventet: Høj < 16,7 ms og Normal < 11 ms. Fysikken < 1 ms pr. billede (mål `step`-tiden i spillet).
- [ ] **Trin 4: Prøvekørsel med brugeren** mod spec §7: (1) drift rundt om cirklen på Høj inden for ét minut, (2) Lav kræver modstyring, (3) synlig rulning, vægtskift og clutch-kick virker, (4) point, multiplier og combo, og penge efter genindlæsning, (5) røg, spor og lyd, (6) 60 fps og grafik mindst som i testen. Justér fysik-tallene efter brugerens feedback.
- [ ] **Trin 5: Commit** `chore: del 1 færdig, justeret efter prøvekørsel`.
