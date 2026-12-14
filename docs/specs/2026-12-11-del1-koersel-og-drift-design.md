# Del 1: Kørsel og drift (design)

*Dato: 2026-12-11 · Status: færdig 2026-12-14 (justeret efter to prøvekørsler, se sidste afsnit)*

## 1. Hvad og hvorfor

Vi bygger et **eget, originalt drift-spil i browseren** med eget navn, egne biler og eget udseende. Ideen startede som en mod til Drift Hunters MAX, men det spil gemmer penge og biler på sin egen server og har en betalingsbutik, så vi bygger i stedet vores eget spil, hvor du bestemmer reglerne.

Det vigtigste for dig:
1. **Grafikken skal se godt ud.** Et tidligere forsøg strandede, fordi det så "low poly" ud.
2. **Driften skal være sjov og til at gå til**, med **CarX Drift Racing som inspiration** for, hvordan bilen føles: vægt, affjedring og dæk, der glider gradvist.
3. Senere: **realistisk tuning med mange levels**, mange biler, flere baner, en kampagne og en admin-tilstand med ubegrænsede penge.

Spillet bygges i fem dele, én ad gangen: **1. Kørsel og drift** → 2. Tuning → 3. Garage og biler → 4. Baner → 5. Kampagne. **Dette dokument handler kun om del 1.** Hele resten af spillet står og falder med, hvordan bilen føles, så den del skal være rigtig først.

## 2. Mål, ikke-mål og anti-mål

**Mål for del 1**
- Én bil kører og drifter på drift-pladsen fra grafiktesten.
- Bilen føles som en rigtig bil: vægten flytter sig, karosseriet ruller og vipper, og dækkene mister greb gradvist.
- Drift-hjælpen kan indstilles, fra let (driften kommer med det samme) til lav (mere som CarX).
- Du får drift-point med multiplier og combo, og point bliver til penge, der gemmes.
- Røg, dækspor, motorlyd og dækhvin.
- Mindst lige så flot som den godkendte grafiktest, og den skal køre glat.

**Ikke-mål (kommer i senere dele)**
- Tuning-butik og at bruge penge (del 2), garage og flere biler (del 3), flere baner (del 4), kampagne og admin-knap (del 5).
- Multiplayer, mobil-styring med touch, skademodel, modstandere styret af computeren.

**Anti-mål (dette ville være en fiasko, selv hvis det teknisk virker)**
- Bilen føles som en sæbe på is, svævende og uden vægt.
- Driften er så svær på høj hjælp, at man giver op. Du skal kunne lave en drift rundt om cirklen inden for det første minut.
- Grafikken falder tilbage til low poly-looket, eller spillet lagger (under 60 billeder/sek på "Høj" på din Mac i normal kørsel).
- Navne, biler, baner, grafik eller lyd kopieret fra CarX, Drift Hunters eller andre spil.

## 3. Begrænsninger

- **Platform:** desktop-browser (Chrome/Safari). Målmaskinen er din Mac med Apple M5 og Retina-skærm.
- **Ydelse:** 60 billeder/sek på "Høj" ved Retina-opløsning. Fysikken må højst bruge ca. 1 ms pr. billede.
- **Grafikvalg fra den godkendte test** tages med: 3D-jord og himmel fra HDRI (kun himmel, ingen fotojord), dis i horisontens farve, GTAO (ambient occlusion), glød i halv opløsning, **intet glas med "transmission"** (det fordoblede prisen), kvalitetsvalg med Auto og FPS-måler.
- **Bilmodeller skal være spilklare**, ca. 100.000-150.000 punkter. Testbilen på ca. 450.000 gjorde AO for dyr.
- **Licenser:** kun indhold, vi må bruge: CC0 eller CC BY med kreditering i spillet. Ingen rigtige bilmærker og logoer.

## 4. Tilgange (hvordan fysikken bygges)

| | Tilgang | Fordele | Ulemper |
|---|---|---|---|
| **A** | **Egen bilfysik** (valgt) | Vi bestemmer præcis, hvordan driften føles. Hver tuning-del bliver et forståeligt tal. Billig for computeren. | Sammenstød og vipning skal vi selv lave. |
| B | Færdig fysikmotor (Rapier) | Realistisk affjedring og sammenstød "gratis". | Rigtig dækfysik kæmper imod "let at drifte", og der er mange skjulte tal at justere. |
| C | Egen fysik + Rapier til sammenstød | Det bedste fra begge. | Mere kompliceret. Først relevant, hvis banerne får hop og ramper. |

