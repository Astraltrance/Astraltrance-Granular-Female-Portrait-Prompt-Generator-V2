# Female Prompt Generator V2 – Reactor // twin ring

Nytt gränssnitt för Female Prompt Generator (Flux Krea). Prompten sitter i ett nav i mitten och valgrupperna runt om,
kopplade med ekrar. Två ringar roterar åt varsitt håll runt navet; vid **GENERATE** gör de ett snabbt varv, pulser går
ut längs ekrarna och en skanningslinje sveper över navet.

**Generatorn är orörd:** `generator.js`, `data-loader.js` och `data/*.json` är kopierade byte för byte från V1.
Bara UI-lagret är nytt, och det skickar exakt samma inställningar till generatorn som V1.

## Funktioner

- Alla reglage från V1 som segmentknappar, i modulerna A0–B2. Tooltips från V1.
- Presets (Fantasy, Modern, Vintage, Natural), Semantic-läge, Copy, Download .txt, Ctrl/Cmd+Enter.
- **Logg (B3):** varje prompt sparas i webbläsaren (upp till 1000). Klicka på en post för att ta tillbaka den.
- **Batch:** 1–1000 prompter rakt in i loggen. Download efter en batch sparar hela batchen.
- **Teman:** Auto (följer datorns dag/natt), Day, Night, Amber, Red, Green, Blueprint, Neon.
- Respekterar *minska rörelse* i operativsystemet. Fungerar på surfplatta och mobil.
- Monologue-påskägget finns kvar i statusraden.

## Köra lokalt

Sidan är statisk. Den behöver bara serveras över HTTP (datafilerna hämtas med `fetch`):

```bash
npm start
```

Öppna sedan http://127.0.0.1:8080/. GitHub Pages fungerar direkt från repots rot.

## Tester

```bash
npm test
```

Enhetstester körs med Node (`node --test`), end-to-end-tester med Playwright och Chromium. Playwright är inget beroende i
`package.json`: testerna använder en lokal installation om den finns, annars den globala (`npm root -g`). En gång per dator:

```bash
npm i -g playwright
```

```bash
npx playwright install chromium
```

## Dokument

- Design: `docs/superpowers/specs/2026-12-18-reactor-twin-ring-ui-design.md`
- Plan: `docs/superpowers/plans/2026-12-18-reactor-twin-ring-ui.md`
