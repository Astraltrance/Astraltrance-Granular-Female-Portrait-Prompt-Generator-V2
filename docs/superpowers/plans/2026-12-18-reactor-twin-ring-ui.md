# Reactor // twin ring UI – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bygga Reactor // twin ring-UI:t som en ny statisk sida i repot `Astraltrance-Granular-Female-Portrait-Prompt-Generator-V2`, ovanpå oförändrad generator och data från V1.

**Architecture:** V1:s `data-loader.js`, `generator.js` och `data/` kopieras oförändrade och laddas som klassiska skript (de sätter `window.DataLoader` och `window.PromptGenerator`). Det nya UI:t är ES-moduler under `js/`. Rena moduler (tema, preferenser, logg, ekrar, räkning) testas i Node; DOM-flödet testas end-to-end med Playwright mot en liten lokal statisk server.

**Tech Stack:** HTML, CSS (custom properties), vanilla JS (ES modules), SVG. Tester: `node --test` + `playwright`-biblioteket (förinstallerad Chromium). Inga byggsteg, inga runtime-beroenden.

**Spec:** `docs/superpowers/specs/2026-12-18-reactor-twin-ring-ui-design.md` (i V1-repot; kopieras till V2 i Task 1).

## Global Constraints

- Allt arbete sker i V2-repot. V1-repot ändras inte.
- `generator.js`, `data-loader.js`, `data/*.json` kopieras byte-identiskt från V1 och ändras aldrig.
- `preferences`-objektet ska vara identiskt med V1:s `getPreferences()` för samma val, inklusive V1:s `convertToPercentage`-tabell (okända värden → 65).
- Referenslayout 1440×900 enligt specens §5.1; mittpunkt (720, 466); ringar r 352 (statisk, streckad), r 322 (medurs, 60 s/varv), r 298 (moturs, 45 s/varv).
- Generate-effekt: ringspinn 0.9 s, pulser 1 s (`stroke-dasharray 14 160`, dashoffset 174→0), skanning 1.1 s. Prompten visas innan/oberoende av effekten.
- `prefers-reduced-motion: reduce` → ingen rotation, inga pulser, ingen skanning.
- Teman: `auto, day, night, amber, red, green, blueprint, neon` med exakt palett från specens §6. `localStorage`-nyckel `reactor.theme`, standard `auto`.
- Logg: `localStorage`-nyckel `reactor.log`, högst 1000 poster, nyast först.
- Typsnitt: Orbitron (rubriker), Share Tech Mono (teknisk text), Rajdhani (brödtext).
- Kontrast: WCAG AA, 4.5:1 för text, 3:1 för reglagkanter och valt segment, i alla teman.
- Monologue-påskägget behålls med samma text och samma beteende (skriv 50 ms/tecken, glitcha bort 100 ms/tecken).

## Review Focus

1. **Trasig eller full `localStorage`** (korrupt JSON i `reactor.log`, `QuotaExceededError`, privat läge): sidan ska starta med tom logg och fortsätta generera; inget kastat fel. → Test i Task 3.
2. **Batch på 1000** med 1000 poster redan i loggen: loggen blir exakt 1000, de nya överst, UI:t låser sig inte och status visar förlopp. → Test i Task 8.
3. **Generate under pågående animation** (dubbelklick, Ctrl+Enter i snabb följd): varje klick ger en ny prompt och effekten startar om, ingen kö av animationer. → Test i Task 7.
4. **Data som inte laddar** (fetch av `data/*.json` misslyckas): status `FAULT`, GENERATE förblir inaktiv, sidan i övrigt användbar. → Test i Task 7.
5. **Tema Auto när OS byter dag/natt medan sidan är öppen**: temat byts direkt utan omladdning; ett manuellt val skrivs inte över. → Test i Task 2.

---

### Task 1: V2-repot och testriggen