**Valgt: A.** Du valgte den, fordi driften skal føles som i CarX, og CarX bruger også sin egen fysik til netop det. A giver fuld kontrol over både driften og den kommende tuning.

## 5. Det, vi har besluttet

### 5.1 Følelse
- CarX-inspireret og halv-realistisk: vægtoverførsel (frem ved bremsning, bagud ved gas, ud til siden i sving), affjedring pr. hjul med synlig rulning og vipning, og dæk der slipper gradvist, så en drift kan balanceres med gas og styring.
- **Drift-teknikker:** håndbremse, vægtskift (sving hurtigt den ene vej og så den anden) og clutch-kick i manuelt gear.
- **Drift-hjælp** med fire trin: **Høj / Mellem / Lav / Fra**. På Høj hjælper spillet med at modstyre og dæmper udskridninger, så driften kommer let. På Lav og Fra skal du selv modstyre og styre gassen.

### 5.2 Styring
- **Tastatur:** W/↑ gas, S/↓ bremse (og bak), A/D eller ←/→ styring, **mellemrum = håndbremse**, Shift = kobling (clutch), Q/E = gear ned/op (manuelt), C = kamera, R = sæt bilen tilbage på banen, Esc = pause.
- **Controller** (Gamepad API): venstre stik styrer, højre trigger giver gas, venstre trigger bremser, en knap til håndbremse. Gas og bremse er gradvise.
- **Gear:** automatgear er standard, og manuelt gear kan vælges i pausemenuen.

### 5.3 Point og penge
- Point tælles, mens bilen driver: **vinkel × fart × tid**, ganget med en **multiplier**, der stiger, jo længere combo'en varer.
- En combo **bankes**, når man har kørt ligeud et øjeblik. Den **tabes**, hvis man rammer et autoværn.
- **Bankede point bliver til penge** og gemmes, så de stadig er der næste gang. Pengene bruges først fra del 2.

### 5.4 Skærm under kørsel (HUD)
```
┌──────────────────────────────────────────────────┐
│                       DRIFT                      │
│                      12.480                      │
│                       x3.5                       │
│                  ▓▓▓▓▓▓▓░░░ (combo)              │
│                                                  │
│                    [ bilen ]                     │
│                                                  │
│  Total: 84.210 · Penge: 8.421         142 km/t   │
│                                       Gear 3     │
│                                  [██████░░] RPM  │
└──────────────────────────────────────────────────┘
```

### 5.5 Kamera, effekter og lyd
- **Kamera** bag bilen, der følger blødt og svinger med drift-vinklen. Synsvinklen åbner sig lidt ved høj fart. Der er også et motorhjelm-kamera (C).
- **Røg** fra baghjulene, når de spinner eller glider, og **dækspor**, der bliver liggende på asfalten.
- **Motorlyd**, der følger omdrejningerne, og **dækhvin**, der følger, hvor meget dækkene glider.

### 5.6 Bil og bane
- **Bil:** "Car Concept" fra Khronos glTF Sample Assets (CC BY 4.0, Eric Chadwick / Darmstadt Graphics Group). Det er et originalt konceptbil-design. Vi bruger den komprimerede version (KTX/Draco, ca. 3,5 MB), krediterer i spillet og fjerner eller erstatter Khronos-logoet og nummerpladen.
  - *Tjekket:* ca. 163.000 punkter, så den er inden for målet. Den har **separate hjulgrupper** (`WheelFrontL/R`, `WheelRearL/R`), hver med fælg, dæk, bremseskive og bremsekaliber. Fælg, dæk og skive skal rotere. **Kaliberen skal ikke rotere**, men drejer med, når forhjulene styrer.
  - Modellens glas bruger "transmission". Det skal udskiftes med vores billige glas (se begrænsningerne).
  - Den har tre indbyggede lakvarianter (Carmine, Pearl, Graphite), som vi kan bruge nu og bygge videre på i garagen i del 3.
- **Bane:** drift-pladsen fra grafiktesten (asfalt, linjer, autoværn, lygtepæle) med de fire tidspunkter: dag, solnedgang, nat og studie. Våd og tør asfalt er kun et grafisk valg i del 1 og ændrer ikke grebet.

## 6. Teknisk design

