# Aurora Portrait Prompter

**Detailed female portrait prompts for Flux Krea, built in your browser.**

Describing a portrait from scratch takes time: hair, skin, eyes, outfit, fabric, accessories, pose, setting and light.
Aurora Portrait Prompter writes all of it for you. Turn the dials you care about, leave the rest to chance, and press
**Generate**. You get one rich, ready-to-paste prompt, or a batch of up to 1000.

### ▶ [Open Aurora Portrait Prompter](https://astraltrance.github.io/Astraltrance-Granular-Female-Portrait-Prompt-Generator-V2/)

Free, no sign-up, and nothing to install. It runs entirely in your browser.

![Aurora Portrait Prompter in the Amber theme: option modules around a central prompt hub](docs/screenshots/amber.png)

## Who it is for

- **Flux Krea users** who want varied, detailed portraits without writing every prompt by hand.
- **AI artists and illustrators** looking for fresh character ideas or reference looks.
- **Anyone building datasets or testing models** who needs many distinct prompts quickly.
- **Writers and game makers** who want quick character descriptions to spark ideas.

The prompts are plain text, so they also work in other text-to-image tools.

## What you can control

Every option can be left as it is for variety, or set exactly how you want it.

| Group | Options |
|---|---|
| **Base** | Clothing style (casual, formal, cultural, beach/summer), art style (photorealistic, editorial, artistic, anime, cartoon, painting, digital art, vintage), setting (natural, urban, fantasy, historical) |
| **Appearance** | Hair variation, hair effects from natural to fantasy colours |
| **Outfit & fabric** | Embellishments, fashion logic for realistic combinations, colour boldness, outfit diversity, a complete outfit or a single piece |
| **Accessories** | Jewelry, headwear and eyewear: off, random or always |
| **Scene** | Pose and lighting mood (neutral, daylight, cinematic) |

Short on time? The **Fantasy**, **Modern**, **Vintage** and **Natural** presets give you a themed prompt in one click.

## Example output

With the **Natural** preset:

> A mature woman, flawless light beige skin, hooded brown eyes gazing into the distance, with a pensive expression,
> grazing-shoulders metallic butter blonde hair in wispy texture styled in top knot with side part, wearing a
> body-hugging midi dress, fit-and-flare, button details, thin texture with a square neckline and cold-shoulder cutouts
> in rich bright copper chenille with softly colored bright tangerine accent trim, pinstripe pattern with fur trim
> throughout, creating a bespoke look, balanced with complementary warm and cool tones under radiant daylight positioned
> in a forest, enveloping the scene in hazy summer sunlight from behind, dappled light filtering through trees,

Every press of **Generate** gives a new combination.

## Features

- **One click to a full prompt.** Copy it, or download it as a `.txt` file. <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd> generates too.
- **Batches of up to 1000 prompts.** Download the whole batch as one text file, ready for scripts and queues.
- **Prompt log.** Your last 1000 prompts are kept in your browser. Click one to bring it back.
- **Semantic mode.** Switch to a compact, comma-separated keyword style.
- **Eight colour themes.** Auto follows your computer's light and dark mode, and there are high-contrast themes:
  Day, Night, Amber, Red, Green, Blueprint and Neon.
- **Works everywhere.** Desktop, tablet and phone, with full keyboard support. Animations switch off if your system
  asks for reduced motion.
- **Private.** Prompts are generated on your device. Nothing is uploaded and there is no account.

<p>
  <img src="docs/screenshots/blueprint.png" alt="The Blueprint theme" width="68%">
  <img src="docs/screenshots/mobile-day.png" alt="The Day theme on a phone" width="22%">
</p>

## How to use it

1. Open the [app](https://astraltrance.github.io/Astraltrance-Granular-Female-Portrait-Prompt-Generator-V2/).
2. Set the options you care about. Leave the rest as they are for more variety.
3. Press **Generate**, or pick a preset.
4. Copy the prompt into Flux Krea, or any image generator you like.

**Tip:** changing a few options at a time and generating again is the fastest way to explore a look.
The log keeps every result, so nothing is lost.

## Use it in ComfyUI

The same generator is available as a ComfyUI node, so there is nothing to copy and paste.

<img src="docs/screenshots/comfyui-node.png" alt="The Aurora Portrait Prompter node in ComfyUI, connected to CLIP Text Encode" width="60%">

**Install.** Open a terminal in `ComfyUI/custom_nodes` and run:

```bash
git clone https://github.com/Astraltrance/Astraltrance-Granular-Female-Portrait-Prompt-Generator-V2.git
```

Restart ComfyUI. Nothing else needs to be installed. To update later, run `git pull` in the new folder and restart.

**Use.**

1. Double-click the canvas, search for **Aurora** and add **Aurora Portrait Prompter**.
2. Connect its **text** output to the **text** input of your CLIP Text Encode node.
3. Set the options you care about and press **Run**.

| New prompt | What happens when you press Run |
|---|---|
| **Every run** | Every queued job gets a new prompt. Queue 20 and you get 20 different ones. |
| **Keep** | The text in the box is used as it is, including your own edits. |

**Generate** writes a new prompt without running anything. To use exactly that one, set **New prompt** to **Keep** first.
The text is saved with your workflow, and with your images when they include workflow metadata.

**Good to know**

- New prompts are made in the browser. If you run a workflow through the API, the saved text is used.
- With **Every run**, avoid ComfyUI's **Run (On Change)**: each new prompt counts as a change, so it keeps running.
  A random seed does the same.
- Tested with ComfyUI 0.50.0, in both the classic node view and Nodes 2.0. Older versions have not been tested.

## Run it yourself

The app is a static web page with no build step. Clone the repository and serve the folder:

```bash
npm start
```

Then open http://127.0.0.1:8080/. Any static web host works, GitHub Pages included.

## Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/Astraltrance/Astraltrance-Granular-Female-Portrait-Prompt-Generator-V2/issues).

To run the tests (Node 22+, Python 3 and a global Playwright with Chromium):

```bash
npm i -g playwright
```

```bash
npx playwright install chromium
```

```bash
npm test
```

The prompt engine lives in `generator.js`, `data-loader.js` and `data/*.json`; the interface is in `index.html`,
`js/` and `css/`. The ComfyUI node is `__init__.py` and `comfyui/`. Design notes are in `docs/`.
`js/` and `css/`. Design notes are in `docs/`.

## Content

All prompts describe fictional adult women. `tests/safety.test.mjs` checks this on every push.
