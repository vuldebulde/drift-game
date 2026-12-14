# Del 2a: Low-grafik til Chromebooks: byggeplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Mål:** Et nyt grafikniveau **Low** og en Auto, der kan gå helt ned til Low og starter en Chromebook direkte på Low. Low og Fast henter mindre himmelbilleder. Under Graphics står en linje med fordele og ulemper ved det valgte niveau. Den udgives alene, så vennerne kan teste fps med det samme.

**Arkitektur:** Niveauerne er ren logik i `src/render/quality.js`. Hvert niveau får tre nye felter: `bloom` (glød til/fra), `skyK` (største himmel i k: 4, 2 eller 1) og for Low `samples: 0`. Et lille Node-script skalerer de nuværende HDR-himle ned til 2k og 1k. Miljøet vælger himmelfilen efter niveauet, når en himmel indlæses. Auto skifter aldrig himmel midt i en kørsel; det gør kun spillerens eget valg i menuen.

**Tech stack:** three@0.187.0, vite@8.4.2, vitest@5.1.2 (jsdom til UI-tests), Node 26.

**Spec:** [`docs/specs/2026-12-14-del2-garage-og-biler-design.md`](../specs/2026-12-14-del2-garage-og-biler-design.md). Planen dækker §5.6 (Low), forslaget i §5.5 om fordele og ulemper under Graphics og trin 1 i §7. Læs §3, §5.5 og §5.6 først.

**Gren:** `del2a-low`, lavet fra `main`.

**Del 2 i fire planer** (hver skrives, når den forrige er færdig, så den passer til koden, som den er da):
1. **2a Low-grafik** (denne plan).
2. **2b Garagen:** gemning v2, billiste, Rating/Potential/pris, startmenu og skærmskift, Settings med ⚙-knap overalt, admin (kræver brugerens admin-kode), garagen med køb og salg, indlæsningsbjælke, bil-scriptet (glTF-Transform) og AE86 + Supra i High- og Light-udgave samt Car detail. Det er den første udgivelse, hvor alle starter med AE86'en.
3. **2c De øvrige 12 biler** i hold (S13, S14, 180SX, så resten), firehjulstræk sammen med R34'en.
4. **2d Motorlyde** (brugeren henter 5 optagelser på Freesound).

## Globale krav

