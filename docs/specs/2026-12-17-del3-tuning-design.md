# Del 3: Tuning – design

Dato: 2026-12-17. Gren: `del3-tuning`. Godkendt retning: "A" (køb dele i trin) med rigtige navne på motortrinene ("3").

## Hvorfor

Tuning er spillets lange, dyre mål efter bilkøbene: man gør sine biler stærkere, og Rating kryber op mod
Potential. Brugeren vil have det **realistisk**: hver bil kan kun det, den rigtige bil kan (eget loft,
egne ombygninger), og motortrinene hedder det, man faktisk ville gøre ved netop den motor. Desuden ønsket
fra testkørslerne: **styrevinkel** (driftbiler har stort styreudslag) og **mere dækgreb**, så de stærke
biler kan få kraften ned (i dag er R34/Supra/Mustang grebsbegrænsede fra stilstand).

## Mål

- En **Tune**-skærm i garagen for den valgte, ejede, kørbare bil.
- Kategorier:
  - **Engine** – Stage 1–4. Hk går fra fabrikstal mod `tuneCap.powerHp`. Hvert trin har et bilspecifikt navn.
  - **Weight** – trin 1–3 mod `tuneCap.weightKg`. Fælles navne.
  - **Tires** – trin 1–3 mod `tuneCap.grip`. Fælles navne.
  - **Steering kit** – ét køb; derefter en skyder 50–68° (gratis at flytte).
  - **Drivetrain** – kun hvor `driveOptions` har mere end én mulighed: R34 → RWD, E30 og Chaser → AWD. Kan skiftes tilbage.
- Hvert købt trin hæver bilens **nuværende Rating**; garagens Rating/Potential-bjælke og bilfelternes tal
  viser den tunede Rating, og salgsprisen følger den (allerede `sellPrice(car, currentRating)`).
- Fysikken mærker tuningen: mere moment, mindre masse, mere greb, større styrevinkel, andet træk.

## Ikke-mål (nu)

- Opsætnings-skydere (differentiale, dæktryk, gearing, affjedring) – "B", senere.
- Turbo-/kompressorlyd – eget lille skridt efter tuningen (kræver ny Freesound-runde).
- Synlige dele på bilen (spoilere, fælge), dyno-skærm, håndskrevne tal pr. del.

## Anti-mål

- Tuning der gør en bil ukørbar eller ødelægger de eksisterende drift-tests.
- En pengemaskine: at tune og sælge må aldrig give overskud.
- Tal der går over bilens loft i `catalog.js`.

## Tilgange (overvejet)

1. **Faste trin ud fra loftet** – hvert trin flytter bilen en lige stor del af vejen fra fabrikstal til
   `tuneCap`. Alle 14 biler virker straks og er afbalancerede; realismen kommer fra hver bils eget loft.
2. **Håndskrevne dele pr. bil med egne tal** – mest ægte, men 14 × 5 kategorier data og balance.
3. **Mellemvej (valgt):** 1 + et rigtigt navn på hvert motortrin pr. bil. Kun tekst, så balancen er 1's.

## Design

### Tal pr. trin (ren logik, `src/game/tuning.js`)

`tunedStats(car, tune)` → `{ powerHp, weightKg, grip }`, lineært: `stock + (cap − stock) · level / maxLevel`
for hver af de tre (Engine max 4, Weight og Tires max 3). Hk rundes til hele, kg til hele, greb til 2 decimaler.
`currentRating(car, tune) = rating(tunedStats(car, tune))`. Fuld tuning giver præcis `potential(car)`.

### Priser

