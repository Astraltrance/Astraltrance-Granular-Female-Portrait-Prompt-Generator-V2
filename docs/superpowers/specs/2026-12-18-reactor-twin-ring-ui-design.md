# Designdokument: Reactor // twin ring – nytt UI för Female Prompt Generator

**Datum:** 2026-12-18
**Status:** Beslut fattade 2026-12-18 (se §12)
**Mockup:** https://claude.ai/artifact/Kw3BwncN38WpwD6yzDGwA2 (artboards *TwinBlueprint* och *TwinAmber*, interaktiva)
**Gäller:** UI-lagret i Female Prompt Generator (Flux Krea), "Aurora Baseline" 1.0.0

---

## 1. Syfte och varför

Dagens sida är en lång kolumn: tre listval, fyra grupper med kreativa reglage, knappar och sist promptrutan. Man arbetar sig nedåt och ändrar en del varje gång, men inte allt. Det kostar scrollning, och prompten (själva resultatet) hamnar längst ner, långt från reglagen som påverkar den.

Det nya UI:t samlar allt på en skärm. Prompten blir ett centralt nav (CORE), och valgrupperna sitter runt det, grafiskt kopplade med ekrar. Uttrycket är sci-fi och tekniskt, med distinkta detaljer: avfasade hörn, modulkoder, statusrad och två roterande ringar runt navet.

## 2. Mål, icke-mål och anti-mål

**Mål**
- Alla reglage och prompten syns samtidigt på en vanlig skärm (1440×900) utan scroll.
- Prompten är visuellt och fysiskt i centrum; kopplingen mellan en grupp och prompten syns.
- Snabbare att ändra "lite i taget": segmentknappar med ett klick per val, inga dolda menyer för kreativa reglage.
- Färgtema som följer datorns dag/natt (Auto), plus kontrastteman.
- En tydlig, kort händelse vid Generate som ger känsla utan att fördröja.

**Icke-mål**
- Ingen ändring av generatorns logik, data eller promptformat.
- Inga nya reglage eller nya preferenser.
- Ingen mobil-först-design i den här versionen (se §11).

**Anti-mål (ska inte hända)**
- Animationer som blockerar eller fördröjer att prompten visas eller kan kopieras.
- Dekor som sänker läsbarheten av prompttexten eller kontrasten på reglagen.
- Användningsmätare (gauge) per modul. Den prövades och valdes bort.

## 3. Begränsningar

- **Bygget görs i ett separat repo**, `Astraltrance-Granular-Female-Portrait-Prompt-Generator-V2`, inte i det här. Det här repot ändras inte; det här dokumentet är det enda som läggs till här.
- Befintliga `generator.js`, `data-loader.js` och `data/*.json` återanvänds oförändrade. UI-lagret (`index.html`, `ui.js`, `css/style.css`) ersätts.
- Statisk sida som i dag (GitHub Pages), inget byggsteg krävs.
- Typsnitt: Orbitron, Share Tech Mono, Rajdhani (Google Fonts eller lokalt i det nya repot).

## 4. Alternativ som prövades

Arbetet gick i fem rundor på designcanvasen:

1. **Grundförslag:** Mixerpanel A, B och C. A (segmentknappar i täta grupper) gick vidare.
2. **Nav i mitten:** Circuit (Prompt Core), NodeGraph, Reactor. Reactor och Circuit gick vidare.
3. **Fler varianter:** Cockpit, Orbit, Patch. Orbit gick vidare. Rangordning: 1. Reactor (amber + Day), 2. Prompt Core (amber), 3. Orbit (amber).
4. **Reactor-varianter:** Hex, Twin ring, Gauge, med nya teman Blueprint och Neon.
5. **Valt:** *Reactor // twin ring* i Blueprint och Amber, med ringar åt varsitt håll, Orbits pulseffekt vid Generate, utan gauge.

## 5. Valt koncept: Reactor // twin ring

### 5.1 Layout (referens 1440×900)

| Zon | Position (x, y, bredd) | Innehåll |
|---|---|---|
| Header | 0, 0, full, höjd 60 | Ordmärke "REACTOR // twin ring", temaväljare (8 val) |
| A1 Appearance | 32, 84, 400 | Hair Variation, Hair Effects |
| A2 Outfit & fabric | 32, 250, 400 | Embellishments, Fashion Logic, Color Boldness, Outfit Diversity, Outfit Completeness |
| A0 Base | 32, 570, 400 | Tre listval: Clothing style, Art style, Setting |
| P Presets | 480, 72, 480 | Fantasy, Modern, Vintage, Natural |
| CORE (nav) | 500, 186, 440×560 | Se 5.2 |
| B1 Accessories | 1008, 84, 400 | Jewelry, Headwear, Eyewear |
| B2 Scene | 1008, 290, 400 | Pose, Lighting Mood |
| B3 Log | 1008, 450, 400 | Senaste prompter; klick återställer en |
| Batch-rad | 480, 790, 480 | Antal + "Run ×N" |
| Statusrad | botten, full | `● SYS ONLINE · CORE IDLE · THEME … · FLUX KREA · AURORA 1.0` |