**Files:**
- Create: `package.json`, `.gitignore`, `README.md`, `tests/helpers/server.mjs`, `tests/helpers/browser.mjs`, `tests/smoke.e2e.test.mjs`, `index.html` (skelett)
- Copy (byte-identiskt från V1): `generator.js`, `data-loader.js`, `data/` (alla 24 filer), `docs/superpowers/specs/2026-12-18-reactor-twin-ring-ui-design.md`, denna plan

**Interfaces:**
- Produces: `startServer(root: string) -> Promise<{url: string, close(): Promise<void>}>` (servar filer med rätt MIME för `.html .js .mjs .css .json .txt`). `openPage(url: string, opts?: {reducedMotion?: 'reduce'|'no-preference', colorScheme?: 'light'|'dark', viewport?: {width,height}}) -> Promise<{page, close()}>` (Playwright `chromium.launch()`, `require('playwright')`).
- Produces: `npm test` = `node --test tests/`.

- [ ] **Step 1:** Användaren skapar repot (`offer_new_repository` med namnet `Astraltrance-Granular-Female-Portrait-Prompt-Generator-V2`), sedan `add_repo` och klona det.
- [ ] **Step 2:** Kopiera filerna ovan och kontrollera: `diff -r <V1>/data data && cmp <V1>/generator.js generator.js && cmp <V1>/data-loader.js data-loader.js` → ingen utdata.
- [ ] **Step 3: Skriv smoke-testet** `tests/smoke.e2e.test.mjs`: `test('page boots and exposes generator classes')` – öppnar `/`, väntar på `load`, asserterar `typeof window.DataLoader === 'function'` och `typeof window.PromptGenerator === 'function'`, och att inga `pageerror` inträffat.
- [ ] **Step 4:** `npm test` → FAIL (index.html saknar skripttaggar).
- [ ] **Step 5:** Skriv `index.html`-skelett: `<!DOCTYPE html>`, `lang="sv"`, typsnittslänkar, `data-loader.js` och `generator.js` som klassiska skript, `<script type="module" src="js/app.js">` (tom fil).
- [ ] **Step 6:** `npm test` → PASS.
- [ ] **Step 7:** Commit `chore: scaffold V2 with unchanged generator, data and test harness`.

---

### Task 2: Teman

**Files:**
- Create: `js/theme.js`, `css/tokens.css`, `tests/theme.test.mjs`, `tests/theme.e2e.test.mjs`
- Modify: `index.html` (header med temaväljare)

**Interfaces:**
- Produces: `THEME_ORDER: string[]` = `['auto','day','night','amber','red','green','blueprint','neon']`; `THEME_NAMES: Record<string,string>`; `resolveTheme(choice: string, prefersDark: boolean) -> string` (`auto` → `night`/`day`; okänt → `amber`); `loadThemeChoice(storage) -> string` (standard `'auto'`, okänt värde → `'auto'`); `saveThemeChoice(storage, choice) -> void`; `initTheme(doc: Document, storage, matchMedia) -> {set(choice): void, current(): {choice, key}}` – sätter `document.documentElement.dataset.theme = key` och lyssnar på `change` från `(prefers-color-scheme: dark)` endast när valet är `auto`.
- Produces (CSS): per `[data-theme="<key>"]` variablerna `--bg --panel --seg --border --text --dim --acc --on --ring --grid` med specens §6-värden.

- [ ] **Step 1: Unit-tester** i `tests/theme.test.mjs`: `resolveTheme('auto', true) === 'night'`, `resolveTheme('auto', false) === 'day'`, `resolveTheme('blueprint', true) === 'blueprint'`, `resolveTheme('bogus', false) === 'amber'`; `loadThemeChoice` med tomt/okänt värde → `'auto'`; save→load ger samma val; `THEME_ORDER.length === 8`.
- [ ] **Step 2: E2E-tester** i `tests/theme.e2e.test.mjs`:
  - `colorScheme:'dark'` → `--bg` beräknat = `#0a0e15`; `'light'` → `#e8ecf1`.
  - Klick på Blueprint → `--acc` = `#ffffff`, `--bg` = `#0b3a6e`; efter `reload` är Blueprint kvar.
  - Review Focus 5: med Auto valt, `page.emulateMedia({colorScheme:'dark'})` efter laddning → `data-theme` blir `night` utan reload; med Amber valt ändras inget.
  - Kontrast: för varje tema beräkna kontrast `--text` mot `--panel` ≥ 4.5 och `--acc` mot `--panel` ≥ 3.