- **Engine/Weight/Tires-trin:** prisen = hvor meget bilens butikspris stiger:
  `shopValue(car, ratingEfter) − shopValue(car, ratingFør)`, rundet til $100, mindst **$500**.
  `shopValue` er `shopPrice` uden starter-undtagelsen (så AE86'en også har priser). Da salg kun giver 70 %,
  kan tuning aldrig give overskud. Senere trin bliver automatisk dyrere (prisformlens eksponent 2,72).
- **Steering kit:** 8 % af bilens fabriks-butiksværdi, mindst $1.000.
- **Drivetrain-ombygning:** 15 % af fabriks-butiksværdien, mindst $2.000, hver gang man skifter.
- Man køber trin i rækkefølge (kun næste trin kan købes). Man kan ikke sælge trin tilbage.
- Sælges bilen, forsvinder dens tuning; købes den igen, er den fabriksny.

### Gemning (`save.js`)

Pr. bil i den eksisterende `cars[id]`: `tune: { engine: 0–4, weight: 0–3, tires: 0–3, steerKit: bool,
steerDeg: 50–65, drive: en af bilens driveOptions }`. Ingen ny version: mangler `tune`, er bilen fabriksny.
Ugyldige værdier klemmes/forkastes ved indlæsning som de andre felter. Admin ændres ikke: det giver penge
og biler, så en admin betaler for tuning som alle andre (med sine admin-penge).

### Fysik (`tunedPhysics(physics, car, tune)` – ny kopi, rører ikke originalen)

- **Moment:** hele `engine.torqueCurve` × `powerHp_tunet / powerHp_fabrik`. `clutch.maxTorque` × samme faktor.
- **Masse:** `mass − (weightKg_fabrik − weightKg_tunet)`; `inertiaYaw/Pitch/Roll` × masseforholdet.
- **Greb:** `tire.mu × grip_tunet / grip_fabrik`.
- **Styring:** `steering.maxAngleDeg = steerDeg`, når kittet er købt; ellers bilens egen (50°).
- **Træk:** `rwd` → intet `awd`-felt; `awd` → R34'ens `awd`-opsætning `{ maxFront: 0.5, fullAtSlip: 0.1,
  openAtLateralG: 0.3 }` (flyttes til en fælles konstant). Ombygning ændrer ikke Rating.
- Kørselsstart (freestyle.enter i `main.js`) bygger bilen med `tunedPhysics`.

### Navne

- Engine: fire navne pr. bil i `catalog.js` (`engineStages: [...]`), engelsk som resten af UI'et, ægte
  for motoren – fx AE86 4A-GE: "Intake & exhaust", "Cams & ECU", "Individual throttle bodies",
  "High-compression build"; Supra 2JZ: "Intake & boost controller", "Bigger injectors & ECU",
  "Single turbo conversion", "Built engine, big single turbo".
- Weight: "Stripped interior", "Carbon bonnet & boot", "Lexan windows & race seat".
- Tires: "Sport tires", "Semi-slicks", "Competition tires".

### Skærm (`src/ui/tuning-panel.js`, åbnes fra garagen)

```
 TUNE  Nissan Silvia (S13)                         $ 12.400
 Engine   ■■□□  Stage 2: Bigger turbo   205 → 240 hp   [Buy $3.100]
 Weight   ■□□   Stripped interior       1230 → 1200 kg [Buy $1.800]
 Tires    □□□                           grip 1.00 → 1.05 [Buy $2.200]
 Steering kit bought   ───●──── 58°
 Drivetrain  RWD  (no conversion for this car)
 Rating 316 ████████░░░░░░ Potential 540
```

Samme stil som garagen (HUD-stil C). Viser næste trins navn, effekt og pris; knappen er grå med "Need $X",
hvis pengene mangler. Når alt er købt: "Maxed". Garagens hovedknap/menu får en **Tune**-knap for ejede, kørbare biler.

### Tests

- `tuning.js`: lineære trin, fuld tuning = Potential, priser ≥ minimum og stigende, tune-og-sælg giver altid tab, kun næste trin kan købes, penge trækkes.
- `save.js`: tune gemmes, ugyldige værdier håndteres, gamle gemninger uden tune virker.
- Fysik: fuldt tunet Supra og R34 når 0–100 hurtigere end fabriksny; fuldt tunede biler klarer de eksisterende
  drift-tests (S13/Supra "ease drift"); R34 som RWD og E30 som AWD kører; styrevinkel 65° bruges.
- Hele suiten (830) skal stadig være grøn, og `vite build` skal lykkes.

## Overladt til den, der bygger

- Præcis layout og farver på Tune-skærmen inden for garagens stil.
- De 56 motortrin-navne (realistiske for hver motor).
- Om freestyle skal genstartes, når man tuner midt i en kørsel (kan undgås ved kun at tune i garagen).
