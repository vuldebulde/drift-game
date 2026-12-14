# Polering af grafikniveauerne: byggeplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Mål:** Low og Fast får kantudjævning (FXAA), Low får et pixelloft i stedet for faste 75 %, fps-måleren kan læses mod alle himle, Graphics-knapperne står på én linje, og to udskudte fund fra 2a rettes.

**Arkitektur:** Niveauernes tal står i `src/render/quality.js` (ren logik), og renderer og miljø følger dem. FXAA er en `ShaderPass` efter `OutputPass` i composeren. Pixelloftet regnes i `renderSettings`, som allerede får vinduets størrelse. Miljøets cache gemmer løfter i stedet for færdige himle.

**Tech stack:** three@0.187.0, vite@8.4.2, vitest@5.1.2 (jsdom til UI-tests), Node 26.

**Spec:** [`docs/specs/2026-12-14-polering-grafik-design.md`](../specs/2026-12-14-polering-grafik-design.md).

**Gren:** `polish-grafik`, lavet fra `main` (19a2d08).

## Globale krav

- Al tekst i spillet er på **engelsk**. Kode-kommentarer må være på dansk.
- `src/render/quality.js` og `src/game/save.js` må ikke importere three.js (ren logik).
- Ultra, High og Normal ændres ikke.
- Browser-tjek sker kun i den isolerede Playwright-kontekst `claude-test`. Brugerens egen gemning i deres Chrome-profil må aldrig røres.
- Commits som `vuldebulde <253106552+vuldebulde@users.noreply.github.com>`. Beskeden slutter med `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Aldrig force-push. Merge til `main` og push (= udgivelse) kun efter brugerens ja.

## Review Focus

1. **Skift mellem et niveau med og uden FXAA:** OutputPass skal tegne direkte på skærmen, når FXAA er slået fra, og ellers i en buffer. Ingen sort skærm og intet dobbelt-sRGB (for lyst billede) efter High → Low → High.
2. **FXAA's opløsning efter ændring af vinduets størrelse og niveauskift:** uniformen skal følge det aktuelle pixelforhold, ellers bliver kanterne slørede eller ikke glattet.
3. **Pixelloftet på ekstreme skærme:** et vindue mindre end loftet må aldrig tegne over skærmens egne pixels, og en 4K-skærm må aldrig gå under 50 %.
4. **Hurtige tidspunktskift med den nye promise-cache:** det sidste valg skal stadig vinde (`request`-tælleren), og en fejlet hentning må ikke blive i cachen.
5. **Glød før første himmel:** Low må ikke gløde, mens himlen hentes, og High skal gløde, når den kommer.

---

### Task 1: Low's pixelloft og FXAA-flag i niveauerne

**Filer:**
- Ændr: `src/render/quality.js` (QUALITY_LEVELS, renderSettings, kommentaren øverst)
- Test: `tests/render/quality.test.js`

**Interfaces:**
- Producerer: `renderSettings(levelKey, deviceDpr, view)` giver også `fxaa: boolean`. Low: `QUALITY_LEVELS.low.pixelBudget === 0.8e6`, `minRatio === 0.5`, ingen `dpr`.

- [ ] **Trin 1: Skriv de fejlende tests** (erstat Low's 75 %-test)

```js
it('keeps Low under 0.8 million pixels: sharper on a small Chromebook screen, lighter on a big one', () => {
  expect(renderSettings('low', 1, { width: 1366, height: 768 }).pixelRatio).toBe(0.87);
  expect(renderSettings('low', 1, { width: 1920, height: 1080 }).pixelRatio).toBe(0.62);
  expect(renderSettings('low', 2, { width: 1440, height: 900 }).pixelRatio).toBe(0.78);
  for (const [w, h, dpr] of [[1366, 768, 1], [1920, 1080, 1], [1440, 900, 2], [1280, 720, 1.25]]) {
    const r = renderSettings('low', dpr, { width: w, height: h }).pixelRatio;
    expect(w * h * r * r).toBeLessThanOrEqual(0.8e6);
  }
});
it('never draws Low above the screen\'s own pixels, nor below half resolution', () => {
  expect(renderSettings('low', 1, { width: 800, height: 600 }).pixelRatio).toBe(1);
  expect(renderSettings('low', 1, { width: 3840, height: 2160 }).pixelRatio).toBe(0.5);
});
it('smooths edges with FXAA on Fast and Low only', () => {
  for (const k of ['fast', 'low']) expect(renderSettings(k, 1, { width: 1366, height: 768 }).fxaa).toBe(true);
  for (const k of ['ultra', 'high', 'normal']) expect(renderSettings(k, 1, { width: 1366, height: 768 }).fxaa).toBe(false);
});
```

Low's øvrige værdier testes stadig: `{ samples: 0, ao: false, bloom: false, shadowMapSize: 1024, skyK: 1 }`.

- [ ] **Trin 2:** `npx vitest run tests/render/quality.test.js` → FAIL (pixelRatio 0.75, fxaa undefined).
- [ ] **Trin 3:** Implementér. Low: `{ name: 'Low', pixelBudget: 0.8e6, minRatio: 0.5, samples: 0, ... }`. Pixelforhold = `min(deviceDpr, max(minRatio, floor(√(budget / (w × h)) × 100) / 100))`; uden `view` regnes med forholdet 1. Alle niveauer får `fxaa`.
- [ ] **Trin 4:** Samme kommando → PASS, inklusive "each level is no heavier than the one above it".
- [ ] **Trin 5:** Commit `feat: Low tegner højst 0,8 mio. pixels, og Fast og Low får kantudjævning (FXAA)`.

### Task 2: FXAA-trinnet i rendereren

**Filer:**
- Ændr: `src/render/renderer.js`

**Interfaces:**
- Forbruger: `renderSettings(...).fxaa` og `.pixelRatio` fra Task 1.
- Producerer: `createRenderer()` giver også `fxaa` (passet) tilbage, så browser-tjek kan se det.

- [ ] **Trin 1:** Tilføj `ShaderPass(FXAAShader)` efter `OutputPass`. I `applyQuality`: `fxaa.enabled = q.fxaa` og `fxaa.material.uniforms.resolution.value.set(1 / (w() * q.pixelRatio), 1 / (h() * q.pixelRatio))`. Rendereren har ingen enhedstest (WebGL), så tjekket er i browseren.
- [ ] **Trin 2: Browser-tjek** i `claude-test`, 1366×768:
  - Low: `fxaa.enabled === true`, pixelforhold 0,87, lærredet 1188×668. Skærmbillede af bilen: ingen hvide prikker langs kanterne.
  - High: `fxaa.enabled === false`, billedet er identisk med før (ingen dobbelt-sRGB).
  - High → Low → High i menuen: ingen sort skærm, ingen fejl i konsollen.
  - Resize til 1920×1080 på Low: pixelforhold 0,62, FXAA's opløsning følger.
- [ ] **Trin 3:** `npm test` → alt består. Commit `feat: FXAA-trinnet efter billedets farver, slået til af grafikniveauet`.

### Task 3: Glød og himmelhentning i miljøet

**Filer:**
- Ændr: `src/render/environment.js` (`load`, `setBloomAllowed`)
- Test: `tests/render/environment.test.js` (`fakeEnvironment` får `failures`: så mange hentninger fejler først)

- [ ] **Trin 1: Skriv de fejlende tests**

```js
it('turns the glow off on Low straight away, before the first sky has arrived', () => {
  const { env, bloom } = fakeEnvironment(() => 1);
  env.setBloomAllowed(false);
  expect(bloom.enabled).toBe(false);
});
it('fetches a sky once when it is asked for again before it has arrived', async () => {
  const { env, urls } = fakeEnvironment(() => 4);
  await Promise.all([env.set('day'), env.set('sunset'), env.set('day')]);
  expect(urls.filter(u => u.startsWith('kloofendal'))).toHaveLength(1);
  expect(env.current).toBe('day');
});
it('tries a sky again after it failed to load', async () => {
  const { env, urls } = fakeEnvironment(() => 1, { failures: 1 });
  await expect(env.set('sunset')).rejects.toThrow('offline');
  await env.set('sunset');
  expect(urls).toHaveLength(2);
  expect(env.current).toBe('sunset');
});
```

Den sidste test består allerede (i dag gemmes en fejl aldrig); den vogter den nye promise-cache.

- [ ] **Trin 2:** `npx vitest run tests/render/environment.test.js` → de to første FAIL.
- [ ] **Trin 3:** `setBloomAllowed`: uden et tidspunkt endnu gælder `bloom.enabled = bloomAllowed`. `load`: gem løftet i `cache[id]`; ved fejl slettes det igen, og fejlen sendes videre.
- [ ] **Trin 4:** Samme kommando → PASS. `npm test` → alt består.
- [ ] **Trin 5:** Commit `fix: ingen glød på Low før himlen, og en himmel hentes kun én gang ad gangen`.

### Task 4: Fps-boksen og Graphics på én linje

**Filer:**
- Ændr: `src/ui/ui.css` (`.fps`, `.menu-panel`)

CSS indlæses ikke i jsdom, så tjekket er i browseren.

- [ ] **Trin 1:** `.fps` får `padding: 4px 9px; border-radius: 8px; background: var(--glass); color: rgba(255, 255, 255, 0.85); font-size: 12px;`. `.menu-panel` får `width: min(600px, calc(100vw - 48px))` (seks knapper kræver 400 px; rækken har 350 i dag).
- [ ] **Trin 2: Browser-tjek** ved 1366×768: alle seks Graphics-knapper har samme `offsetTop`, panelet passer stadig på skærmen, og fps-måleren kan læses mod solnedgangshimlen (skærmbillede).
- [ ] **Trin 3:** Commit `style: fps-måleren i en mørk boks, og Graphics-knapperne på én linje`.

### Task 5: Samlet tjek

- [ ] `npm test` og `npm run build` → grønne.
- [ ] Alle fem niveauer ved 1366×768 på solnedgang: skærmbilleder af bilen, ingen fejl i konsollen.
- [ ] Chromebook-efterligning (CrOS user agent): "Low (auto)", 1k-himmel, FXAA til, ingen glød fra første billede.
- [ ] Mali-efterligning (uden `OES_texture_float_linear`): himlen er ikke sort.
