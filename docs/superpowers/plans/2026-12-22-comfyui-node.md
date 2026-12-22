# Aurora-nod för ComfyUI – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** En ComfyUI-nod som skapar Aurora-prompter med webbappens reglage och skickar texten vidare, utan kopiera och klistra in.

**Architecture:** Python deklarerar fälten, släpper igenom prompttexten och serverar den befintliga motorn. Ett tillägg i ComfyUI:s webbgränssnitt laddar motorn och skriver en ny prompt i nodens textfält före varje köat jobb. All logik ligger i en modul utan ComfyUI-beroenden; en tunn fil kopplar den till ComfyUI.

**Tech Stack:** Vanilla JS (ES-moduler), Python 3 (standardbibliotek plus ComfyUI:s egen aiohttp), `node --test`, `unittest`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-22-comfyui-node-design.md`

## Global Constraints

- Inga nya Python-paket, npm-paket eller byggsteg. Installation: klona till `ComfyUI/custom_nodes/` och starta om.
- `data-loader.js`, `data/` och `js/preferences.js` ändras inte. `generator.js` ändras bara enligt Task 1.
- Webbappens beteende och utseende ändras inte; alla befintliga test ska passera.
- Endast `comfyui/web` är `WEB_DIRECTORY`.
- Motorfiler serveras under `/aurora-prompter/`, från en fast lista.
- Nodens texter är på engelska. Klass-id `AuroraPortraitPrompter`, visningsnamn `Aurora Portrait Prompter`, kategori `Aurora`.
- `new_prompt` har valen `Every run` (standard) och `Keep`.
- Tom prompt i Python ger exakt `No prompt. Press Generate first.`

## Review Focus

1. **Fel MIME-typ på Windows** (registret kan ge `.js` typen `text/plain`): motorn ska ändå laddas, så typen sätts uttryckligen. → Task 2
2. **Klammer i handredigerad text** (`{red|blue}`): ska nå utgången oförändrad, inte tolkas som dynamisk prompt. → Task 2
3. **Run innan ordlistorna har laddats:** en gammal prompt får inte köras; användaren får ett meddelande. → Task 3
4. **Okänt reglagevärde i ett gammalt arbetsflöde:** motorn använder reglagets standardvärde och kraschar inte. → Task 3
5. **Knappen förskjuter sparade värden:** text och reglage ska vara rätt efter spara och öppna. → Task 4 och 5

## Avvikelse från specens skiss

Generate-knappen läggs **sist, under textrutan**. ComfyUI sparar fältvärden efter ordning, och en knapp mitt bland fälten riskerar att förskjuta dem.

---

### Task 1: Synkron generering i motorn

**Files:**
- Modify: `generator.js` (`generatePrompt`, rad 336–353)
- Create: `tests/helpers/engine.mjs`, `tests/generator-sync.test.mjs`

**Interfaces:**
- Produces: `PromptGenerator.prototype.generatePromptSync(preferences = {}) -> string`. Kräver laddad data.
- Produces: `createEngine() -> Promise<PromptGenerator>` i `tests/helpers/engine.mjs`: kör `data-loader.js` och `generator.js` via `node:vm` med `window` satt till kontexten, fyller `loader.data` från disk och sätter `loader.isLoaded = true`. Använd värdprocessens `Math`, så att test kan styra slumpen.

- [ ] **Step 1: Skriv testen**

```js
// seeded(n) är en liten deterministisk slumpgenerator (mulberry32) i testfilen
for (const artStyle of [undefined, 'photorealistic', 'anime', 'painting']) {
  for (const semanticStack of [false, true]) {
    test(`sync equals async: ${artStyle}, semantic ${semanticStack}`, async () => {
      const g = await createEngine();
      const prefs = { ...buildPreferences(defaultValues(), semanticStack), ...(artStyle && { artStyle }) };
      Math.random = seeded(7); const viaAsync = await g.generatePrompt({ ...prefs });
      Math.random = seeded(7); const viaSync = g.generatePromptSync({ ...prefs });
      assert.equal(typeof viaSync, 'string');
      assert.ok(viaSync.trim());
      assert.equal(viaSync, viaAsync);
    });
  }
}
test('every option of every control gives a prompt', /* varje val i CONTROLS, övriga standard, med och utan semantic: assert.ok(text.trim()) */);
```

Återställ `Math.random` i `afterEach`.

- [ ] **Step 2:** `node --test tests/generator-sync.test.mjs` → FAIL, `generatePromptSync is not a function`.
- [ ] **Step 3:** Flytta allt i `generatePrompt` efter `await this.ensureDataReady()` oförändrat till `generatePromptSync(preferences = {})`. `generatePrompt` väntar in datan och returnerar `this.generatePromptSync(preferences)`. Behåll filens BOM och radslut.
- [ ] **Step 4:** Samma kommando → PASS. `npm test` → alla passerar.
- [ ] **Step 5:** Commit `refactor: expose synchronous prompt generation`.

---

### Task 2: Python-noden och motorns adresser

**Files:**
- Create: `__init__.py`, `comfyui/__init__.py` (tom), `comfyui/node.py`, `comfyui/routes.py`, `tests/comfyui_node_test.py`, `tests/comfyui-controls.test.mjs`
- Modify: `package.json` (`test` kör även `python3 -m unittest tests/comfyui_node_test.py`), `.gitignore` (`__pycache__/`)

**Interfaces:**
- Consumes: `CONTROLS` från `js/preferences.js`.
- Produces: `AuroraPortraitPrompter` i `comfyui/node.py`, `RETURN_TYPES = ("STRING",)`, `RETURN_NAMES = ("text",)`, `FUNCTION = "run"`, `run(self, prompt, **controls) -> tuple[str]`.
- Produces: obligatoriska fält i ordning: de 15 reglagen, `semantic` (BOOLEAN, False, `label_on` `On`, `label_off` `Off`), `new_prompt`, `prompt`. Reglagens nycklar är `CONTROLS[].name` med `-` ersatt av `_`. Valen är `options[].label`.
- Produces: `engine_file(path: str) -> tuple[Path, str] | None` (fil och MIME-typ) och `register(routes) -> None` i `comfyui/routes.py`.

- [ ] **Step 1: Skriv Python-testen.** Modulerna laddas från fil med `importlib`, utan ComfyUI.

```python
def test_returns_text_unchanged(self):
    text = "  {red|blue} portrait,\nsoft light "
    self.assertEqual(Node().run(prompt=text, art_style="Random"), (text,))