- Al tekst i spillet er på **engelsk**. Kode-kommentarer må være på dansk.
- **Low skal give mindst ca. 30 billeder/sek på en almindelig Chromebook.** High holder stadig 60 billeder/sek på brugerens Mac (Apple M5).
- **De små himle skaleres ned fra de nuværende filer i `public/assets/hdri/`.** Der hentes intet nyt. Himlene er fra Poly Haven (CC0), så `CREDITS.md` ændres ikke.
- Gemningen bliver under nøglen `driftgame.save.v1`. Ødelagte eller ukendte værdier giver standarder.
- `src/render/quality.js` og `src/game/save.js` må ikke importere three.js (ren logik).
- Ingen fil over 100 MB i git.
- Browser-tjek sker kun i den isolerede Playwright-kontekst `claude-test`. Brugerens egen gemning i deres Chrome-profil må aldrig røres.
- Commits som `vuldebulde <253106552+vuldebulde@users.noreply.github.com>`. Beskeden slutter med `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Aldrig force-push. Merge til `main` og push (= udgivelse) kun efter brugerens ja.

## Review-fokus

Fem situationer, som spec'en ikke nævner, men som en spiller vil ramme. Hver har en test eller et tjek i den opgave, der ejer koden:

1. **Safari og Firefox oplyser ikke hukommelsen** (`navigator.deviceMemory` er `undefined`), og nogle browsere skjuler antallet af kerner. Gættet må ikke gå ned, og en ukendt computer starter på High som i dag. Test: Opgave 1.
2. **En gammel gemning med et fast niveau** (fx `fast`) på en Chromebook. Spillerens eget valg vinder over gættet; gættet gælder kun Auto. Test: Opgave 1.
3. **Auto skruer ned midt i en kørsel.** Det må ikke hente en ny himmel og give et hak (det gør kun et valg i menuen). Tjek: Opgave 5, trin 6.
4. **Graphics skiftes hurtigt frem og tilbage, mens en himmel hentes.** Det sidste valg skal ende på skærmen, ikke den himmel, der tilfældigvis blev færdig sidst. Tjek: Opgave 5, trin 5.
5. **Menuen åbnes med `low` gemt.** Fordele og ulemper-linjen skal straks vise Low's tekst, ikke Auto's. Test: Opgave 4.

---

## Filstruktur

```
src/render/quality.js        (ændres: Low, bloom/skyK pr. niveau, Auto ned til Low, guessStartLevel)
src/render/environment.js    (ændres: himmelfil efter niveau, glød til/fra efter niveau, skygge-snap efter kortstørrelse)
src/main.js                  (ændres: forbinder gæt, glød, himmelstørrelse)
src/ui/pause-menu.js         (ændres: Low-knap og fordele/ulemper-linje)
src/ui/ui.css                (ændres: .menu-hint)
src/game/save.js             (ændres: 'low' er et gyldigt valg)
scripts/sky-sizes/hdr.js     (ny: ren logik – nedskalering og RGBE-skrivning)
scripts/sky-sizes/make.mjs   (ny: kommandolinje, laver _2k og _1k ved siden af originalerne)
public/assets/hdri/*_2k.hdr, *_1k.hdr   (nye, genereret og lagt i git)
tests/render/quality.test.js  tests/render/environment.test.js  tests/scripts/sky-sizes.test.js
tests/ui/hud.test.js (pausemenuen testes her)  tests/game/save.test.js
```

---

### Task 1: Low-niveauet, Auto ned til Low og startgættet

**Files:**
- Modify: `src/render/quality.js`
- Test: `tests/render/quality.test.js`

**Interfaces:**
- Produces:
  - `QUALITY_LEVELS.low = { name: 'Low', dpr: 0.75, samples: 0, bloom: false, bloomScale: 0.25, ao: false, aoScale: 0.5, shadowMapSize: 1024, skyK: 1 }`. De andre niveauer får `bloom: true` og `skyK`: ultra 4, high 4, normal 4, fast 2.
  - `renderSettings(levelKey, deviceDpr, view?)` giver også `bloom: boolean` og `skyK: number` tilbage.
  - `guessStartLevel({ userAgent = '', cores, memoryGb } = {}) → 'high' | 'fast' | 'low'`.
  - `createAutoQuality({ …de nuværende…, startLevel = 'high' })`. Auto går High → Normal → Fast → Low. `setManual(null)` vender tilbage til `startLevel`.

- [ ] **Step 1: Skriv de fejlende tests** (tilføj til og ret i `tests/render/quality.test.js`)

```js
import { QUALITY_LEVELS, ULTRA_MAX_PIXELS, createAutoQuality, renderSettings, guessStartLevel } from '../../src/render/quality.js';

describe('Low', () => {
  it('renders at 75 % resolution with no MSAA, AO or glow, a 1024 shadow map and 1k skies', () => {
    expect(renderSettings('low', 1)).toMatchObject({ pixelRatio: 0.75, samples: 0, ao: false, bloom: false, shadowMapSize: 1024, skyK: 1 });
    expect(renderSettings('low', 2).pixelRatio).toBe(0.75);
  });

  it('Fast uses 2k skies; Normal, High and Ultra the full ones, all with glow', () => {
    expect(renderSettings('fast', 2)).toMatchObject({ bloom: true, skyK: 2 });
    for (const k of ['normal', 'high', 'ultra']) {
      expect(renderSettings(k, 2, { width: 1440, height: 820 })).toMatchObject({ bloom: true, skyK: 4 });
    }
  });
});

describe('guessStartLevel', () => {
  it('starts a Chromebook on Low', () => {
    const ua = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    expect(guessStartLevel({ userAgent: ua, cores: 8, memoryGb: 8 })).toBe('low');
  });

  it('starts 2 GB on Low, and 4 GB or 4 cores on Fast', () => {
    expect(guessStartLevel({ cores: 8, memoryGb: 2 })).toBe('low');
    expect(guessStartLevel({ cores: 8, memoryGb: 4 })).toBe('fast');
    expect(guessStartLevel({ cores: 4 })).toBe('fast');
  });

  it('starts strong or unknown computers on High (Safari and Firefox do not tell the memory)', () => {
    const safari = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
    expect(guessStartLevel({ userAgent: safari, cores: 10 })).toBe('high');
    expect(guessStartLevel({ cores: 12, memoryGb: 8 })).toBe('high');
    expect(guessStartLevel({})).toBe('high');
    expect(guessStartLevel()).toBe('high');
  });
});
```

I `describe('createAutoQuality')`: erstat `'never drops below fast'` med denne, og tilføj den næste:

```js
  it('steps High → Normal → Fast → Low and never below Low', () => {
    const auto = createAutoQuality(opts);
    auto.reset(0);
    let t = 0;
    for (let i = 0; i < 12; i++) t = runWindow(auto, t, 2000, 10).end;
    expect(auto.level).toBe('low');
  });

  it('Auto starts at the guessed level, a manual level beats it, and leaving manual goes back to it', () => {
    const auto = createAutoQuality({ ...opts, startLevel: 'low' });
    expect(auto.level).toBe('low');
    auto.setManual('fast');
    expect(auto.level).toBe('fast');
    auto.setManual(null);
    expect(auto.level).toBe('low');
  });
```

Ret også to eksisterende tests: i `'each level is no heavier than the one above it'` tilføjes `expect(cost('low')).toBeLessThanOrEqual(cost('fast'));`, og i `'player-facing names'` bliver listen `['Ultra', 'High', 'Normal', 'Fast', 'Low']`.

- [ ] **Step 2: Kør testene og se dem fejle**

Run: `npx vitest run tests/render/quality.test.js`
Expected: FAIL. `guessStartLevel` findes ikke, `renderSettings('low', …)` kaster, og Auto stopper på `fast`.

- [ ] **Step 3: Implementér i `src/render/quality.js`**

- Tilføj `low` og de nye felter som i Interfaces. `renderSettings` sender `bloom` og `skyK` videre.
- `ORDER = ['high', 'normal', 'fast', 'low']`, og Auto stopper ved det sidste trin i `ORDER` i stedet for ved `'fast'`.
- `createAutoQuality` tager `startLevel` (standard `'high'`). Både starten og `setManual(null)` bruger den.
- `guessStartLevel`: ukendte tal (`undefined`) tæller ikke med. Reglen (min, justeres efter vennernes tal):

```js
if (/\bCrOS\b/.test(userAgent)) return 'low';          // ChromeOS skriver "CrOS" i sin user agent
if (memoryGb <= 2) return 'low';
if (memoryGb <= 4 || cores <= 4) return 'fast';
return 'high';
```

- Opdater kommentaren øverst i filen med Low og grunden: Chromebooks, 75 % opløsning, og ingen MSAA, AO eller glød.

- [ ] **Step 4: Kør testene og se dem bestå**

Run: `npx vitest run tests/render/quality.test.js`
Expected: PASS (alle, også de gamle Ultra- og Auto-tests).

- [ ] **Step 5: Commit**

```bash
git add src/render/quality.js tests/render/quality.test.js
git commit -m "feat: grafikniveauet Low, Auto kan gå ned til Low og gætter et startniveau"
```

---

### Task 2: Mindre himle (script og filer)

**Files:**
- Create: `scripts/sky-sizes/hdr.js`, `scripts/sky-sizes/make.mjs`
- Create (genereret): `public/assets/hdri/kloofendal_48d_partly_cloudy_puresky_2k.hdr`, `…_1k.hdr`, `belfast_sunset_puresky_2k.hdr`, `…_1k.hdr`, `qwantani_night_puresky_1k.hdr`
- Test: `tests/scripts/sky-sizes.test.js`

**Interfaces:**
- Produces: `downscale(image, factor) → image` og `encodeHDR(image) → Uint8Array`, hvor `image = { width, height, data: Float32Array /* RGBA, lineært lys */ }`. Filnavnene ovenfor bruges i Opgave 3.

- [ ] **Step 1: Skriv de fejlende tests**

Testene afkoder med three.js' egen `HDRLoader`, så filerne beviseligt kan læses af spillet.

```js
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { encodeHDR, downscale } from '../../scripts/sky-sizes/hdr.js';

