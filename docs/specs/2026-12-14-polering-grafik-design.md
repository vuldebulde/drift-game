# Polering af grafikniveauerne før vennernes test: kort design

*Dato: 2026-12-14 · Status: godkendt 2026-12-14 ("ja byg det med A")*

## Hvorfor

Low-grafikken (plan 2a) er udgivet, men vennerne tester først senere. Brugeren vil have det "helt klar" inden da: de andre grafikniveauer skal ses efter, og spillet skal poleres lidt. Vennerne spiller mest på Chromebooks i skolen og skal aflæse fps-måleren.

## Hvad gennemgangen fandt (1366×768, 1× skærm som en skole-Chromebook)

- Ultra, High og Normal ser rigtige ud.
- Low er grynet: hvide prikker langs bilens kanter (glimt i lakken), takkede kanter, og nummerpladen kan ikke læses. Low tegner 75 % uden nogen kantudjævning.
- Fast har lidt af de samme prikker.
- Fps-måleren (hvid, 50 % gennemsigtig, 11 px) forsvinder mod solnedgangshimlen, som er standardtidspunktet.
- "Low" står alene på anden linje i Graphics-rækken.
- To udskudte fund fra 2a's gennemgang: gløden er tændt på Low, indtil den første himmel er hentet (hele sessionen, hvis den fejler), og samme himmel kan hentes to gange ved hurtige skift.

## Mål

1. **FXAA på Low og Fast**: et efterbehandlingstrin, der glatter kanter og glimt i det færdige billede.
2. **Low får et pixelloft i stedet for faste 75 %**: højst 0,8 mio. pixels, aldrig mere end skærmens egne og aldrig under 50 % opløsning.
3. **Fps-måleren i en mørk boks** som pengene, så den kan læses mod alle himle.
4. **Graphics-knapperne på én linje** i menuen.
5. **De to udskudte fund rettet**: ingen glød på Low før himlen, og en himmel hentes kun én gang ad gangen.

## Ikke-mål

- Fejlbesked, hvis en himmel ikke kan hentes: hører til indlæsningsbjælken i plan 2b.
- Ultra, High og Normal ændres ikke.
- Auto skruer stadig kun ned.
- Ingen nye himle eller modeller.

## Tilgange (Low's opløsning)

- **A: pixelloft + FXAA** (valgt af brugeren). En lille skærm (1366×768) får 87 % og bliver skarpere end i dag; en stor (1920×1080) får 62 % og bliver lettere end i dag (den tegner nu 1,2 mio. pixels). Grafikkortets arbejde følger antallet af pixels, så et loft giver ens belastning på tværs af skærme.
- B: 75 % + FXAA. Glat men sløret; intet bliver tungere.
- C: fuld opløsning + FXAA. Skarpest, men op til 78 % flere pixels på en Chromebook, før vi kender dens fps.

## Valgt design

- `quality.js`: Fast og Low får `fxaa: true` (de andre `false`). Low får `pixelBudget: 0.8e6` og `minRatio: 0.5` i stedet for `dpr: 0.75`. `renderSettings` regner Low's pixelforhold som `√(budget / (bredde × højde))` rundet ned til hundrededele, holdt mellem `minRatio` og skærmens eget, og giver `fxaa` tilbage.
- `renderer.js`: FXAA (three's `FXAAShader` i en `ShaderPass`) lægges efter `OutputPass`, fordi FXAA skal have det færdige billede i sRGB. Den slås til og fra af niveauet og får sin opløsning (1 / pixels) ved hvert niveauskift og hver ændring af vinduets størrelse.
- `ui.css`: `.fps` får en mørk baggrund (`var(--glass)`), lidt luft og en lysere, lidt større skrift. Menupanelet bliver så bredt, at seks Graphics-knapper står på én linje på en 1366 px bred skærm.
- `environment.js`: `setBloomAllowed` virker straks, også før første himmel. Cachen gemmer løftet (promise) om en himmel, så to samtidige skift deler én hentning, og en fejlet hentning fjernes igen, så næste forsøg prøver forfra.

## Mine valg (kan rettes)

- Loftet 0,8 mio. pixels og gulvet 50 %: et skøn indtil vennernes fps-tal kommer. De er én linje i `quality.js`.
- Fast får også FXAA. Gevinsten er lille, men prisen er ét billigt trin, og Fast er niveauet for ældre bærbare.
- Low's forklaring i menuen ("softer picture") står, fordi billedet stadig er blødere end på High.

## Ændret efter gennemgangen (2026-12-14)

Tallene under "Tilgange" gik ud fra, at spillet fylder hele skærmen. Vennerne spiller i en Chrome-fane, og på en 1366×768-Chromebook giver hylden, fanerne og adresselinjen et vindue på ca. 1366×640. Her gav loftet på 0,8 mio. pixels 95 % opløsning: 60 % flere pixels end den gamle Low og 90 % af den fravalgte C. Brugeren valgte derfor **0,6 mio. pixels**: 82 % i en fane, 75 % i fuld skærm (samme belastning som den gamle Low) og 53 % på en 1080p-skærm. Loftet hæves, hvis vennernes fps-tal viser luft.