def test_empty_prompt_stops(self):
    for text in ("", " \n"):
        with self.assertRaisesRegex(ValueError, r"^No prompt\. Press Generate first\.$"):
            Node().run(prompt=text)

def test_prompt_field(self):
    kind, opts = Node.INPUT_TYPES()["required"]["prompt"]
    self.assertEqual(kind, "STRING")
    self.assertTrue(opts["multiline"])
    self.assertIs(opts["dynamicPrompts"], False)

def test_engine_files(self):
    for name in ("generator.js", "data-loader.js", "js/preferences.js"):
        path, mime = engine_file(name)
        self.assertTrue(path.is_file()); self.assertEqual(mime, "text/javascript")
    self.assertEqual(engine_file("data/poses.json")[1], "application/json")

def test_other_files_refused(self):
    for name in ("js/app.js", "README.md", "../server.py", "data/../README.md", "data/none.json", ""):
        self.assertIsNone(engine_file(name))
```

- [ ] **Step 2: Skriv `tests/comfyui-controls.test.mjs`.** Hämta `INPUT_TYPES()` som JSON via `python3`. Jämför med `CONTROLS`: nycklar och ordning, val (`label`), standardvärde (standardvalets `label`) och tooltip. Tooltip är en rad `Label: tip` per val som har `tip`, sammanfogade med `\n`; utan tips saknas nyckeln. Kontrollera också att reglagen, `semantic` och `new_prompt` har `socketless: true`, och att de tre sista fälten är `semantic`, `new_prompt`, `prompt`.
- [ ] **Step 3:** Kör båda testfilerna → FAIL, modulerna saknas.
- [ ] **Step 4: Implementera `comfyui/node.py`** med `SEARCH_ALIASES = ["aurora", "prompt", "portrait"]`.
- [ ] **Step 5: Implementera `comfyui/routes.py`.** Fast lista: de tre JS-filerna plus de `data/*.json` som finns på disk. `register` lägger till `GET /aurora-prompter/{path:.+}`; okänd fil ger 404, känd fil får uttrycklig MIME-typ och `Cache-Control: no-cache`. Importera `aiohttp.web` inne i `register`, så att testen inte kräver aiohttp.
- [ ] **Step 6: Implementera `__init__.py`:** `NODE_CLASS_MAPPINGS`, `NODE_DISPLAY_NAME_MAPPINGS`, `WEB_DIRECTORY = "./comfyui/web"` och `register(PromptServer.instance.routes)`. Relativa importer, eftersom klonens mappnamn innehåller bindestreck.
- [ ] **Step 7:** `npm test` → alla passerar.
- [ ] **Step 8:** Commit `feat: add ComfyUI node and engine routes`.

---

### Task 3: Nodens logik

**Files:**
- Create: `comfyui/web/aurora-core.js`, `tests/comfyui-core.test.mjs`

**Interfaces:**
- Consumes: `generatePromptSync`, `CONTROLS`, `buildPreferences`.
- Produces (inga sidoeffekter vid import):
  - `loadEngine(baseUrl: string, importModule = (u) => import(u)) -> Promise<Engine>`
  - `Engine = { controls: Control[], generate(fields: Record<string, unknown>): string }`, där `fields` har Python-fältens nycklar
  - `createEngineState(promise) -> { status: 'loading'|'ready'|'failed', engine: Engine|null, done: Promise<void> }`; `done` avvisas aldrig
  - `attachAurora(node, state, notify: (message: string) => void) -> void`

- [ ] **Step 1: Skriv testen** med en låtsasnod: `{ mode: 0, inputs: [], widgets: [{name, value}], addWidget(type, name, value, callback, options) }`.

| Test | Assertion |
|---|---|
| `Every run makes a new prompt per queued job` | Tre `beforeQueued()` ger tre motoranrop, och texten är ny direkt när anropet återvänder |
| `Keep leaves the text alone` | Handskriven text är oförändrad, noll motoranrop |
| `Generate works in both modes` | Texten byts med `Every run` och med `Keep` |
| `muted and bypassed nodes are skipped` | `mode` 2 och 4: noll anrop |
| `connected prompt is skipped` | `inputs: [{ widget: { name: 'prompt' }, link: 5 }]`: noll anrop |
| `queueing while loading clears the text` | Text `''`, `notify` fick `Prompt data is still loading. Try again in a moment.` |
| `failed engine clears the text and disables Generate` | Knappens `disabled === true`, köning ger `''` och `Prompt engine failed to load. Restart ComfyUI and reload the page.` |
| `Generate error keeps the text` | Motorn kastar: texten oförändrad, `notify` fick `Could not create a prompt. Try again.` |
| `queue error clears the text` | Motorn kastar: text `''`, samma meddelande |
| `Keep is unaffected by a failed engine` | Texten oförändrad vid köning |
| `labels map to preferences` | `lighting_mood: 'Daylight'`, `semantic: true` ger `lightingMood: 'bright'`, `semanticStack: true` |
| `unknown label uses the default` | `pose: 'Gone'` ger `poseControl: 'medium'` |
| `two nodes are independent` | Köning av den ena ändrar inte den andra |
| `loadEngine rejects when one data file is missing` | 404 för `poses.json` avvisar löftet |
| `loadEngine fetches from baseUrl` | Alla hämtningar börjar med `<baseUrl>/` |

- [ ] **Step 2:** `node --test tests/comfyui-core.test.mjs` → FAIL, modulen saknas.
- [ ] **Step 3: Implementera `loadEngine`.** Importera de tre filerna från `baseUrl`. Underklassa `window.DataLoader` och ersätt `_loadFile(filename)` med en som hämtar `${baseUrl}/data/${filename}` och **kastar** vid fel eller tomt objekt; originalet sväljer felen. En `PromptGenerator` delas av alla noder.
- [ ] **Step 4: Implementera `createEngineState` och `attachAurora`.** `beforeQueued` sätts på `prompt`-widgeten och är helt synkron. Knappen läggs sist: `addWidget('button', 'Generate', null, callback, { serialize: false })`, och får även `serialize = false` på själva widgeten. Reglagens `label` sätts från `CONTROLS` när motorn är klar; `semantic` får `Semantic`, `new_prompt` får `New prompt`. Vid klick under laddning: invänta `state.done` och generera sedan.
- [ ] **Step 5:** Samma kommando → PASS.
- [ ] **Step 6:** Commit `feat: add ComfyUI prompt logic`.

---

### Task 4: Koppling till ComfyUI:s webbgränssnitt

**Files:**
- Create: `comfyui/web/aurora.js`, `tests/helpers/comfy-stub/` (sida, `scripts/app.js`, `scripts/api.js`), `tests/comfyui-extension.e2e.test.mjs`

**Interfaces:**
- Consumes: allt från Task 3; `app` från `../../scripts/app.js`, `api` från `../../scripts/api.js`.
- Produces: tillägget `aurora.portrait-prompter`.

- [ ] **Step 1: Skriv testet i Chromium.** En testserver efterliknar ComfyUI:s adresser: `/scripts/*` från stubben, `/extensions/test/*` från `comfyui/web`, `/api/aurora-prompter/*` från repots filer. Stubben registrerar tillägget, skapar noden och kör köns ordning: `beforeQueued` på alla widgetar, sedan avläsning av värdena.

```js
test('five queued jobs carry five different prompts', /* new Set(queued.map(j => j.prompt)).size === 5, inga pageerror */);
test('Keep queues the edited text five times', /* alla fem === 'my own text' */);
test('saved values survive reload with the button present', /* serialisera och återställ; alla fält lika, Generate finns inte bland värdena */);
test('data failure shows one error', /* 500 för poses.json: exakt ett meddelande vid laddning, Generate avstängd */);
test('other nodes are left alone', /* comfyClass 'KSampler': inga nya widgetar */);
```

- [ ] **Step 2:** `node --test tests/comfyui-extension.e2e.test.mjs` → FAIL, `aurora.js` saknas.
- [ ] **Step 3: Implementera `aurora.js`.** Starta `loadEngine(api.apiURL('/aurora-prompter'))` när modulen laddas. Anropa `attachAurora` i `nodeCreated(node)` när `node.comfyClass === 'AuroraPortraitPrompter'`. `notify` använder `app.extensionManager.toast.add({ severity: 'error', summary: 'Aurora Portrait Prompter', detail: message, life: 8000 })`. Ett laddningsfel meddelas en gång, inte per nod.
- [ ] **Step 4:** Samma kommando → PASS. `npm test` → alla passerar.
- [ ] **Step 5:** Commit `feat: connect Aurora node to the ComfyUI interface`.

---

### Task 5: Riktig ComfyUI och README

**Files:**
- Modify: `README.md`, specens §9

- [ ] **Step 1:** Installera senaste ComfyUI i scratchpad, med PyTorch för CPU, och länka repot till `custom_nodes/`. Starta med `python main.py --cpu`. Loggen ska inte visa importfel för noden. Går det inte att hämta ComfyUI: stanna, rapportera det och be användaren göra stegen nedan på sin dator. Påstå inte att de är gjorda.
- [ ] **Step 2:** Kör med Playwright i **både** den klassiska vyn och Nodes 2.0. Koppla noden till `PreviewAny`; ingen bildmodell behövs.

| Kontroll | Förväntat |
|---|---|
| Sök på "Aurora" | Noden hittas, har 15 reglage med samma namn som appen, och får plats |
| Köa 5 med `Every run` | Fem olika texter i `/history`; den sista är den som syns i rutan |
| Redigera texten, `Keep`, köa 5 | Samma redigerade text i alla jobb |
| Spara och öppna arbetsflödet | Text och reglage är desamma |
| Töm texten, `Keep`, Run | Stoppas med `No prompt. Press Generate first.` |
| Noden i en subgraph, köa 2 | Två olika texter |
| Bypass på noden | Ingen ny text skapas |
| Skicka det sparade API-formatet till `/prompt` | Den sparade texten används |

- [ ] **Step 3:** Rätta det som avviker, med ett test som först visar felet. Upprepa Step 2.
- [ ] **Step 4:** Skriv README-avsnittet **Use it in ComfyUI**: `git clone` till `custom_nodes`, omstart, koppling till CLIP Text Encode, `Every run` och `Keep`, uppdatering med `git pull`, och att nya prompter kräver öppen webbläsare. Ange den version som testades som testad, inte som lägsta version. Lägg till Python 3 i testkraven och en skärmbild av noden i `docs/screenshots/comfyui-node.png`.
- [ ] **Step 5:** Uppdatera specens §9 med resultatet och version, och ändra §3 så att knappen ligger under textrutan.
- [ ] **Step 6:** `npm test` → alla passerar. Commit `docs: add ComfyUI instructions`. Pusha grenen.