const decode = b => new HDRLoader().setDataType(THREE.FloatType).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
function image(width, height, rgb) {
  const data = new Float32Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    [data[i], data[i + 1], data[i + 2]] = rgb(x, y);
    data[i + 3] = 1;
  }
  return { width, height, data };
}
const VALUES = [0, 0.001, 0.5, 1, 7.25, 50, 3000];
const mixed = (x, y) => [VALUES[x % 7], VALUES[(x + y) % 7], VALUES[(x * 3 + y) % 7]];

describe('encodeHDR', () => {
  it('round-trips through three.js HDRLoader within RGBE precision (black stays black)', () => {
    for (const width of [32, 4]) {                        // 4 er for smal til run-length (kræver 8–32767)
      const src = image(width, 4, mixed);
      const out = decode(encodeHDR(src));
      expect([out.width, out.height]).toEqual([width, 4]);
      for (let p = 0; p < width * 4; p++) {
        const max = Math.max(src.data[p * 4], src.data[p * 4 + 1], src.data[p * 4 + 2]);
        for (let c = 0; c < 3; c++) expect(Math.abs(out.data[p * 4 + c] - src.data[p * 4 + c])).toBeLessThanOrEqual(max / 128);
      }
    }
  });

  it('compresses even rows with run-length encoding', () => {
    expect(encodeHDR(image(256, 4, () => [1, 0.5, 0.25])).length).toBeLessThan(400);   // fladt ville være 4.096 byte
  });
});