### 6.1 Projekt
- **Vite + JavaScript** (ES-moduler), three.js fra npm. Projektmappe: `drift-game/` ved siden af `spike-showroom/`.
- Indhold (modeller, HDRI'er, teksturer, lyde) i `drift-game/public/assets/` med en `CREDITS.md`.
- Forslag til opdeling: `src/render/` (scene, lys, efterbehandling, kvalitet), `src/physics/` (bil, dæk, motor, sammenstød), `src/game/` (point, penge, gem), `src/input/`, `src/audio/`, `src/fx/` (røg, dækspor), `src/ui/` (HUD, pausemenu), `src/tracks/` (banedata).

### 6.2 Fysik
- **Enheder:** 1 enhed = 1 meter, og bilmodellen skaleres til rigtig størrelse. Det gør fysik-tallene realistiske og lette at tune. Grafiktesten brugte en anden skala, så banedata fra den skal omregnes.
- **Fast tidsskridt** (fx 120 Hz), helt adskilt fra grafikken. Grafikken interpolerer mellem fysik-skridtene, så bevægelsen er glat ved enhver billedhastighed.
- **Bilens krop:** position, retning og fart i jordens plan plus drejning (yaw). Rulning og vipning (roll/pitch) kommer fra affjedringen.
- **Affjedring pr. hjul:** en stråle ned mod jorden fra hvert hjul og en fjeder + dæmper. Det giver hjulhøjde, karosseriets rulning og vipning og **belastningen på hvert dæk**.
- **Vægtoverførsel:** beregnes ud fra acceleration, tyngdepunktets højde, akselafstand og sporvidde, og påvirker hvert dæks greb.
- **Dækmodel:** sideværts kraft ud fra glidevinkel og kraft på langs ud fra hjulspin, med en forenklet "magic formula"-kurve, der stiger, topper og falder blødt. De to kræfter deles om ét samlet greb (friktionscirkel), så et spinnende hjul har mindre sidegreb. Det er det, der gør drift mulig.
- **Drivlinje:** baghjulstræk, motor med drejningsmomentkurve (omdrejninger → kraft), gearkasse med udvekslinger og slutudveksling, kobling (til clutch-kick), differentiale (låst eller LSD som indstilling) og håndbremse, der låser baghjulene.
- **Styring:** stor maks-styrevinkel som en drift-bil, og blød styring på tastatur, så den ikke hopper fra yderpunkt til yderpunkt.
- **Drift-hjælp:** skrues op og ned med trinnet: automatisk modstyring mod kørselsretningen, dæmpning af drejehastigheden og beskyttelse mod at spinne rundt. På "Fra" er der ingen hjælp.
- **Alle bilens tal** (vægt, motor, gear, affjedring, dæk, styrevinkel, differentiale) ligger samlet i **én data-fil pr. bil**. Det er grundlaget for tuningen i del 2, hvor tuning bare ændrer disse tal.
- **Sammenstød:** bilen er en kasse i jordens plan. Autoværn og pæle er linjestykker og cirkler i banedata. Ved sammenstød bliver bilen skubbet væk og mister fart. Et hårdt sammenstød (over en fartgrænse) taber combo'en.

### 6.3 Point og penge (regler)
- Bilen "drifter", når farten er over en grænse (ca. 20 km/t) og vinklen mellem bilens retning og kørselsretningen er over ca. 10°.
- Point pr. skridt = vinkelfaktor × fartfaktor × tid × multiplier. Multiplieren stiger i trin, jo længere combo'en varer, og har et loft.
- Combo'en bankes efter ca. 1,5 sek. uden drift og tabes ved hårdt sammenstød.
- Penge = bankede point ÷ en omregningsfaktor. Pengene gemmes i browseren (`localStorage`) sammen med indstillingerne.

### 6.4 Grafik
- Grafikken fra testen flyttes over som moduler, med kvalitetsniveauer og Auto.
- **Skygger følger bilen:** skyggekameraet flytter sig med bilen og dækker et mindre område, så skyggen er skarp, mens bilen kører.
- **Dækspor:** et bånd pr. baghjul (og forhjul ved kraftig glidning) med en ringbuffer af segmenter, der langsomt falmer.
- **Røg:** billige partikler (instanced billboards), der tones af scenens lys, så røgen er lys om dagen og orange under lamperne om natten.

### 6.5 Lyd
- Web Audio. Motor: en lyd-loop, hvis tonehøjde følger omdrejningerne, med blød overgang mellem gas og ingen gas. Dækhvin: en loop, hvis lydstyrke følger glidningen.

### 6.6 Test og kvalitet
- **Automatiske tests (Vitest)** af de rene beregninger: dækkurve, vægtoverførsel, gearkasse og omdrejninger, point-regler og penge-omregning.
- **Ydelsesmåling:** ms pr. billede ved Retina-opløsning på Høj og Normal, med samme metode som i grafiktesten.
- **Prøvekørsel med dig:** Følelsen kan kun godkendes ved at køre. Del 1 er færdig, når du har kørt den og er tilfreds.

## 7. Succeskriterier for del 1
1. På **Høj** drift-hjælp kan du inden for det første minut starte en drift med håndbremsen og holde den rundt om drift-cirklen.
2. På **Lav** kræver det modstyring og gaskontrol, men det kan lade sig gøre med øvelse.
3. Bilen ruller og vipper synligt, og man kan mærke vægten skifte ved vægtskift og clutch-kick.
4. Point, multiplier og combo virker som beskrevet, og pengene er der stadig efter genindlæsning af siden.
5. Røg, dækspor, motorlyd og dækhvin virker.
6. 60 billeder/sek på "Høj" på din Mac under normal kørsel, og grafikken er mindst lige så flot som den godkendte test.

## 8. Op til den, der bygger
- Alle fysik-konstanter (dækkurver, fjederstivhed, motorkurve, gearing osv.), justeret ved prøvekørsel.
- De præcise tal i pointreglerne og omregningen til penge.
- Hvordan motor- og dæklyd laves: optagede lyde (CC0) eller lyd, der laves i koden.
- Hvilken knap på controlleren der er håndbremse, og andre detaljer om controller-tildelingen.
- Detaljer om filstruktur, partikler, dækspor og pausemenu.

## Ændring 2026-12-13 (brugerens ønsker)

**Sprog:** alt, spilleren ser i spillet (HUD, menuer, trick-navne, enheder), er på **engelsk**: km/h, tal med `en-US`-format (1,234). Erstatter kravet om dansk tekst i planens globale krav.

**Point og multiplier** (erstatter §6.3's tidsbaserede multiplier):
- Multiplieren stiger af de **point, man tjener** i combo'en: langsomt i starten, så hurtigere og hurtigere, jo længere streaken holdes. Trick-bonusser tæller med, så gode tricks får multiplieren til at stige hurtigere.
- Når combo'en slutter (bank efter 1,5 s uden drift, eller tab ved hårdt sammenstød), **starter multiplieren forfra på ×1**. Det er straffen for at slippe driften.
- **Tricks** giver bonuspoint (ganget med multiplieren), og jo bedre de laves, jo flere point:
  - **Big Angle**: at holde en stor vinkel (≥ 60°) – større vinkel giver mere.
  - **Drift Change**: at skifte driftretning (venstre ↔ højre) uden at slippe driften – større vinkel og hurtigere skift giver mere.
  - **Long Drift**: en lang drift uden pause – bonussen vokser, jo længere den holdes.
  - **Wall Tap**: at røre autoværnet let med bagenden under drift – mere ved større vinkel. Et hårdt stød taber stadig combo'en.
- De præcise tal er builderens valg og justeres ved prøvekørslen.

## Ændring 2026-12-14 (prøvekørsler)

Det, brugerens to prøvekørsler ændrede i forhold til dokumentet ovenfor:

- **Bilen:** man kører en **Toyota Supra (A80)** med en rigtig model fra Sketchfab (CC BY-NC, med kredit). Konceptbilen ligger tilbage som reserve. Supraens fysik følger den japanske RZ (1.510 kg, 280 PS).
- **Drift-hjælp på Høj:** at holde W alene må ikke køre driften for evigt. Hjælpen skærer gassen ved meget stor vinkel, til man letter, så gassen skal doseres.
- **Autoværn:** et let snit sletter ikke combo'en, og et godt wall tap giver point. Kun et hårdt stød taber combo'en.
- **Røg:** tegnes oven på ambient occlusion, så den ikke bliver grumset foran bilen.
- **Motorlyd:** rigtig optagelse i stedet for lyd lavet i koden: løkker skåret af en Supra på rullebænk (Freesound, CC0), blandet efter omdrejninger og gas. Hver bil skal senere have sin egen lyd efter motortype og turbo eller kompressor (hører til garage og tuning).
- **Grafik:** kantudjævning (MSAA) på alle niveauer, også på Retina, for runde kanter så pixelerede ud. Nyt niveau **Ultra**, kun valgt manuelt, til en stærkere computer: supersampling 1,5×, større skyggekort og skarpere AO. Det koster billeder pr. sekund (cirka 25–30 fps på MacBook'en). Auto og Høj holder 60 fps.