- [ ] **Step 3:** `npm test` → nya tester FAIL.
- [ ] **Step 4:** Implementera `js/theme.js`, `css/tokens.css` och temaväljaren (8 knappar, `aria-pressed`) i headern med ordmärket "REACTOR // twin ring". Justera en palettfärg bara om kontrasttestet faller, och notera ändringen i commit-meddelandet.
- [ ] **Step 5:** `npm test` → PASS.
- [ ] **Step 6:** Commit `feat: theme tokens, switcher and auto day/night`.

---

### Task 3: Logg

**Files:**
- Create: `js/log.js`, `tests/log.test.mjs`

**Interfaces:**
- Produces: `createLog(storage, {key = 'reactor.log', max = 1000} = {}) -> Log` där `Log` har `add(text: string, {batchId?: string} = {}) -> Entry`, `addMany(texts: string[], batchId: string) -> Entry[]`, `list() -> Entry[]` (nyast först), `get(id: string) -> Entry|undefined`, `lastBatch() -> Entry[]` (posterna med senaste postens `batchId`, i genereringsordning, tom om senaste posten saknar batchId), `clear() -> void`. `Entry = {id: string, text: string, ts: number, batchId: string|null}`.

- [ ] **Step 1: Tester** (med en minnes-`storage`-stub):
  - `add` → `list()[0].text` är senaste; `list().length` ökar med 1.
  - `addMany(['a','b','c'],'B1')` → `list()[0].text === 'c'`, `lastBatch().map(e=>e.text)` deep-equals `['a','b','c']`.
  - max: 1005 `add` → `list().length === 1000`, äldsta 5 borta.
  - Persistens: ny `createLog` med samma storage ger samma `list()`.
  - Review Focus 1: storage med `'{not json'` → `list()` är `[]`, inget kast; storage vars `setItem` kastar `QuotaExceededError` → `add` returnerar entry och `list()` innehåller den (minnet gäller).
- [ ] **Step 2:** `node --test tests/log.test.mjs` → FAIL.
- [ ] **Step 3:** Implementera `js/log.js`. `id` = `ts` + löpnummer som sträng.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat: persistent prompt log capped at 1000`.

---

### Task 4: Preferenser och räkning

**Files:**
- Create: `js/preferences.js`, `js/text.js`, `tests/preferences.test.mjs`, `tests/text.test.mjs`

**Interfaces:**
- Produces: `CONTROLS: Array<{module: 'A0'|'A1'|'A2'|'B1'|'B2', name: string, label: string, options: Array<{value: string, label: string}>, default: string, tooltip: string}>` – exakt namn, värden och standard enligt specens §8-tabell; `label`/`tooltip` från V1:s `index.html`. `convertToPercentage(value: string) -> number` (V1:s tabell exakt: simple/natural/muted/minimal 30, medium 65, dramatic/fantasy/vibrant/maximum 90, annat 65). `buildPreferences(values: Record<string,string>, semanticStack: boolean) -> object`.
- Produces: `countStats(text: string) -> {chars: number, words: number}` (V1-regeln: `trim()`, split på `/\s+/`, tom → 0 ord).

- [ ] **Step 1: Tester:**
  - Standardvärden ger exakt detta objekt (deep-equal, inga andra nycklar):
    ```js
    { fashionLogic:false, jewelryMode:'random', headwearMode:'random',
      embellishmentChance:65, hairEffectsChance:65, colorBoldnessChance:65,
      poseControl:'medium', outfitCompleteness:'complete', outfitDiversity:65,
      hairVariation:65, eyewearMode:'random', lightingMood:'bright', semanticStack:false }
    ```
  - `clothing-style: 'formal'`, `art-style: 'anime'`, `setting-type: 'urban'` → `clothingStyle:'formal'`, `artStyle:'anime'`, `settingType:'urban'`; värdet `'random'` ger ingen nyckel.
  - `embellishment:'dramatic'` → `embellishmentChance:90`; `color-boldness:'muted'` → 30; `fashion-logic:'on'` → `fashionLogic:true`.
  - V1-paritet: `hair-variation:'low'` och `'high'` → `hairVariation:65` (V1:s tabell saknar low/high).
  - `CONTROLS` har 15 poster; summan per modul A0 3, A1 2, A2 5, B1 3, B2 2.
  - `countStats('')` → `{chars:0, words:0}`; `countStats('  a  b\nc ')` → `{chars:9, words:3}`.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Implementera.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat: control model and V1-compatible preferences`.