describe('downscale', () => {
  it('averages each factor × factor block', () => {
    const src = image(4, 2, x => [x, 10 * x, 0]);
    const out = downscale(src, 2);
    expect([out.width, out.height]).toEqual([2, 1]);
    expect([...out.data]).toEqual([0.5, 5, 0, 1, 2.5, 25, 0, 1]);
  });

  it('keeps the mean brightness, so the sky lights the scene the same', () => {
    const src = image(64, 32, (x, y) => [(x * 7 + y * 13) % 17, y, x]);
    const out = downscale(src, 4);
    const mean = img => img.data.reduce((s, v, i) => (i % 4 === 3 ? s : s + v), 0) / (img.width * img.height);
    expect(mean(out)).toBeCloseTo(mean(src), 5);
  });
});
```

- [ ] **Step 2: Kør testene og se dem fejle**

Run: `npx vitest run tests/scripts/sky-sizes.test.js`
Expected: FAIL med "Failed to load url ../../scripts/sky-sizes/hdr.js".

- [ ] **Step 3: Implementér `scripts/sky-sizes/hdr.js`**

- `downscale`: gennemsnit af hver `factor × factor`-blok i lineært lys, alfa = 1. Bredde og højde skal kunne deles med `factor`, ellers kastes en fejl.
- `encodeHDR`: hovedet er præcis `#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`, og hver pixel er standard RGBE (fælles eksponent via frexp; sort giver 0,0,0,0).
  - Ved bredde 8–32767 bruges Radiance' run-length pr. linje: først de fire byte `2, 2, width >> 8, width & 255`. Derefter kommer hver af de fire kanaler for sig som gentagelser (`128 + n`, værdi; n 3–127) og bogstavelige stykker (`n`, n byte; n 1–128).
  - Andre bredder skrives fladt.

- [ ] **Step 4: Kør testene og se dem bestå**

Run: `npx vitest run tests/scripts/sky-sizes.test.js`
Expected: PASS.

- [ ] **Step 5: Skriv `scripts/sky-sizes/make.mjs`**

- Uden argumenter læser den `public/assets/hdri/`. For hver fil `<navn>_<K>k.hdr` med K ≥ 2 skriver den `<navn>_2k.hdr` (hvis K > 2) og `<navn>_1k.hdr`, skaleret med `downscale` fra originalen.
- Den afkoder med `HDRLoader` (som i testen) og overskriver eksisterende udgaver.
- **Kontrol:** for hver ny fil sammenlignes `analyseHDR` (fra `src/render/hdr-analysis.js`) med originalens. Solretningen må højst afvige 1°, og horisontfarven højst 5 % pr. kanal. Ellers stopper scriptet med exit-kode 1 og siger hvilken fil.
- Den skriver én linje pr. fil med navn, størrelse i MB og afvigelsen.

- [ ] **Step 6: Lav filerne**

Run: `node scripts/sky-sizes/make.mjs && ls -la public/assets/hdri/`
Expected: exit 0 og fem nye filer. `_2k`-filerne er ca. en fjerdedel af deres 4k-original, og `_1k`-filerne ca. en sekstendedel (solnedgangen i 1k ca. 1–1,5 MB). Alle afvigelser ligger inden for grænserne.

- [ ] **Step 7: Commit**

```bash
git add scripts/sky-sizes tests/scripts/sky-sizes.test.js public/assets/hdri/*_2k.hdr public/assets/hdri/*_1k.hdr
git commit -m "feat: script, der laver himlene i 2k og 1k til Fast og Low"
```

---

