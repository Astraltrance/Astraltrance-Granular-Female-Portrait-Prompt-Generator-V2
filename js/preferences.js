const o = (value, label, tip = '') => ({ value, label, tip });

/** Every control in the UI: name = V1 radio name / select id, values and defaults as V1. */
export const CONTROLS = [
  { module: 'A0', name: 'clothing-style', label: 'Clothing style', kind: 'select', default: 'random',
    options: [o('random', 'Random'), o('casual', 'Casual'), o('formal', 'Formal'), o('cultural', 'Cultural'), o('beachwear', 'Beach / Summer')] },
  { module: 'A0', name: 'art-style', label: 'Art style', kind: 'select', default: 'random',
    options: [o('random', 'Random'), o('photorealistic', 'Photorealistic'), o('artistic', 'Artistic'), o('editorial', 'Editorial'),
      o('anime', 'Anime / Manga'), o('cartoon', 'Cartoon'), o('painting', 'Painting'), o('digital', 'Digital art'), o('vintage', 'Vintage')] },
  { module: 'A0', name: 'setting-type', label: 'Setting', kind: 'select', default: 'random',
    options: [o('random', 'Random'), o('natural', 'Natural'), o('urban', 'Urban'), o('fantasy', 'Fantasy'), o('historical', 'Historical')] },

  { module: 'A1', name: 'hair-variation', label: 'Hair variation', default: 'medium', options: [
    o('low', 'Low', 'Simple natural hairstyles and colors.'),
    o('medium', 'Medium', 'Balanced mix of natural and styled looks.'),
    o('high', 'High', 'Full range: experimental styles, vivid colors, and complex cuts.')] },
  { module: 'A1', name: 'hair-effects', label: 'Hair effects', default: 'medium', options: [
    o('natural', 'Natural', 'Realistic hair colors with subtle natural highlights.'),
    o('medium', 'Medium', 'Mix of natural and creative colors with color techniques.'),
    o('fantasy', 'Fantasy', 'Bold fantasy colors like blue, purple, or rainbow with dramatic effects.')] },

  { module: 'A2', name: 'embellishment', label: 'Embellishments', default: 'medium', options: [
    o('simple', 'Simple', 'Minimal decorative details like basic trim or simple patterns.'),
    o('medium', 'Medium', 'Moderate embellishments such as embroidery, beading, or lace details.'),
    o('dramatic', 'Dramatic', 'Elaborate decorations including crystals, sequins, metallic threading.')] },
  { module: 'A2', name: 'fashion-logic', label: 'Fashion logic', default: 'off', options: [
    o('off', 'Off', 'Full creative freedom.'),
    o('on', 'On', 'Realistic fabric & fit combinations; calmer layering.')] },
  { module: 'A2', name: 'color-boldness', label: 'Color boldness', default: 'medium', options: [
    o('muted', 'Muted', 'Soft, neutral, and pastel color palettes.'),
    o('medium', 'Medium', 'Balanced mix of warm, cool, and moderate tones.'),
    o('vibrant', 'Vibrant', 'Bright, saturated, metallic, or electric colors.')] },
  { module: 'A2', name: 'outfit-diversity', label: 'Outfit diversity', default: 'medium', options: [
    o('low', 'Low', 'Simple wardrobe rotation with basic top or dress options.'),
    o('medium', 'Medium', 'Balanced variety with tops, dresses, and bottoms.'),
    o('high', 'High', 'Full diversity including outerwear and cultural wear.')] },
  { module: 'A2', name: 'outfit-completeness', label: 'Completeness', default: 'complete', options: [
    o('complete', 'Complete', 'Full outfit with dress OR top+bottom combination.'),
    o('single', 'Single piece', 'Only one clothing item (dress, top, bottom, or outerwear).')] },

  { module: 'B1', name: 'jewelry', label: 'Jewelry', default: 'random', options: [
    o('off', 'Off', 'No jewelry.'), o('random', 'Random', 'Occasional jewelry.'), o('on', 'On', 'Always includes some jewelry.')] },
  { module: 'B1', name: 'headwear', label: 'Headwear', default: 'random', options: [
    o('off', 'Off', 'No headwear.'), o('random', 'Random', 'Occasional headwear.'), o('on', 'On', 'Always includes headwear.')] },
  { module: 'B1', name: 'eyewear-mode', label: 'Eyewear', default: 'random', options: [
    o('none', 'None', 'No eyewear will be generated. Removes glasses, sunglasses, and masks entirely.'),
    o('random', 'Random', 'Balanced eyewear generation. Uses normal random weighting for sunglasses, glasses, or masks.'),
    o('frequent', 'Frequent', 'Encourages more eyewear. Increases the chance of sunglasses, glasses, or masks.')] },

  { module: 'B2', name: 'pose', label: 'Pose', default: 'medium', options: [
    o('off', 'Off', 'No specific pose - standing naturally.'),
    o('medium', 'Medium', 'Sometimes includes detailed body positioning (50% chance).'),
    o('always', 'Always', 'Always describes a specific pose like sitting, leaning, or dynamic positions.')] },
  { module: 'B2', name: 'lighting-mood', label: 'Lighting', default: 'bright', options: [
    o('neutral', 'Neutral', 'Balanced and realistic lighting for most settings.'),
    o('bright', 'Daylight', 'Bright, warm, sunlit daylight aesthetic.'),
    o('cinematic', 'Cinematic', 'Cinematic, high-contrast, moody atmosphere.')] },
];

export const defaultValues = () => Object.fromEntries(CONTROLS.map((c) => [c.name, c.default]));

/** V1's convertToPercentage, unchanged (unknown values, including low/high, give 65). */
export function convertToPercentage(value) {
  const mapping = { simple: 30, natural: 30, muted: 30, minimal: 30, medium: 65, dramatic: 90, fantasy: 90, vibrant: 90, maximum: 90 };
  return mapping[value] || 65;
}

/** Builds the same object as V1's UI.getPreferences() from control values. */
export function buildPreferences(values, semanticStack) {
  const p = {};
  if (values['clothing-style'] !== 'random') p.clothingStyle = values['clothing-style'];
  if (values['setting-type'] !== 'random') p.settingType = values['setting-type'];
  if (values['art-style'] !== 'random') p.artStyle = values['art-style'];
  p.fashionLogic = values['fashion-logic'] === 'on';
  p.jewelryMode = values.jewelry;
  p.headwearMode = values.headwear;
  p.embellishmentChance = convertToPercentage(values.embellishment);
  p.hairEffectsChance = convertToPercentage(values['hair-effects']);
  p.colorBoldnessChance = convertToPercentage(values['color-boldness']);
  p.poseControl = values.pose;
  p.outfitCompleteness = values['outfit-completeness'];
  p.outfitDiversity = convertToPercentage(values['outfit-diversity']);
  p.hairVariation = convertToPercentage(values['hair-variation']);
  p.eyewearMode = values['eyewear-mode'] || 'random';
  p.lightingMood = values['lighting-mood'];
  p.semanticStack = !!semanticStack;
  return p;
}
