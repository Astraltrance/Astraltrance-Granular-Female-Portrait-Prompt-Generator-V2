# Designdokument: Aurora-nod för ComfyUI

**Datum:** 2026-12-22
**Status:** Godkänd 2026-12-22
**Beslutat av användaren:** egen nod med dagens motor i webbläsaren (väg 2)

Punkter märkta **[förslag]** är inte uttryckligen beslutade och kan ändras vid genomläsningen.

## 1. Syfte

Prompten ska genereras direkt i ComfyUI, så att man slipper kopiera och klistra in från webbappen.

## 2. Mål, icke-mål och anti-mål

**Mål**
- En nod med webbappens 15 reglage, Semantic och en textutgång som kopplas till CLIP Text Encode.
- Varje köad körning får en ny prompt, även när flera köas på en gång.
- En bra prompt går att behålla och redigera för hand.
- Samma motor och ordlistor som webbappen, i en enda kopia.

**Icke-mål i första versionen**
- Nya prompter utan öppen webbläsare (via API eller skript).
- Seed för prompten. Den färdiga texten sparas i stället.
- **[förslag]** Snabbvalen Fantasy, Modern, Vintage och Natural, promptloggen, batch till fil och färgteman. ComfyUI:s kö ersätter batch.
- Negativ prompt och inbyggd CLIP-kodning.

**Anti-mål**
- Webbappen ändrar beteende eller utseende.
- En egen, handändrad prompt skrivs över trots att *Behåll* är valt.
- Två kopior av motorn som måste hållas lika.

## 3. Så fungerar noden

```
┌─ Aurora Portrait Prompter ───────────┐
│ Clothing style    [Random        ▾]  │
│ Art style         [Random        ▾]  │
│ ... 13 reglage till                  │
│ Semantic          [Off]              │ text
│ New prompt        [Every run     ▾]  │ ───►  CLIP Text Encode
│ ┌──────────────────────────────────┐ │
│ │ A mature woman, flawless light…  │ │
│ └──────────────────────────────────┘ │
│ [ Generate ]                         │
└──────────────────────────────────────┘
```

| Händelse | Resultat |
|---|---|
| Run med *Every run* (standard) | Ny prompt skapas innan jobbet läggs i kön. 20 köade jobb ger 20 prompter. |
| Run med *Keep* | Texten i rutan används precis som den är. |
| Generate | Ny prompt i rutan utan att något köas, oavsett läge. För att köra just den: välj *Keep*. |
| Ett reglage eller Semantic ändras | Texten ändras inte förrän nästa prompt skapas. |
| Texten ändras för hand | Används med *Keep*. Med *Every run* ersätts den vid nästa Run. |
| Flera Aurora-noder | Var och en har egna inställningar och egen text. |
| Ett sparat arbetsflöde öppnas | Inställningar och text återställs. Inget genereras. |

- Textrutan visar den senast **köade** prompten, inte nödvändigtvis den som renderas just nu.
- Prompten ligger som vanlig text i arbetsflödet. När bilden sparas med metadata följer den med.
- Reglagens namn, val, ordning, standardvärden och hjälptexter är desamma som i webbappen. Nodens texter är på engelska, som appen.
- Noden finns under kategorin `Aurora` och kan sökas fram på "Aurora" och "prompt".

## 4. Tillvägagångssätt som övervägdes

| Väg | För- och nackdelar | Beslut |
|---|---|---|
| 1. Batchfil från appen | Fungerar nu, men kräver filhantering och styrs inte i ComfyUI | Bort: löser inte syftet |
| **2. Nod med motorn i webbläsaren** | Återanvänder motorn. Kräver öppen webbläsare | **Vald av användaren** |
| 3. Motorn översatt till Python | Fungerar via API, men cirka 3 450 rader översätts och två motorer måste hållas lika | Bort: stort arbete utan nytta här |
| 4. Python som anropar Node.js | En motor och stöd för API, men kräver Node.js | Bort: krångligare installation |

## 5. Teknisk design

**Placering [förslag]:** i det här repot. Det klonas till `ComfyUI/custom_nodes/`, sedan startas ComfyUI om. Inga Python-paket eller byggsteg behövs.

| Del | Ansvar |
|---|---|
| `__init__.py` (ny, i roten) | Registrerar noden, pekar ut webbmappen och serverar motorfilerna |
| `comfyui/node.py` (ny) | Nodens fält och utgång. Tar emot `prompt` och returnerar den som `STRING` |
| `comfyui/web/aurora.js` (ny) | Laddar motorn, kopplar Generate och skapar prompt före köning |
| `generator.js` (liten ändring) | Får en synkron `generatePromptSync`, se nedan |
| `data-loader.js`, `data/`, `js/preferences.js` | Används oförändrade |