---

### Task 5: Layout, moduler och CORE-nav (statiskt)

**Files:**
- Create: `css/layout.css`, `css/modules.css`, `js/render.js`, `tests/layout.e2e.test.mjs`
- Modify: `index.html`

**Interfaces:**
- Consumes: `CONTROLS` (Task 4), tema-CSS (Task 2).
- Produces: `renderModules(root: Element, controls) -> void` – en `<section class="module" data-module="A1">` per modul med kod, rubrik och avfasning; varje reglage som `<fieldset>` med `<input type="radio" name=… value=…>` stylade som segment (A0 som `<select id="clothing-style|art-style|setting-type">`). `readValues(root: Element) -> Record<string,string>`. DOM-id för navet: `#core`, `#prompt-output`, `#generate-btn`, `#copy-btn`, `#semantic-toggle` (`aria-pressed`), `#download-btn`, `#char-count`, `#word-count`, `#core-status`; presets `button[data-preset="fantasy|modern|vintage|natural"]`; batch `#batch-size` (1–1000, standard 10) och `#batch-run`; logg `#log-list`; statusrad `#statusbar`.

- [ ] **Step 1: E2E-tester** vid 1440×900:
  - Varje modul (A0, A1, A2, B1, B2, B3, P, batch) och `#core` ligger inom ±4 px av specens §5.1-koordinater; inga två av dem överlappar; `document.scrollingElement.scrollHeight <= 900`.
  - Varje radiogrupp har exakt ett `checked` = standard från `CONTROLS`.
  - `buildPreferences(readValues(root), false)` i sidan deep-equals standardobjektet från Task 4.
  - Tab når varje segmentgrupp; piltangent höger flyttar valet inom gruppen; fokuserat element har synlig `outline` (bredd > 0).
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Implementera layout (absolut positionering i en 1440×900-scen som skalas med `transform: scale()` till fönstret vid ≥ 1280 px), moduler med 14 px avfasning (`clip-path`) och accentflagga, oktagonformat nav, statusrad med texten `● SYS ONLINE · CORE IDLE · THEME <NAMN> · FLUX KREA · AURORA 1.0`. Tooltips via `title`.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat: reactor layout, segmented modules and core hub`.

---

### Task 6: Ringar och ekrar

**Files:**
- Create: `js/spokes.js`, `css/reactor.css`, `tests/spokes.test.mjs`, `tests/rings.e2e.test.mjs`
- Modify: `index.html` (SVG-lager under modulerna, `aria-hidden="true"`)

**Interfaces:**
- Produces: `spokeEnd(center: {x,y}, rect: {left,top,width,height}) -> {x,y}` – punkten på rektangelns kant närmast `center` (klampning). `computeSpokes(center, rects: Record<string,rect>) -> Record<string,{x1,y1,x2,y2}>`. `drawSpokes(svg: SVGElement, spokes, activeId: string|null) -> void` – en `<line data-spoke=id>` plus en `<line class="pulse" data-spoke=id>` per modul; aktiv eker får `stroke: var(--ring)` och bredd 3, övriga `var(--border)` och 1.5.

- [ ] **Step 1: Unit-tester:** center (720,466), rect `{left:32,top:84,width:400,height:150}` → `{x:432, y:234}`; rect till höger `{left:1008,top:290,width:400,height:140}` → `{x:1008, y:430}`; en rect som innehåller center → center.
- [ ] **Step 2: E2E-tester:** cirklar med r 352, 322, 298 finns, centrerade i (720,466); yttre ringen har `animation-duration` 60s och inre 45s med motsatt riktning (`animation-direction` eller negativ keyframe-vinkel); med `reducedMotion:'reduce'` är `animation-name` `none` på båda; ändra ett val i A2 → `line[data-spoke="A2"]` har stroke = `--ring`, övriga = `--border`.
- [ ] **Step 3:** → FAIL.
- [ ] **Step 4:** Implementera. Ekrarna räknas om från `getBoundingClientRect()` vid `resize` (i scenens koordinater).
- [ ] **Step 5:** → PASS.
- [ ] **Step 6:** Commit `feat: twin counter-rotating rings and live spokes`.

---

### Task 7: Generate-flödet, effekter och status

**Files:**
- Create: `js/fx.js`, `js/app.js` (ersätter tom fil), `tests/generate.e2e.test.mjs`

**Interfaces:**
- Consumes: alla tidigare tasks; `new window.DataLoader()`, `await loader.loadAllData()`, `new window.PromptGenerator(loader)`, `await gen.generatePrompt(prefs)`, `await gen.generateThemed(theme, overrides)`, `gen.transformPromptFormat(prompt, {semanticStack})`.
- Produces: `playGenerateFx(root: Element, {reducedMotion: boolean}) -> void` – växlar klasserna `fx-a`/`fx-b` på `#rings` (spinn 0.9 s), ekrarnas `.pulse` (1 s) och `#core .scan` (1.1 s); gör inget vid reducedMotion. Status (`#core-status` och statusraden) i ordningen `BOOT` → `IDLE` → `READY`, `FAULT` vid fel.