### Task 3: Miljøet følger niveauet (himmel, glød, skygger) og main forbinder det

**Files:**
- Modify: `src/render/environment.js`, `src/main.js`
- Test: `tests/render/environment.test.js`

**Interfaces:**
- Consumes: `renderSettings(...).bloom`, `.skyK`, `QUALITY_LEVELS[level].skyK`, `guessStartLevel`, `createAutoQuality({ startLevel })` (Opgave 1). Filnavnene fra Opgave 2.
- Produces:
  - `TIMES[key].files = { 4: '…_4k.hdr', 2: '…_2k.hdr', 1: '…_1k.hdr' }` erstatter `file`. Natten har kun `{ 2, 1 }`, og studiet har ingen.
  - `pickSkyFile(files, skyK) → string`: den største udgave ≤ skyK, ellers den mindste.
  - `shadowTexel(mapSize) → number`: størrelsen af én skygge-pixel i meter (`SHADOW_HALF * 2 / mapSize`).
  - `bloomOn(timeCfg, allowed) → boolean`.
  - `createEnvironment(...)` får tre nye metoder:
    - `setSkySize(k)`: gemmer kun; bruges ved næste `set()`.
    - `setBloomAllowed(allowed)`: virker straks på det nuværende tidspunkt. Er intet tidspunkt sat endnu, huskes det bare til det første `set()`.
    - Getteren `skyFile`: den viste himmels filnavn, eller `null` for studiet.

- [ ] **Step 1: Skriv de fejlende tests** (tilføj til `tests/render/environment.test.js`)

```js
import { existsSync } from 'node:fs';
import { resizeShadowMap, TIMES, pickSkyFile, shadowTexel, bloomOn } from '../../src/render/environment.js';

describe('sky sizes', () => {
  it('picks the biggest sky the level allows', () => {
    const f = TIMES.day.files;
    expect(pickSkyFile(f, 4)).toBe(f[4]);
    expect(pickSkyFile(f, 2)).toBe(f[2]);
    expect(pickSkyFile(f, 1)).toBe(f[1]);
    expect(pickSkyFile(TIMES.night.files, 4)).toBe(TIMES.night.files[2]);   // natten findes kun op til 2k
  });

  it('every sky has a 1k version, and every listed file exists', () => {
    for (const [key, t] of Object.entries(TIMES)) {
      if (t.studio) continue;
      expect(t.files[1], key).toMatch(/_1k\.hdr$/);
      for (const f of Object.values(t.files)) expect(existsSync(`public/assets/hdri/${f}`), f).toBe(true);
    }
  });
});

describe('bloomOn', () => {
  it('glows only when the time of day wants it and the level allows it', () => {
    expect(bloomOn(TIMES.sunset, true)).toBe(true);
    expect(bloomOn(TIMES.sunset, false)).toBe(false);
    expect(bloomOn(TIMES.day, true)).toBe(false);
  });
});

describe('shadowTexel', () => {
  it('follows the shadow map in use, so shadows on Low (1024) do not crawl', () => {
    expect(shadowTexel(1024)).toBeCloseTo(50 / 1024);
    expect(shadowTexel(1024)).toBe(2 * shadowTexel(2048));
  });
});
```

- [ ] **Step 2: Kør testene og se dem fejle**

Run: `npx vitest run tests/render/environment.test.js`
Expected: FAIL. `pickSkyFile`, `shadowTexel` og `bloomOn` findes ikke, og `TIMES.day.files` er `undefined`.

- [ ] **Step 3: Implementér i `src/render/environment.js`**

- `TIMES` får `files` som i Interfaces. Funktionerne `pickSkyFile`, `shadowTexel` og `bloomOn` eksporteres.
- `load()` henter `pickSkyFile(cfg.files, skyK)`. Cachen har filnavnet som nøgle (studiet har `'studio'`), så et skift tilbage er gratis. *Mit valg:* gamle himle bliver i cachen. Det koster kun hukommelse, hvis en Chromebook-spiller selv vælger High og derefter Low igen.
- `set()` bruger stadig `request`-tælleren, så det nyeste skift vinder. Det sætter `bloom.enabled = bloomOn(cfg, bloomAllowed)` og husker `skyFile`.
- `placeSun()` bruger `shadowTexel(sun.shadow.mapSize.x)` i stedet for konstanten `SHADOW_MAP`.

- [ ] **Step 4: Kør testene og se dem bestå**

