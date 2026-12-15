# Del 2: Garage og biler (design)

*Dato: 2026-12-14 · Status: godkendt 2026-12-14*

## 1. Hvad og hvorfor

Del 1 er færdig, og spillet ligger offentligt på https://vuldebulde.github.io/drift-game/, så vennerne kan spille det. Lige nu kan man kun køre én bil (Supraen) på én bane. Del 2 giver spillet **mange biler, en garage, hvor man køber og vælger bil, og en startmenu**.

Spillet bliver spillet mest **i skolen**: der er ikke meget tid, og vennerne har **svage computere, mest Chromebooks**. Hver har sin egen computer. Derfor:
- Det skal gå **hurtigt** at komme frem: cirka **10 minutters drift til den næste bil**. Det dyre (det lange mål) bliver at tune en bil helt op i del 3.
- Spillet skal kunne køre på en **Chromebook**, og man skal hurtigt fra at åbne linket til at køre.

**Ny rækkefølge for delene** (erstatter rækkefølgen i del 1's design): 1. Kørsel og drift (færdig) → **2. Garage og biler** → 3. Tuning → 4. Baner → 5. Kampagne og admin. Dette dokument handler kun om del 2.

## 2. Mål, ikke-mål og anti-mål

**Mål for del 2**
- En **startmenu** med `Freestyle`, `Garage`, `Campaign` (Coming soon), `Settings` og, når man har låst op, `Admin`.
- En **garage som udstillingsrum** (layout A fra skitsen, se §5.2), hvor man drejer bilerne i 3D, ser deres tal, køber og vælger lak.
- **14 biler**, der kører som de rigtige biler, med rigtige fabriksfarver.
- **Firehjulstræk** i fysikken, så Skyline R34 GT-R kører som den rigtige.
- Hver bil har en **Rating** (hvor god den er nu) og en **Potential** (hvor god den kan blive med fuld tuning). **Prisen** følger de to tal.
- Alle starter med en **gratis AE86 og lidt penge**.
- **To udgaver af hver bilmodel** (fin og let). Spilleren vælger selv, og under valget står **fordele og ulemper**.
- Et nyt grafikniveau, **Low, til Chromebooks**.
- Et **admin panel bag en kode**, hvor man kan give sig selv penge og alle biler.
- **Motorlyd pr. motortype**, så en firecylinder, en wankel og en V8 lyder forskelligt.
- Din egen gemning (penge og Supra) overlever opdateringen.

**Ikke-mål (kommer i senere dele eller slet ikke)**
- Tuning og at nå sin Potential (del 3). I del 2 står Potential der, men kan ikke nås endnu.
- Turbo- og kompressorlyd som et ekstra lag (del 3, med tuningen).
- Nye baner (del 4). Freestyle foregår på drift-pladsen fra del 1.
- Kampagne (del 5). Knappen står der, men er grå med "Coming soon".
- Egne lakfarver (kan komme med tuningen), gemning på tværs af computere, multiplayer, touch-styring og rangliste.

**Anti-mål (en fiasko, selv hvis det teknisk virker)**
- En ven med en Chromebook kan ikke spille: under ca. 30 billeder/sek på Low, eller over ca. et minut fra linket til at køre på skolens wifi.
- Du (eller en ven) mister sine penge ved opdateringen.
- Det tager meget mere end 10–15 minutter at tjene til den næste bil.
- En bil ser smadret ud efter slankningen: huller, hjul der ikke drejer, forkerte farver eller mosede teksturer, man kan se, mens man kører.
- Alle biler føles ens.
- Navne, menuer, grafik eller lyd kopieret fra CarX, Drift Hunters eller andre spil.

## 3. Begrænsninger

- **Computere:** Chrome på Chromebook (svagest), Chrome/Safari på din MacBook (Apple M5) og din stærkere PC.
- **Ingen server:** spillet er statiske filer på GitHub Pages. Alt gemmes i browserens `localStorage`, som er pr. computer og pr. adresse, så gemningen på linket og på din egen `localhost` er to forskellige.
- **Sprog:** alt i spillet er på **engelsk**, med tal i `en-US`-format ($12,480, 1,510 kg).
- **Licenser:** alle 14 modeller er CC BY 4.0 eller CC BY-NC 4.0 (se §5.3), med kredit i spillet og i `CREDITS.md`. Rigtige bilmærker er i orden, fordi spillet er gratis og ikke-kommercielt. Det skal blive sådan: ingen reklamer og ingen donationer. Lyde skal være CC0 eller CC BY.
- **Bilmodeller:** de rå Sketchfab-filer ligger i `mockups/sketchfab-raw/`, som ikke er i git. Kun de slankede filer kommer med i spillet. Alle bilfilerne tilsammen skal helst holde sig under ca. 200 MB, og ingen fil må komme over GitHubs grænse på 100 MB. Hver gang en bil laves om, bliver git-historikken større.
- **Ydelse:** High holder stadig 60 billeder/sek på din Mac med den tungeste bil. Low skal give mindst ca. 30 billeder/sek på en almindelig Chromebook.

## 4. Tilgange

### 4.1 Bilmodellerne (dit valg)

Målt på de 14 filer: de fleste har 18.000–150.000 trekanter og 1–4 MB teksturer. Tre er tunge: **AE86 (706.000 trekanter og 55 MB teksturer, 87 MB i alt)**, **BMW E30 (68 MB teksturer)** og **Mustang (348.000 trekanter)**.

| | Tilgang | Fordele | Ulemper |
|---|---|---|---|
| A | Slank hver bil én gang | Én fil pr. bil, let overalt. | Ingen mulighed for den fineste udgave på en stærk computer. |
| B | Brug filerne, som de er | Intet arbejde. | Startbilen alene fylder 87 MB. For tung til Chromebooks og skolens wifi. |
| **C** | **To udgaver af hver bil, og spilleren vælger** (valgt) | Flottest på PC, let på Chromebook. Spilleren bestemmer selv. | Dobbelt så mange filer at lave og tjekke. |

**Valgt: C med et twist.** Du valgte selv C og bad om, at man kan **vælge, hvilken udgave man vil have, og at der står fordele og ulemper under valget**. Begge udgaver laves én gang på Mac'en af et script, og begge tjekkes med øjnene.

### 4.2 Mine valg (ikke dine beslutninger)
- **Garagen bruger samme 3D-motor som selve spillet.** Bilen, man drejer, er den samme model, man kører i, så den hentes kun én gang. Færdige billeder ville være lettere, men så kan man ikke dreje bilen.
- **Alle skærme ligger på én side.** Menu, garage og bane skifter uden at genindlæse. Med separate sider skulle alt hentes igen hver gang.

## 5. Det, vi har besluttet

### 5.1 Startmenu og skærme

Spillet åbner i startmenuen. Bag menuen står din valgte bil i studielys (samme scene som garagen), så bilen hentes, mens man kigger på menuen.

```
┌───────────────────────────────────────────────┐
│ DRIFT                                $12,480  │
│                                               │
│ ▶ Freestyle          ← fremhævet, Enter       │
│   Garage                                      │      [ din bil i 3D ]
│   Campaign   Coming soon                      │
│   Settings                                    │
│   Admin      (kun når koden er tastet)        │
│                                               │
│ Toyota AE86 Sprinter Trueno                   │
└───────────────────────────────────────────────┘
```

- **Freestyle:** kør på drift-pladsen i den valgte bil, med tidspunkt og våd/tør fra Settings. Det er det samme som hele del 1.
- **Hurtig start:** `Enter` i menuen starter Freestyle med din sidste bil. Man er altså ét tryk fra at køre.
- **Indlæsning vises:** mens en bil eller en himmel hentes, viser en lille bjælke, hvor langt den er. På skolens wifi skal man kunne se, at der sker noget. *(Mit valg.)*
- **Pausemenuen** (Esc) får to nye knapper: `Garage` og `Main menu`. Pengene fra en igangværende combo bankes, før man forlader banen. *(Mit valg.)*
- **Settings** er det samme panel som indstillingerne i pausemenuen, plus feltet til admin-koden.
- **Settings-knap overalt (du ønskede det):** et tandhjul (⚙) øverst i hjørnet på alle skærme: menu, garage og under kørsel. Det åbner Settings, så man kan finde indstillingerne med musen uden at kende Esc. Under kørsel sætter det spillet på pause, ligesom Esc.
- Menuerne betjenes med mus og tastatur (pile og Enter). Gamepad virker stadig under kørsel. *(Mit valg.)*

### 5.2 Garagen (layout A: udstillingsrum)

Valgt i skitsen (`garage-layout-v4.html`, mulighed A):

```
┌──────────────────────────────────────────────────────────────┐
│ ← Back                                               $12,480 │
│                                                              │
│ TOYOTA                                                       │
│ Supra (A80)                        [ bilen stort i 3D,       │
│ Rating 412 ━━━━━━━━┅┅┅┅┅┅┅┅┅ Potential 905   drej med musen ] │
│ Power 280 hp · Weight 1,510 kg · Torque 432 Nm               │
│ [ Drive ]  ● ● ● ● ● ● ●   ← fabriksfarver                   │
│                                                              │
│ ┌AE86──┐┌MX-5──┐┌180SX─┐┌S13───┐┌RX-7 FC┐┌Supra──┐ …         │
│ │Owned ││$4,000││$6,500││$7,000││$8,000 ││Owned  │           │
│ │▂▂    ││▂▂    ││▂▂▂   ││▂▂▂   ││▂▂▂    ││▂▂▂▂   │           │
│ └──────┘└──────┘└──────┘└──────┘└───────┘└───────┘           │
└──────────────────────────────────────────────────────────────┘
```

- **Bilen** står stort i midten-højre i 3D og drejer langsomt rundt. Man kan dreje den med musen eller touchpad'en.
- **Til venstre:** mærke, navn, Rating/Potential-bjælken (den fyldte del er nu, den stiplede er maks), Power, Weight og Torque.
- **Forneden:** alle 14 biler som felter med navn, pris eller "Owned" og en lille rating-bjælke, sorteret efter pris. Felterne er tekst og bjælker, ikke billeder.
- **Lys:** spillets studielys (`studio` i `environment.js`): bløde lamper og ingen himmel. Der skal ikke hentes et stort himmelbillede for at vise garagen.
- **Låste biler** kan også ses og drejes. Knappen hedder `Buy $8,000`. Har man for få penge, er knappen grå og siger `Need $2,300 more`.
- **Køb:** man trykker `Buy` og bekræfter én gang ("Buy Nissan Silvia (S13) for $8,000?"). Bilen bliver derefter din og valgt, og knappen bliver til `Drive`. *(Bekræftelsen er mit valg, så man ikke køber ved et uheld.)*
- **Lak er gratis:** farveprikker med bilens rigtige fabriksfarver, som Supraens 7. Valget huskes pr. bil.
- **Salg (du ønskede det):** en bil, man ejer, har en `Sell $5,600`-knap og skal bekræftes én gang. Se §5.4 for prisen.
  - AE86'en kan ikke sælges, så man altid har en bil. *(Mit valg.)*
  - Sælger man den valgte bil, bliver AE86'en valgt.
  - Køber man bilen igen senere, koster den fuld pris, og dens tuning er væk.

### 5.3 De 14 biler

Hver bil kører som den rigtige bil: vægt, hestekræfter, momentkurve, gearkasse, træk og vægtfordeling er researchet, som for Supraen. Tallene herunder er omtrentlige startpunkter, som den, der bygger, kontrollerer.

| Bil | Motor | Lydtype | Ca. effekt | Ca. vægt | Model (licens) | Trekanter / teksturer i den rå fil |
|---|---|---|---|---|---|---|
| Toyota AE86 Sprinter Trueno (zenki) — **startbil** | 4A-GE 1,6 R4 | R4 uden turbo | 130 PS | 940 kg | Martin Trafas (CC BY) | 706k / 55 MB |
| Mazda MX-5 (NA) | B6 1,6 R4 | R4 uden turbo | 120 PS | 950 kg | Lexyc16 (CC BY) | 51k / 0,1 MB |
| BMW M3 (E30) | S14 2,3 R4 | R4 uden turbo | 200 PS | 1.200 kg | Martin Trafas (CC BY) | 117k / 68 MB |
| Nissan 180SX (1989) | CA18DET 1,8 R4 turbo | R4 turbo | 175 PS | 1.200 kg | Lexyc16 (CC BY-NC) | 25k / 1,1 MB |
| Nissan Silvia (S13, 1992) | SR20DET 2,0 R4 turbo | R4 turbo | 205 PS | 1.230 kg | bagged_ls (CC BY) | 54k / 1,3 MB |
| Nissan 200SX Silvia (S14) | SR20DET 2,0 R4 turbo | R4 turbo | 220 PS | 1.250 kg | Lexyc16 (CC BY) | 18k / 1,1 MB |
| Mazda RX-7 (FC3S) | 13B-T wankel turbo | Wankel | 205 PS | 1.250 kg | Myedsu (CC BY) | 145k / 1,6 MB |
| Mazda RX-7 (FD) | 13B-REW wankel twin-turbo | Wankel | 280 PS | 1.280 kg | Lexyc16 (CC BY) | 37k / 3,8 MB |
| Lexus SC300 (1993) | 2JZ-GE 3,0 R6 | R6 uden turbo | 225 hp | 1.560 kg | Lexyc16 (CC BY) | 95k / 3,6 MB |
| BMW M3 (E36) | S50 3,0 R6 | R6 uden turbo | 286 PS | 1.460 kg | Martin Trafas (CC BY) | 67k / 2,1 MB |
| Toyota Chaser Tourer V (JZX100) | 1JZ-GTE 2,5 R6 turbo | R6 turbo | 280 PS | 1.510 kg | GT Cars: Hyperspeed (CC BY) | 184k / 2,7 MB |
| Toyota Supra (A80) — **i spillet nu** | 2JZ-GTE 3,0 R6 twin-turbo | R6 turbo | 280 PS | 1.510 kg | Lexyc16 (CC BY-NC) | 30k / 2,1 MB |
| Nissan Skyline GT-R (R34) | RB26DETT 2,6 R6 twin-turbo | R6 turbo | 280 PS | 1.560 kg | Lexyc16 (CC BY) | 62k / 2,8 MB |
| Ford Mustang Shelby GT500 | 5,2 V8 med kompressor | V8 kompressor | ca. 760 hp (årgang tjekkes) | ca. 1.900 kg | Jiaxing (CC BY) | 348k / 0 MB |

- **Navne i spillet** er bilens rigtige navn uden kælenavne fra film eller tegneserier. FC'en hedder fx bare "Mazda RX-7 (FC3S)".
- **Mustangen er "rigget"** (modellen har knogler til animation). Det kan gøre hjul-opdelingen og slankningen sværere. Kan den ikke laves ordentligt, springes den over, og du får besked.
- Alle biler har **baghjulstræk** og kører på samme fysik som Supraen, undtagen **R34'en, der starter med firehjulstræk** som den rigtige. Den rigtige R34 (ATTESA) kører mest på baghjulene og sender op til halvdelen af kraften frem, når baghjulene glider. Fjedre, dæmpere og stabilisatorer skaleres efter vægten og justeres ved prøvekørsel.
- **Træk og tuning (du besluttede):** tuningen skal være **realistisk**. Hver bils data-fil skriver derfor, hvilke træk bilen kan få med tuning i virkeligheden. R34'en kan fx bygges om fra firehjulstræk til baghjulstræk. Biler, der i virkeligheden kan bygges om til firehjulstræk, skal også kunne det i spillet, men kun dem. Kandidater, der skal researches: BMW M3 (E30), fordi 325iX havde firehjulstræk på samme karosseri, og Toyota Chaser, fordi JZX105 fandtes med firehjulstræk. Selve ombygningen kommer i del 3; i del 2 skrives mulighederne kun ind i data-filerne.
- Flere biler kan komme senere på samme måde: en rå fil, en data-fil og et kørsel gennem scriptet.

### 5.4 Rating, Potential og pris

- **Rating** er ét tal, regnet ud fra bilens **hestekræfter, vægt og dækgreb**. Skalaen er ca. 100–999, som i skitsen (Rating 412). Jo stærkere og lettere bil med mere greb, jo højere tal.
- **Potential** er den samme beregning på bilens værdier efter fuld tuning. Hver bil får derfor i sin data-fil sit eget tuning-loft: hvor mange hestekræfter motoren kan nå, hvor let bilen kan blive, og hvor godt greb den kan få. En 2JZ kan fx tunes langt højere end en 4A-GE. I del 3 ændrer tuningen de rigtige værdier, og så stiger Rating mod Potential.
- **Prisen** regnes ud fra både Rating og Potential, så en bil med stort potentiale er dyrere end en med samme Rating og lille potentiale.
- **AE86 er gratis**, og man ejer den altid.
- **Salgspris (du ønskede det):** bilens værdi stiger med, hvordan den er tunet. Salgsprisen er en del af, hvad bilen ville koste i butikken med sin **nuværende** Rating. En utunet bil sælges derfor for en del af butiksprisen. En bil, der er tunet til en højere Rating, er mere værd. Tuning, der ikke hæver Rating, hæver heller ikke prisen. Andelen er 70 %, så man taber lidt ved at købe og sælge. *(Tallet er mit valg og kan justeres.)* I del 2 findes tuningen ikke endnu, så der sælges altid til 70 % af butiksprisen. Formlen skal dog allerede tage den nuværende Rating.
- **Startpenge:** et lille beløb, der ikke er nok til en ny bil. I del 3 kan de købe de første tuning-dele.
- **Tempo:** den billigste bil efter AE86'en skal koste cirka **10 minutters almindelig drift** (inklusive startpengene), og den dyreste ca. en time. Satsen (penge pr. minut) måles ved en prøvekørsel med AE86'en og ligger som ét tal, der kan justeres. Pointene bliver til penge med **5 point = $1**, dobbelt så meget som i del 1, og priserne er derfor også dobbelt så høje *(du besluttede det 2026-12-15)*.
- I del 3 skal tuning koste mere, jo dyrere bilen er, og **tuningen skal være realistisk**: kun dele og ombygninger, som den rigtige bil kan få. Det står her, så prisskalaen og bil-dataen tænkes ind fra starten.

### 5.5 Bil-detalje: to udgaver, og spilleren vælger

Hver bil findes i to udgaver:
- **High:** næsten den rå model, med højst ca. 150.000 trekanter (grænsen fra del 1, ellers bliver AO for dyrt) og teksturer på højst 2048 px, pakket sammen.
- **Light:** ca. 40.000–50.000 trekanter og teksturer på højst 1024 px.

Ny indstilling **Car detail** med `Auto`, `High` og `Light`. **Under knapperne står en linje med fordele og ulemper ved det valgte**:

| Valg | Teksten under knapperne (engelsk i spillet) |
|---|---|
| Auto | "Picks Light on slower computers and High on faster ones." |
| High | "Sharpest cars up close. Bigger downloads and harder on weak laptops." |
| Light | "Loads fast and runs smooth on Chromebooks. A little less detail up close." |

- **Auto** vælger Light, når grafikniveauet er Low eller Fast, og ellers High. Valget træffes, når en bil hentes. Bilen skiftes aldrig midt i en kørsel, heller ikke hvis Auto-grafikken skruer ned undervejs. *(Mit valg.)*
- Skifter man, hentes bilen igen i den nye udgave, med en kort indlæsning.
- **Mit forslag:** **Graphics** får samme slags linje under sine knapper, så man også kan se, hvad Ultra, High, Normal, Fast og Low koster og giver. Low kunne fx have teksten "For Chromebooks. Smoothest, but softer picture, no glow or soft shadows."
- Indstillingen findes både i Settings og i pausemenuen.

### 5.6 Low: grafik til Chromebooks

Nyt niveau **Low** under Fast:
- Ca. 75 % opløsning.
- Ingen AO, ingen glød (bloom) og ingen kantudjævning (MSAA).
- Mindre skyggekort.
- **Mindre himmelbilleder (HDRI).** Low og Fast bruger 1k- eller 2k-udgaver af himlene i stedet for 4k. De skaleres ned fra de nuværende filer, så intet skal hentes. Det skærer den første indlæsning fra ca. 35 MB til ca. 12 MB.
- Light-bilerne via Auto.

**Auto** kan nu gå helt ned til Low. Den gætter også et startniveau ud fra computeren (fx antal kerner og hukommelse), så en Chromebook starter på Low i stedet for at hente 4K-himmel og hakke sig ned trin for trin. *(Gættet er mit forslag; reglen er op til den, der bygger.)*

Garagen og menuen bruger studielyset, som slet ikke henter et himmelbillede. Den første skærm kommer derfor hurtigt, og himlen hentes først, når man kører Freestyle.

**Test:** jeg har ingen Chromebook. En ven åbner linket og aflæser tallet i fps-måleren (den viser også niveauet, fx "34 fps, Low (auto)").

### 5.7 Motorlyd pr. motortype

Seks lydtyper: R4 uden turbo, R4 turbo, wankel, R6 uden turbo, R6 turbo og V8 med kompressor (se §5.3).

- Hver type får én rigtig optagelse, behandlet med det eksisterende værktøj `scripts/engine-sound`, som Supraen.
- R6 turbo bruger den eksisterende Supra-optagelse, så der skal findes **5 nye optagelser**.
- **Du logger selv ind på Freesound** og henter dem med sidens normale Download-knap. De skal være CC0 eller CC BY.
- Mangler en type, bruger bilen den nærmeste type, og ellers den lyd, der laves i koden.

### 5.8 Admin

- **Settings** har et felt `Admin code`. Den rigtige kode får en `Admin`-knap frem i startmenuen. Computeren husker det.
- **Admin panel** i del 2:
  - sæt penge (felt plus hurtigknapper);
  - lås alle biler op;
  - `Leave admin` slukker admin igen.
  - Senere dele tilføjer fuld tuning, alle baner og alle kampagnebaner.
- **Koden** står ikke i koden: kun dens fingeraftryk (SHA-256), som tjekkes med browserens `crypto.subtle`. Det er **ikke rigtig sikkerhed**, for alle kan ændre deres egen `localStorage`. Det er i orden, fordi spillet kun er for dig og vennerne og ikke har nogen rangliste. Koden må derfor ikke være et rigtigt kodeord.

### 5.9 Gemning

- **Gemningen udvides** med:
  - ejede biler (`ownedCars`);
  - valgt bil (`selectedCar`);
  - lak pr. bil (`cars[id].paint`);
  - admin til/fra;
  - de nye indstillinger (`carDetail`, og `quality` kan nu også være `low`).
- **Ingen mister noget:**
  - En gammel gemning beholder penge, point og indstillinger.
  - Den gamle Supra-lak flyttes over til Supraen, så den er der, hvis man køber den.
  - **Alle starter med AE86'en, også gamle gemninger (du besluttede).** Spillet kan ikke se forskel på dig og en ven, så alle behandles ens. Du kan give dig selv Supraen med admin.
- **Nye spillere** får AE86 og startpengene.
- **Ødelagte eller ukendte data** giver standarder, som i del 1. En ukendt bil i gemningen ignoreres, og AE86 ejes altid.
- Gemningen bliver under den samme nøgle i `localStorage` (`driftgame.save.v1`) med et nyt versionsnummer indeni, så den gamle bliver læst og opgraderet i stedet for at blive glemt.

### 5.10 Kreditering

- Credits i Settings og i pausemenuen viser **alle** bilmodeller og motorlyde med forfatter og licens.
- `public/assets/CREDITS.md` opdateres tilsvarende.

### 5.11 Nummerplade (godkendt af dig 2026-12-15)

- **Hvorfor:** spilleren skal kunne lave sin egen plade, så bilerne føles som ens egne. Den erstatter modellernes egne plader (også AE86'ens Initial D-plade).
- **Én plade for hele spillet.** Den sidder for og bag på alle spillerens biler, alle steder hvor bilen har en plade, og gemmes én gang i gemningen (`plate`). Lakken gemmes derimod pr. bil.
- **Tekst:** A–Z, 0–9, mellemrum og bindestreg, højst 8 tegn. Små bogstaver bliver til store, og andre tegn fjernes. Ingen japanske tegn. Står der intet, bruges standarden **"DRIFT"** (mit valg).
- **Udseende:** ren hvid plade, sort skrift i spillets skrifttype og en tynd kant. Den ser ens ud på alle biler, men følger hver bils egen pladeform.
- **Hvor:** i garagen under lakfarverne. Man klikker på pladen, skriver og trykker Enter. Bilen på drejeskiven viser den nye plade med det samme.
- **Hvornår:** i 2c. Først på AE86'en og Supraen og derefter på hver ny bil, efterhånden som den kommer igennem bil-scriptet.
- **Ikke-mål:** forskellige plader pr. bil, pladefarver og landeformater.

**Tilgange (du overlod valget til mig):**

1. **Valgt: modellens egen plade får spillets tekst.** Bilens fil siger, hvilken del af modellen der er pladen (som materialet `LicensePlate` på AE86'en og `numberplate` på Supraen). Når spillet henter bilen, får pladen et nyt materiale og nye UV'er, der dækker hele pladen. Det sker i spillet og ikke i bil-scriptet, fordi bilen dér allerede vender rigtigt (fronten mod +z), så teksten altid står rigtigt for og bag uden indstillinger pr. bil. Spillet tegner teksten på et `<canvas>` og bruger det som tekstur. Der er én tekstur pr. pladeformat, så skriften aldrig bliver strakt, og de deles af alle biler. Pladen sidder derfor præcis, hvor modellens kunstner satte den, og har bilens form.
2. **En plade, vi selv sætter på, pr. bil (koordinater i bilens fil).** Den er ens på alle biler, men kræver håndplacering på 14 biler, og modellens egen plade skal skjules. **Bruges kun som reserve** for en model uden plade.
3. **Teksten bages ind i teksturen, når bil-scriptet kører.** Den er udelukket, fordi spilleren skriver teksten i spillet.

### 5.12 Kamera tættere på (godkendt af dig 2026-12-15)

- **Hvorfor:** bilerne så for små ud på banen. Kameraet stod 8,4 m bag bilen, og bilen fyldte kun ca. 12 % af skærmens bredde.
- **Valgt (variant C fra prøven i browseren):** jagtkameraet står **5,4 m** bag bilen og **1,8 m** oppe, sigter på **0,6 m** over bilens midte, og linsen går fra **52°** i stilstand til **62°** ved 160 km/t. Bilen fylder så ca. 26 % af bredden og står fri af speedometeret. Motorhjelms-kameraet er uændret.

**Tilgange:**

1. **Valgt: kameraet tættere på og en lidt bredere linse.** Bilen bliver cirka dobbelt så stor uden at blive "pustet op".
2. **Kun en bredere linse på samme afstand.** Den er fravalgt, fordi en bred linse tæt på bilen forvrænger dens nærmeste ende (det står allerede som note i `camera-rig.js`).
3. **En indstilling for kameraafstand (Near/Far).** Den er ikke valgt nu. Den kan komme senere, hvis nogen savner det gamle kamera.

## 6. Teknisk design (forslag til den, der bygger)

- **Skærme:** `main.js` får en lille tilstandsmaskine (`menu` → `garage` → `freestyle`). Render-løkken kører hele tiden. Hver skærm bestemmer, hvad der er i scenen, hvor kameraet står, og om input styrer bilen.
- **Forslag til nye filer:**
  - `src/ui/main-menu.js`
  - `src/ui/garage.js`
  - `src/ui/settings-panel.js` (deles med pausemenuen)
  - `src/ui/admin-panel.js`
  - `src/game/rating.js` (Rating, Potential og pris: ren logik med tests)
  - `src/game/garage-state.js` (eje, købe, sælge og vælge: ren logik med tests)
  - `src/cars/<id>.js` pr. bil og `src/cars/index.js` med listen over alle biler
- **Bil-scriptet:** `scripts/cars/` slanker de rå filer fra `mockups/sketchfab-raw/` til `public/assets/cars/<id>/` i to udgaver.
  - Brug glTF-Transform (ny udviklings-afhængighed).
  - Det skal kun køre på din Mac, fordi de rå filer ikke er i git. De færdige filer kommer i git.
  - Indlæseren kan allerede Draco og KTX2. Om teksturerne bliver KTX2 eller WebP, er op til den, der bygger, men KTX2 fylder mindst i grafikkortets hukommelse, og det tæller på en Chromebook.
- **Firehjulstræk:** drivlinjen deler motorens moment mellem for- og bagaksel efter en fordeling pr. bil. R34'en fordeler som ATTESA: baghjulene først og mere frem ved hjulspin. Baghjulstræk sender 0 % frem, så de nuværende biler kører præcis som før (de eksisterende fysik-tests skal stadig bestå). Nye tests: firehjulstræk driver også forhjulene, og R34'en kan drifte rundt om cirklen på High drift-hjælp.
- **Hjul og lak pr. bil:** samme felter som i `supra-a80.js` (`wheelNodes`, `wheelParts`, `hideNodes`, `paint`). Opdelingen af hjulene ved indlæsning (`split-wheels.js`) genbruges.
- **Hukommelse:** kun den viste bil (og den kørende) ligger i hukommelsen. En model, man skifter væk fra, frigives (geometri og teksturer). Det er vigtigt på en Chromebook.
- **Tests:** bil-testene (`tests/cars/car-defs.test.js`) kører for alle biler. Rating, pris, køb og opgradering af gemningen testes. Drift-hjælpens adfærdstests kører for alle biler, så "en drift rundt om cirklen på High" stadig kan lade sig gøre i hver bil.

## 7. Rækkefølge

1. **Low og Auto ned til Low** (plus fordele og ulemper under Graphics). Den udgives for sig, så vennerne har gavn af den med det samme og kan teste fps.
2. Gemning v2, billisten, Rating, Potential og pris (ren logik).
3. Startmenu, skærm-skift, Settings og admin.
4. Garagen.
5. Bil-scriptet og bilerne i hold: AE86 først (startbilen), så S13, S14 og 180SX, og så resten. R34'en kommer sammen med firehjulstrækket. Nummerpladen kommer med i samme del (først på AE86'en og Supraen).
6. Motorlydene.

## 8. Succeskriterier for del 2

1. En ven på en Chromebook kan åbne linket og køre inden for ca. et minut på skolens wifi, og fps-måleren viser mindst ca. 30 på Low.
2. En ny spiller starter med AE86'en og lidt penge og kan købe sin første nye bil efter cirka 10 minutters almindelig drift.
3. Din egen gemning har stadig sine penge efter opdateringen.
4. Alle biler kører, ser rigtige ud i både High og Light (hjul der drejer og styrer, lak, ingen huller) og føles forskellige. En AE86 er let og svag, og en Mustang er tung og stærk.
5. I garagen kan man dreje bilerne, se Rating og Potential, købe, sælge, vælge lak og trykke Drive.
6. Car detail virker, viser fordele og ulemper, og skift giver den anden model.
7. Admin-koden giver admin panel. Penge og "alle biler" virker og huskes efter genindlæsning.
8. Hver motortype lyder som sin type.
9. R34'en kører med firehjulstræk og kan stadig drifte på High drift-hjælp.
10. High holder 60 billeder/sek på din Mac med den tungeste bil.
11. Man kan skrive sin egen nummerplade i garagen, og den sidder for og bag på alle ens biler.
12. På banen fylder bilen ca. en fjerdedel af skærmens bredde (kamera C).

## 9. Åbent punkt (dit)

- ~~**Admin-koden** mangler.~~ Valgt af dig 2026-12-15. Kun fingeraftrykket står i `src/game/admin.js`, og ordet kan skiftes senere (vejledningen står ved linjen).

## 10. Op til den, der bygger

- Den præcise Rating-formel, skala, prisformel, startpenge og penge pr. minut (justeres efter prøvekørsel).
- Hver bils tuning-loft til Potential (researchet: hvad motoren og bilen typisk kan nå med tuning).
- Grænsen for, hvor mange penge admin kan sætte.
- Præcise grænser for trekanter og teksturstørrelse pr. udgave, og pakkeformatet.
- Affjedring og dæk pr. bil (skaleret fra Supraen og justeret ved prøvekørsel).
- Fabriksfarverne pr. bil (researchet).
- Reglen for Auto's startgæt.
- Hvordan firehjulstrækket fordeler kraften i detaljer (R34'en ATTESA-agtigt).
- Hvilke Freesound-optagelser, der bruges (du henter dem).
- Filstruktur og detaljer i menuerne.
