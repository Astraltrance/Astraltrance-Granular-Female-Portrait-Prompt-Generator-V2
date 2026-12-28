"""Aurora Portrait Prompter node. The browser writes the prompt (see web/); Python only passes it on."""

# (field, default, [(option, tip)]). Must equal CONTROLS in js/preferences.js; tests/comfyui-controls.test.mjs checks it.
CONTROLS = [
    ("clothing_style", "Random", [
        ("Random", ""),
        ("Casual", ""),
        ("Formal", ""),
        ("Cultural", ""),
        ("Beach / Summer", ""),
    ]),
    ("art_style", "Random", [
        ("Random", ""),
        ("Photorealistic", ""),
        ("Artistic", ""),
        ("Editorial", ""),
        ("Anime / Manga", ""),
        ("Cartoon", ""),
        ("Painting", ""),
        ("Digital art", ""),
        ("Vintage", ""),
    ]),
    ("setting_type", "Random", [
        ("Random", ""),
        ("Natural", ""),
        ("Urban", ""),
        ("Fantasy", ""),
        ("Historical", ""),
    ]),
    ("hair_variation", "Medium", [
        ("Low", "Simple natural hairstyles and colors."),
        ("Medium", "Balanced mix of natural and styled looks."),
        ("High", "Full range: experimental styles, vivid colors, and complex cuts."),
    ]),
    ("hair_effects", "Medium", [
        ("Natural", "Realistic hair colors with subtle natural highlights."),
        ("Medium", "Mix of natural and creative colors with color techniques."),
        ("Fantasy", "Bold fantasy colors like blue, purple, or rainbow with dramatic effects."),
    ]),
    ("embellishment", "Medium", [
        ("Simple", "Minimal decorative details like basic trim or simple patterns."),
        ("Medium", "Moderate embellishments such as embroidery, beading, or lace details."),
        ("Dramatic", "Elaborate decorations including crystals, sequins, metallic threading."),
    ]),
    ("fashion_logic", "Off", [
        ("Off", "Full creative freedom."),
        ("On", "Realistic fabric & fit combinations; calmer layering."),
    ]),
    ("color_boldness", "Medium", [
        ("Muted", "Soft, neutral, and pastel color palettes."),
        ("Medium", "Balanced mix of warm, cool, and moderate tones."),
        ("Vibrant", "Bright, saturated, metallic, or electric colors."),
    ]),
    ("outfit_diversity", "Medium", [
        ("Low", "Simple wardrobe rotation with basic top or dress options."),
        ("Medium", "Balanced variety with tops, dresses, and bottoms."),
        ("High", "Full diversity including outerwear and cultural wear."),
    ]),
    ("outfit_completeness", "Complete", [
        ("Complete", "Full outfit with dress OR top+bottom combination."),
        ("Single piece", "Only one clothing item (dress, top, bottom, or outerwear)."),
    ]),
    ("jewelry", "Random", [
        ("Off", "No jewelry."),
        ("Random", "Occasional jewelry."),
        ("On", "Always includes some jewelry."),
    ]),
    ("headwear", "Random", [
        ("Off", "No headwear."),
        ("Random", "Occasional headwear."),
        ("On", "Always includes headwear."),
    ]),
    ("eyewear_mode", "Random", [
        ("None", "No eyewear will be generated. Removes glasses, sunglasses, and masks entirely."),
        ("Random", "Balanced eyewear generation. Uses normal random weighting for sunglasses, glasses, or masks."),
        ("Frequent", "Encourages more eyewear. Increases the chance of sunglasses, glasses, or masks."),
    ]),
    ("pose", "Medium", [
        ("Off", "No specific pose - standing naturally."),
        ("Medium", "Sometimes includes detailed body positioning (50% chance)."),
        ("Always", "Always describes a specific pose like sitting, leaning, or dynamic positions."),
    ]),
    ("lighting_mood", "Daylight", [
        ("Neutral", "Balanced and realistic lighting for most settings."),
        ("Daylight", "Bright, warm, sunlit daylight aesthetic."),
        ("Cinematic", "Cinematic, high-contrast, moody atmosphere."),
    ]),
]


def _control(default, options):
    settings = {"default": default, "socketless": True}
    tooltip = "\n".join(f"{label}: {tip}" for label, tip in options if tip)
    if tooltip:
        settings["tooltip"] = tooltip
    return ([label for label, _ in options], settings)


class AuroraPortraitPrompter:
    CATEGORY = "Aurora"
    DESCRIPTION = "Writes a detailed female portrait prompt. Connect text to a CLIP Text Encode node."
    SEARCH_ALIASES = ["aurora", "prompt", "portrait"]
    RETURN_TYPES = ("STRING",)
    RETURN_NAMES = ("text",)
    FUNCTION = "run"

    @classmethod
    def INPUT_TYPES(cls):
        required = {name: _control(default, options) for name, default, options in CONTROLS}
        required["semantic"] = ("BOOLEAN", {
            "default": False, "label_on": "On", "label_off": "Off", "socketless": True,
            "tooltip": "On: compact, comma-separated keywords instead of a full description.",
        })
        required["new_prompt"] = (["Every run", "Keep"], {
            "default": "Every run", "socketless": True,
            "tooltip": "Every run: a new prompt for every queued job.\nKeep: use the text below as it is.",
        })
        # dynamicPrompts off: braces in the text must reach the output unchanged.
        required["prompt"] = ("STRING", {"multiline": True, "default": "", "dynamicPrompts": False})
        return {"required": required}

    @classmethod
    def VALIDATE_INPUTS(cls, **controls):
        # Replaces ComfyUI's list check, so a workflow saved with an option that no longer exists still runs.
        # The browser has already used the default instead, and run() ignores the controls.
        return True

    def run(self, prompt, **controls):
        if not prompt.strip():
            raise ValueError("No prompt. Press Generate first.")
        return (prompt,)