Bakgrund: rutnät med 32 px rutor i temats `grid`-färg.

### 5.2 CORE-navet

- Oktagonform (clip-path med avfasade hörn), 440×560.
- Överst: status `IDLE` / `READY`, tecken- och ordräkning.
- Promptrutan (höjd ca 340 px), skrivbar som i dag.
- Knappar: **GENERATE** (primär), **Copy**, **Semantic: on/off** (växel), **Download .txt**.
- Skanningslinje som sveper nedåt vid Generate (se §7).

### 5.3 Ringar och ekrar

- Mittpunkt (720, 466).
- Streckad yttre cirkel, r 352, statisk.
- **Yttre ring**, r 322, streck 4 px, mönster `30 14`, opacitet 0.75, i temats `ring`-färg. Roterar långsamt **medurs** (60 s per varv).
- **Inre ring**, r 298, streck 8 px, mönster `2 10`, opacitet 0.55, i temats `acc`-färg. Roterar långsamt **moturs** (45 s per varv).
- **Ekrar** från mitten till varje modul. Ekern till den modul som ändrades senast lyser i `ring`-färgen; övriga i `border`.

### 5.4 Moduler

- Avfasade hörn (14 px) med en triangelflagga i accentfärg i ett hörn.
- Modulkod (A0, A1, A2, B1, B2, B3, P) i Share Tech Mono bredvid rubriken.
- Varje reglage är en **segmentknapp**: en rad med 2–3 segment, det valda fylls med `acc` och text i `on`.
- Tooltiptexterna från dagens `data-tooltip` behålls (som `title` eller egen tooltip).

## 6. Teman

Temaväljaren i headern har åtta val. **Auto** följer `prefers-color-scheme` (Day eller Night) och lyssnar på ändringar live. Valet sparas i `localStorage`.

| Tema | bg | panel | seg | border | text | dim | acc | on | ring | grid |
|---|---|---|---|---|---|---|---|---|---|---|
| Day | #e8ecf1 | #ffffff | #e4e9ef | #b4bfcc | #0f1722 | #4c5866 | #0b5fbf | #ffffff | #0b5fbf | rgba(15,23,34,.07) |
| Night | #0a0e15 | #111824 | #0b111a | #2c394c | #dfe7f1 | #8d9cae | #58c4ff | #04121c | #58c4ff | rgba(120,160,210,.08) |
| Amber | #090805 | #14120a | #0c0b06 | #4d4521 | #f5edd3 | #b6ab88 | #ffc21a | #1a1400 | #ffc21a | rgba(255,194,26,.08) |
| Red | #080707 | #120d0d | #0b0808 | #4d2121 | #f3e7e7 | #b89e9e | #ff4040 | #160404 | #ff4040 | rgba(255,64,64,.08) |
| Green | #040907 | #0a130e | #060c09 | #1f4d31 | #d8f6e1 | #89b397 | #3dff8f | #03140a | #3dff8f | rgba(61,255,143,.08) |
| Blueprint | #0b3a6e | #0e4482 | #0a3566 | #6b98cc | #f2f7ff | #c3d6f0 | #ffffff | #0b3a6e | #ffffff | rgba(255,255,255,.13) |
| Neon | #14072b | #1f0d3f | #170933 | #5a2a8c | #f6eaff | #cdb0ec | #ff3ec8 | #1a0016 | #27e8ff | rgba(39,232,255,.08) |

`on` är textfärgen på ett valt segment och på GENERATE. Day behåller blå accent.

**Huvudteman för det här konceptet:** Blueprint och Amber. Övriga finns kvar som val.

Alla teman ska klara WCAG AA (4.5:1) för brödtext och 3:1 för reglagens kanter och valt segment.

## 7. Rörelse

**I vila:** båda ringarna roterar långsamt åt varsitt håll.

**Vid Generate** (samtidigt, totalt ca 1.1 s):
1. Båda ringarna gör ett snabbt extra varv, åt varsitt håll (0.9 s).
2. Pulser löper **utåt** längs varje eker, från navets mitt till modulen (`stroke-dasharray 14 160`, dashoffset 174→0 över 1 s).
3. Skanningslinjen sveper ner över navet (1.1 s).

Prompten visas direkt; animationen löper parallellt och väntar aldrig på något.

**Teknik:** varje animation startas om genom att växla mellan två klassnamn (a/b) vid varje Generate.

**`prefers-reduced-motion: reduce`:** ingen rotation, inga pulser, ingen skanning. Ekern för senast ändrad modul lyser fortfarande, och statusen går IDLE → READY.

## 8. Koppling till befintlig logik

UI:t ska ge exakt samma `preferences`-objekt som dagens `UIController.getPreferences()`.