- [ ] **Step 1: E2E-tester:**
  - Före data: `#generate-btn` disabled och status `BOOT`; efter laddning `IDLE`, Copy och Download disabled.
  - Klick GENERATE → `#prompt-output` icke-tom, status `READY`, räkning = `countStats` av texten, Copy/Download enabled, loggen har 1 post.
  - Ctrl+Enter genererar också.
  - `#core-status` har `aria-live="polite"`; `#rings` och ekerlagret har `aria-hidden="true"`.
  - Semantic: växla → `#prompt-output` = `transformPromptFormat(prev, {semanticStack:true})` (jämför mot anrop i sidan), `aria-pressed="true"`.
  - Preset `natural` → `generateThemed` anropas med `{semanticStack:false, lightingMood:'bright'}`; preset `modern` utan `lightingMood` (spioneras via `window.PromptGenerator.prototype`).
  - Copy → `navigator.clipboard.readText()` = prompten (ge clipboard-behörighet i kontexten).
  - Download → `page.waitForEvent('download')`, filnamn `prompt-batch-YYYY-MM-DD.txt`, innehåll = prompten.
  - Review Focus 3: två klick inom 100 ms → två loggposter, `#rings` har exakt en av `fx-a`/`fx-b`.
  - Review Focus 4: `page.route('**/data/*.json', r => r.abort())` → status `FAULT`, GENERATE disabled, inga `pageerror`.
  - Effekt: efter klick har `#rings` klassen `fx-a` eller `fx-b` och `#prompt-output` var ifylld innan `animationend`; med `reducedMotion:'reduce'` sätts ingen fx-klass.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Implementera `js/fx.js` och `js/app.js` (init tema, rendera moduler, ekrar, logg, koppla knappar; preset `natural`/`fantasy` lägger `lightingMood:'bright'` i overrides som V1).
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat: generate flow with spin, spoke pulses and scan`.

---

### Task 8: Logg-panelen och batch

**Files:**
- Create: `tests/batch.e2e.test.mjs`
- Modify: `js/app.js`, `css/modules.css`

**Interfaces:**
- Consumes: `createLog` (Task 3), generate-flödet (Task 7).
- Produces: `runBatch(count: number) -> Promise<string[]>` i `app.js`; loggrad `<li data-id>` med tid (`HH:MM:SS`) och de första 80 tecknen.

- [ ] **Step 1: E2E-tester:**
  - `#batch-size` = 4, Run → loggen har 4 nya poster med samma `batchId`; navet visar den sista; status `READY`.
  - Download efter batch → filen innehåller de 4 prompterna i genereringsordning, separerade med `\n\n` (som V1).
  - Download efter en vanlig generering efter batchen → bara den prompten.
  - Klick på en loggpost → `#prompt-output` = postens text, räkningen uppdaterad.
  - Reload → loggen finns kvar.
  - `#batch-size` klampas till 1–1000 (0 → 1, 5000 → 1000).
  - Review Focus 2: förfyll `reactor.log` med 1000 poster, kör batch 1000 → loggen exakt 1000, alla från batchen; statusraden visade `BATCH n/1000` under körningen; ingen per-prompt-animation (fx-klassen växlar högst en gång).
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Implementera. Vid batch > 100: uppdatera statusraden var 25:e prompt och `await` en `requestAnimationFrame` emellan så sidan svarar.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat: log panel with restore and batch into log`.

---

### Task 9: Monologue

**Files:**
- Create: `js/monologue.js`, `tests/monologue.e2e.test.mjs`
- Modify: `index.html`, `css/modules.css`

**Interfaces:**
- Produces: `MONOLOGUE_TEXT: string` (V1-texten tecken för tecken, inklusive typografiska apostrofer och `..` på sista raden); `createMonologue(el: Element) -> {toggle(): void}` med V1:s beteende.

- [ ] **Step 1: E2E-test:** knappen "Monologue" finns; klick → efter 300 ms är `#monologue` en icke-tom början av texten; efter `MONOLOGUE_TEXT.length*50 + 500` ms är hela texten där; nytt klick → efter `length*100 + 500` ms tomt. Text och `<pre>` använder Share Tech Mono och `--acc`.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Flytta V1:s inline-skript till modulen oförändrat i logik; placera knappen i statusraden till höger, `<pre id="monologue">` som overlay ovanför statusraden.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit `feat: keep monologue easter egg, themed`.

