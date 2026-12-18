import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTROLS, convertToPercentage, buildPreferences, defaultValues } from '../js/preferences.js';

const DEFAULT_PREFS = {
  fashionLogic: false, jewelryMode: 'random', headwearMode: 'random',
  embellishmentChance: 65, hairEffectsChance: 65, colorBoldnessChance: 65,
  poseControl: 'medium', outfitCompleteness: 'complete', outfitDiversity: 65,
  hairVariation: 65, eyewearMode: 'random', lightingMood: 'bright', semanticStack: false,
};

test('default values give exactly the V1 default preferences', () => {
  assert.deepEqual(buildPreferences(defaultValues(), false), DEFAULT_PREFS);
});

test('base selects map to preference keys and random adds none', () => {
  const v = { ...defaultValues(), 'clothing-style': 'formal', 'art-style': 'anime', 'setting-type': 'urban' };
  const p = buildPreferences(v, false);
  assert.equal(p.clothingStyle, 'formal');
  assert.equal(p.artStyle, 'anime');
  assert.equal(p.settingType, 'urban');
  assert.ok(!('clothingStyle' in buildPreferences(defaultValues(), false)));
});

test('radio values convert like V1', () => {
  const p = buildPreferences({ ...defaultValues(), embellishment: 'dramatic', 'color-boldness': 'muted', 'fashion-logic': 'on' }, true);
  assert.equal(p.embellishmentChance, 90);
  assert.equal(p.colorBoldnessChance, 30);
  assert.equal(p.fashionLogic, true);
  assert.equal(p.semanticStack, true);
});

test('hair variation low and high stay at 65 for V1 parity', () => {
  assert.equal(buildPreferences({ ...defaultValues(), 'hair-variation': 'low' }, false).hairVariation, 65);
  assert.equal(buildPreferences({ ...defaultValues(), 'hair-variation': 'high' }, false).hairVariation, 65);
});

test('convertToPercentage matches the V1 table', () => {
  for (const v of ['simple', 'natural', 'muted', 'minimal']) assert.equal(convertToPercentage(v), 30);
  for (const v of ['dramatic', 'fantasy', 'vibrant', 'maximum']) assert.equal(convertToPercentage(v), 90);
  assert.equal(convertToPercentage('medium'), 65);
  assert.equal(convertToPercentage('anything'), 65);
});

test('CONTROLS lists 15 controls split over the five modules', () => {
  assert.equal(CONTROLS.length, 15);
  const per = {};
  for (const c of CONTROLS) per[c.module] = (per[c.module] || 0) + 1;
  assert.deepEqual(per, { A0: 3, A1: 2, A2: 5, B1: 3, B2: 2 });
  for (const c of CONTROLS) assert.ok(c.options.some((o) => o.value === c.default), c.name);
});