**Endast `comfyui/web` får vara webbmapp.** ComfyUI laddar alla `.js`-filer i den automatiskt. Vore repots rot webbmapp skulle webbappens egen kod också starta inne i ComfyUI.

**Motorfilerna** serveras från fasta adresser under `/aurora-prompter/`, så att klonens mappnamn inte spelar någon roll. Bara `generator.js`, `data-loader.js`, `js/preferences.js` och `data/*.json` serveras, från en fast lista. `DataLoader` hämtar från en relativ adress som blir fel i ComfyUI. Därför får tillägget en egen underklass med rätt adress.

**Före köning** används widgetens `beforeQueued`. ComfyUI anropar den en gång per köat jobb, men väntar inte på asynkront arbete innan arbetsflödet läses av. Prompten måste därför skapas synkront:
- Dagens `generatePrompt` är asynkron enbart för att den väntar på ordlistorna.
- Resten av metoden flyttas oförändrad till `generatePromptSync(preferences)`. `generatePrompt` väntar in datan och anropar den.
- Stiljusteringarna för anime och måleri följer då med. Webbappens anrop ändras inte.
- Ordlistorna laddas en gång när ComfyUI startar och delas av alla noder.

**Reglagen** deklareras i `node.py`, eftersom ComfyUI validerar valen i Python. Värdena är de synliga namnen, till exempel `Daylight`. `aurora.js` översätter dem via `CONTROLS` och använder sedan `buildPreferences`. Ett test jämför listan i Python med `CONTROLS`, så att de inte glider isär.

**Kompatibilitet:** både den klassiska nodvyn och Nodes 2.0 ska fungera. Lägsta version av ComfyUI fastställs vid testningen och skrivs i README.

## 6. Fel och kantfall

| Fall | Beteende |
|---|---|
| Ordlistor eller motor kan inte laddas | Felmeddelande i ComfyUI. Generate är avstängd och befintlig text ändras inte |
| Run med *Every run* när motorn saknas eller genereringen misslyckas | Felmeddelande. Textrutan töms så att jobbet stoppas i stället för att köra en gammal prompt |
| Tom text når Python | Noden stoppar med "No prompt. Press Generate first." |
| Körning via API | Den sparade texten används. Ingen ny prompt skapas |
| Noden är avstängd (mute/bypass) | Ingen ny prompt skapas |
| `prompt` matas från en annan nod | Den inkommande texten används och inget genereras |
| Fält som visas utanpå en subgraph | Värdet på utsidan gäller, och en ny prompt skrivs där. Varje kopia av subgraphen får sin egen |
| Ett sparat reglageval finns inte längre | Standardvärdet används och jobbet körs |

## 7. Test och klart när

**Automatiska test**
- Befintliga test passerar, alltså är webbappen opåverkad.
- `generatePromptSync` ger icke-tomma prompter för alla val, med och utan Semantic.
- Med samma slumptal ger den synkrona och den asynkrona vägen samma prompt, även för anime och måleri.
- Reglagen i Python stämmer med `CONTROLS`.
- Python-noden returnerar texten oförändrad och stoppar tom text.
- `aurora.js` med ett simulerat ComfyUI: *Every run*, *Keep*, Generate och laddningsfel.

**Kontroll i riktig ComfyUI**, i båda nodvyerna
1. Noden går att hitta, koppla och spara.
2. Fem köade jobb ger fem olika prompter, och varje jobb får sin egen.
3. *Keep* ger samma text fem gånger, även efter handredigering.
4. Arbetsflödet öppnas igen med rätt text och inställningar.

**Dokumentation:** README får ett avsnitt om installation och användning i ComfyUI, med begränsningen om öppen webbläsare.

## 8. Lämnas till byggaren

Filernas inre struktur, exakt utseende på felmeddelanden, nodens standardstorlek och hur testen simulerar ComfyUI.

## 9. Kontrollerat och inte kontrollerat

**Kontrollerat 2026-12-22**
- Motorn körs utanför webbsidan. 1 000 prompter med slumpade inställningar gav 1 000 olika, icke-tomma texter på under 1 ms per prompt. Testet hoppade över stiljusteringarna för anime och måleri.
- I ComfyUI:s frontend 1.62.3 anropas `beforeQueued` före varje köat jobb, utan att resultatet inväntas.

**Kontrollerat efter bygget, i ComfyUI 0.50.0 med frontend 1.62.3**
- Alla kontroller i §7 passerar i både den klassiska vyn och Nodes 2.0, även i en subgraph och via API.
- "Run (On Change)" tillsammans med *Every run* kör om och om igen. ComfyUI:s egen slumpade seed gör likadant. Det står i README.

**Inte kontrollerat**
- Äldre versioner av ComfyUI, Windows och macOS, samt bildgenerering med en riktig modell.