Run: `npx vitest run tests/render/environment.test.js`
Expected: PASS.

- [ ] **Step 5: Forbind det i `src/main.js`**

- Gættet: `createAutoQuality({ startLevel: guessStartLevel({ userAgent: navigator.userAgent, cores: navigator.hardwareConcurrency, memoryGb: navigator.deviceMemory }) })`.
- `applyLevel(level)` sætter både skyggekortet og `environment.setBloomAllowed(q.bloom)`. Den bruges også af Auto og skifter derfor **ikke** himmel.
- `applyQualitySetting()` kalder `environment.setSkySize(QUALITY_LEVELS[quality.level].skyK)`. Ved opstart sker det før den første `setTime`, så en Chromebook aldrig henter 4k-himlen.
- I `applySetting` kalder `'quality'` både `applyQualitySetting()` og `setTime(save.settings.time)`. Spillerens eget valg henter altså himlen i den nye størrelse. Det er gratis, hvis filen er den samme.
- `window.__game` er uændret (`environment` og `quality` er der allerede).

- [ ] **Step 6: Kør hele testsuiten**

Run: `npm test`
Expected: PASS (alle filer).

- [ ] **Step 7: Commit**

```bash
git add src/render/environment.js src/main.js tests/render/environment.test.js
git commit -m "feat: Low og Fast henter mindre himle, Low slukker gløden, og Chromebooks starter på Low"
```

---

### Task 4: Low i menuen med fordele og ulemper, og Low kan gemmes

**Files:**
- Modify: `src/ui/pause-menu.js`, `src/ui/ui.css`, `src/game/save.js`
- Test: `tests/ui/hud.test.js` (blokken `createPauseMenu`), `tests/game/save.test.js`

**Interfaces:**
- Produces:
  - `GROUPS`-indgangen for `quality` får `['low', 'Low']` efter Fast og et `hints`-objekt.
  - Rækken får et `<p class="menu-hint" data-hint="quality">`.
  - Plan 2b genbruger `hints`, når Car detail kommer til, og når Settings-panelet skilles ud.

Teksterne (præcis sådan; Low's er fra spec'en, de andre er mine):

| Valg | Tekst |
|---|---|
| auto | `Picks a level for this computer and steps down if the game stutters.` |
| ultra | `Sharpest picture, for strong PCs. Draws extra pixels, so it is heavy on laptops.` |
| high | `Full effects and smooth edges. Runs well on most newer laptops.` |
| normal | `Like High with lighter edge smoothing. A bit faster.` |
| fast | `No soft shadows, lower resolution and smaller skies. For older laptops.` |
| low | `For Chromebooks. Smoothest, but softer picture, no glow or soft shadows.` |

- [ ] **Step 1: Skriv de fejlende tests**

I `tests/ui/hud.test.js` bliver testen `'offers Ultra graphics between Auto and High'` til:

```js
  it('offers Ultra between Auto and High, and Low after Fast', () => {
    menu.open();
    const labels = [...root.querySelectorAll('[data-group="quality"] button')].map(b => b.textContent);
    expect(labels).toEqual(['Auto', 'Ultra', 'High', 'Normal', 'Fast', 'Low']);
    button('quality', 'Low').click();
    expect(changes).toEqual([{ quality: 'low' }]);
  });

  it('explains the chosen graphics level under the buttons', () => {
    const hint = () => root.querySelector('[data-hint="quality"]').textContent;
    expect(hint()).toBe('Picks a level for this computer and steps down if the game stutters.');
    button('quality', 'Low').click();
    expect(hint()).toBe('For Chromebooks. Smoothest, but softer picture, no glow or soft shadows.');
  });

  it('shows the saved level’s explanation straight away', () => {
    root.innerHTML = '';
    createPauseMenu(root, { ...settings, quality: 'low' }, () => {}, { paints: ['Red'] });
    expect(root.querySelector('[data-hint="quality"]').textContent).toMatch(/^For Chromebooks\./);
  });
```

I `tests/game/save.test.js`:

```js
  it('keeps Low graphics as a saved choice', () => {
    const s = fakeStorage();
    const data = defaultSave();
    data.settings.quality = 'low';
    saveGame(data, s);
    expect(loadSave(s).settings.quality).toBe('low');
  });
```

- [ ] **Step 2: Kør testene og se dem fejle**