| Modul | Reglage | Namn i dag | Värden (standard i fetstil) |
|---|---|---|---|
| A0 | Clothing style | `#clothing-style` | **random**, casual, formal, cultural, beachwear |
| A0 | Art style | `#art-style` | **random**, photorealistic, artistic, editorial, anime, cartoon, painting, digital, vintage |
| A0 | Setting | `#setting-type` | **random**, natural, urban, fantasy, historical |
| A1 | Hair Variation | `hair-variation` | low, **medium**, high |
| A1 | Hair Effects | `hair-effects` | natural, **medium**, fantasy |
| A2 | Embellishments | `embellishment` | simple, **medium**, dramatic |
| A2 | Fashion Logic | `fashion-logic` | **off**, on |
| A2 | Color Boldness | `color-boldness` | muted, **medium**, vibrant |
| A2 | Outfit Diversity | `outfit-diversity` | low, **medium**, high |
| A2 | Outfit Completeness | `outfit-completeness` | **complete**, single |
| B1 | Jewelry | `jewelry` | off, **random**, on |
| B1 | Headwear | `headwear` | off, **random**, on |
| B1 | Eyewear | `eyewear-mode` | none, **random**, frequent |
| B2 | Pose | `pose` | off, **medium**, always |
| B2 | Lighting Mood | `lighting-mood` | neutral, **bright**, cinematic |

Övriga kopplingar:
- **GENERATE** och Ctrl/Cmd+Enter → samma flöde som `handleGenerate()`.
- **Presets** → `promptGenerator.generateThemed(theme, overrides)` som `handleThemedGenerate`.
- **Semantic** → samma växel som `#semantic-stack-toggle`; byte formaterar om aktuell prompt via `transformPromptFormat(prompt, { semanticStack })`.
- **Copy / Download .txt** → som `handleCopy` och nedladdningen i dag.
- **Batch** → `generatePromptBatch`. Antal 1–1000, standard 10. Mockupen visar "Run ×4".
- **Tecken- och ordräkning** → som `updateCounts`.

Enklast är att behålla `name`/`value` på radioknapparna och styla dem som segment, så att `getPreferences()` kan återanvändas nästan rakt av.

## 9. Ny funktion: Log (B3)

- Varje genererad prompt läggs överst i loggen med tid och kort utdrag.
- Batchkörning lägger alla prompter i loggen (i stället för bara i promptrutan).
- Klick på en post lägger tillbaka den prompten i navet.
- Loggen sparas i `localStorage`, högst 1000 poster (äldsta faller bort).
- Exportera hela batchen: Download .txt tar loggens batch när den senaste körningen var en batch.

## 10. Tillstånd och kantfall

- **Laddning:** generatorn läser data asynkront. Tills den är klar: GENERATE inaktiv, status `BOOT`.
- **Tom prompt:** Copy och Download inaktiva, status `IDLE`.
- **Fel vid generering:** status `FAULT` i statusraden i `acc`-färg, meddelande i navet; inga animationer.
- **Stor batch (100+):** visa förlopp i statusraden och kör utan per-prompt-animation.
- **Tangentbord:** alla segment nås med Tab; piltangenter flyttar inom en grupp (radiogrupp-semantik). Synlig fokusring i `acc`.
- **Skärmläsare:** ringar och ekrar är dekor (`aria-hidden`). Status och räkning i en `aria-live="polite"`-region.

## 11. Responsivitet

- **≥ 1280 px:** layout enligt §5.1, skalad proportionellt.
- **900–1279 px:** ringar och ekrar döljs, navet överst, modulerna i två kolumner under.
- **< 900 px:** en kolumn: navet först, sedan modulerna i ordningen A0, A1, A2, B1, B2, P, B3.

## 12. Beslut

1. **Monologue-terminalen** behålls: knappen, texten och skrivanimationen fungerar som i dag, men stylas i aktivt tema.
2. **Alla åtta teman** finns kvar i temaväljaren: Auto, Day, Night, Amber, Red, Green, Blueprint, Neon.
3. **Loggen** sparas mellan besök i `localStorage`, högst 1000 poster.
4. **Nytt repo:** `Astraltrance-Granular-Female-Portrait-Prompt-Generator-V2`.

## 13. Till den som bygger

- Utgå från mockupens filer `TwinBlueprint.dc.html` och `TwinAmber.dc.html` för exakta mått, SVG-geometri och keyframes.
- Bygg tema som CSS-variabler (`--bg`, `--panel`, `--seg`, `--border`, `--text`, `--dim`, `--acc`, `--on`, `--ring`, `--grid`) på `<html data-theme>`.
- Ringar och ekrar som en SVG under modulerna; ekrarnas ändpunkter räknas från modulernas faktiska position (så att de stämmer vid skalning).
- Verifiera att prompterna blir identiska med dagens UI för samma val (jämför `preferences`-objekten).