---

### Task 10: Responsiv layout och publicering

**Files:**
- Create: `tests/responsive.e2e.test.mjs`
- Modify: `css/layout.css`, `README.md`

- [ ] **Step 1: E2E-tester:**
  - 1280×800: layouten skalad, inga överlapp, ingen horisontell scroll.
  - 1024×768: `#rings` och ekrar `display:none`; `#core` överst; modulerna i två kolumner; ingen horisontell scroll.
  - 390×844: en kolumn i ordningen core, A0, A1, A2, B1, B2, P, B3; alla segmentknappar ≥ 44 px höga.
  - Generate fungerar i alla tre storlekar.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Implementera brytpunkterna 1280 och 900 px enligt specens §11. README: vad V2 är, `npm test`, hur man kör lokalt, länk till spec.
- [ ] **Step 4:** `npm test` → hela sviten PASS.
- [ ] **Step 5:** Skärmdumpar (deviceScaleFactor 2) av Blueprint och Amber i 1440×900 jämförs visuellt med mockupens artboards TwinBlueprint och TwinAmber; avvikelser rättas eller listas.
- [ ] **Step 6:** Commit `feat: responsive breakpoints and README`.
- [ ] **Step 7:** Push grenen. GitHub Pages aktiveras av användaren i V2-repots inställningar.