Run: `npx vitest run tests/ui/hud.test.js tests/game/save.test.js`
Expected: FAIL. Der er ingen Low-knap og ingen `[data-hint="quality"]`, og `'low'` bliver til `'auto'` ved indlæsning.

- [ ] **Step 3: Implementér**

- `pause-menu.js`: en gruppe med `hints` får linjen under knapperne. Den viser `hints[current[key]]` og opdateres ved klik.
- `save.js`: `CHOICES.quality` får `'low'`.
- `ui.css`: `.menu-hint` står i rækkens anden kolonne under knapperne, med lille, dæmpet tekst (`var(--dim)`) og samme stil som resten af menuen.

- [ ] **Step 4: Kør testene og se dem bestå**

Run: `npx vitest run tests/ui/hud.test.js tests/game/save.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/pause-menu.js src/ui/ui.css src/game/save.js tests/ui/hud.test.js tests/game/save.test.js
git commit -m "feat: Low i Graphics-menuen med en linje om fordele og ulemper ved hvert niveau"
```

---

### Task 5: Tjek i browseren og udgivelse

**Files:** ingen nye. Fejl, der findes her, rettes i den opgave, der ejer koden: først en test, der fejler, og så rettelsen.

- [ ] **Step 1: Hele suiten og bygningen**

Run: `npm test && npm run build && ls dist/assets/hdri/`
Expected: alle tests består, og bygningen lykkes. `dist/assets/hdri/` indeholder både 4k-, 2k- og 1k-filerne.

- [ ] **Step 2: Start udviklingsserveren** (i baggrunden; stop den selv bagefter med dens proces-id)

Run: `npx vite --port 5181 --strictPort`
Expected: `Local: http://localhost:5181/`.

- [ ] **Step 3: En Chromebook-start** (Playwright-kontekst `claude-test`, tom gemning)

- Før siden indlæses, sættes `navigator.userAgent` til Chromebook-strengen fra Opgave 1 med `addInitScript`.
- Åbn siden og vent på bilen.

Expected:
- fps-måleren slutter med `Low (auto)`;
- netværket viser `belfast_sunset_puresky_1k.hdr` og **ingen** `_4k.hdr`;
- konsollen har ingen fejl.

Tag et skærmbillede og se selv efter, at himlen ikke er grim og blokket, at skyggerne er der, og at der ingen glød er.

- [ ] **Step 4: En almindelig start** (ny side i `claude-test`, uden ændret user agent, tom gemning)

Expected: `High (auto)` og `belfast_sunset_puresky_4k.hdr`, præcis som før del 2a.

- [ ] **Step 5: Valg i menuen**

- Esc → Graphics `Low`. Expected:
  - linjen under knapperne siger Low's tekst;
  - `__game.environment.skyFile` ender som `belfast_sunset_puresky_1k.hdr`;
  - måleren siger `Low`.
- Tryk så hurtigt `High`, `Low`, `High`, `Low` efter hinanden. Expected: efter et sekund er `skyFile` 1k-filen (det sidste valg), og himlen er synlig.
- Vælg til sidst `Auto` igen.

- [ ] **Step 6: Auto skruer ned under kørsel uden at hente en himmel**

- Start ved `High (auto)` (som i trin 4).
- Gør CPU'en 6× langsommere via CDP: `Emulation.setCPUThrottlingRate` med `rate: 6`.
- Kør med gas, og vent ca. 15 sekunder.

Expected:
- måleren går ned ad trinnene, gerne helt til `Low (auto)`;
- netværket viser **ingen** ny `.hdr`-anmodning efter starten;
- `skyFile` er stadig 4k-filen.

Slå langsomheden fra igen bagefter.

- [ ] **Step 7: Mål på Mac'en, og stop serveren**

- Læs fps-tallet på `High` og på `Low` i samme kørsel (til brugerens orientering; ikke en betingelse).
- Stop vite-processen, som blev startet i trin 2.

- [ ] **Step 8: Afslut grenen**

Brug superpowers:finishing-a-development-branch. Udgivelsen er merge til `main` og push, og GitHub Pages bygger selv. Brugeren bestemmer.

- [ ] **Step 9: Bed brugeren om Chromebook-tallet**

Bed brugeren få en ven til at åbne https://vuldebulde.github.io/drift-game/ på en Chromebook og aflæse fps-måleren. Den skal vise ca. 30 eller mere ved `Low (auto)`. Tallet afgør, om plan 2b skal skrue mere ned på Low.
