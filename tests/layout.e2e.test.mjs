import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from './helpers/browser.mjs';

// Spec §5.1 reference positions in the 1440×900 scene: [selector, x, y, width, height?]
const SPEC = [
  ['[data-module="P"]', 480, 72, 480], ['[data-module="A1"]', 32, 84, 400], ['[data-module="A2"]', 32, 250, 400],
  ['[data-module="A0"]', 32, 570, 400], ['[data-module="B1"]', 1008, 84, 400], ['[data-module="B2"]', 1008, 290, 400],
  ['[data-module="B3"]', 1008, 450, 400], ['#batch', 480, 790, 480], ['#core', 500, 186, 440, 560],
];

const rects = (page) => page.evaluate((sels) => {
  const scene = document.getElementById('scene').getBoundingClientRect();
  return sels.map((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect();
    return r && { s, x: r.left - scene.left, y: r.top - scene.top, w: r.width, h: r.height };
  });
}, SPEC.map((r) => r[0]));

test('modules sit at the spec positions without overlap or scroll', async () => {
  const a = await app();
  try {
    const got = await rects(a.page);
    got.forEach((r, i) => {
      const [s, x, y, w, h] = SPEC[i];
      assert.ok(r, `${s} missing`);
      assert.ok(Math.abs(r.x - x) <= 4 && Math.abs(r.y - y) <= 4 && Math.abs(r.w - w) <= 4, `${s} at ${JSON.stringify(r)}`);
      if (h) assert.ok(Math.abs(r.h - h) <= 4, `${s} height ${r.h}`);
      assert.ok(r.y + r.h <= 864, `${s} runs into the status bar (${r.y + r.h})`);
    });
    for (let i = 0; i < got.length; i++) for (let j = i + 1; j < got.length; j++) {
      const p = got[i], q = got[j];
      const overlap = p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;
      assert.ok(!overlap, `${p.s} overlaps ${q.s}`);
    }
    const scroll = await a.page.evaluate(() => [document.scrollingElement.scrollHeight, document.scrollingElement.scrollWidth]);
    assert.ok(scroll[0] <= 900 && scroll[1] <= 1440, `scroll ${scroll}`);
  } finally { await a.close(); }
});

test('every control starts on its V1 default and yields V1 default preferences', async () => {
  const a = await app();
  try {
    const res = await a.page.evaluate(async () => {
      const { CONTROLS, buildPreferences } = await import('/js/preferences.js');
      const { readValues } = await import('/js/render.js');
      const checked = CONTROLS.filter((c) => c.kind !== 'select').map((c) =>
        [...document.querySelectorAll(`input[name="${c.name}"]:checked`)].map((i) => i.value).join() === c.default);
      return { checked, prefs: buildPreferences(readValues(document), false) };
    });
    assert.ok(res.checked.every(Boolean));
    assert.deepEqual(res.prefs, {
      fashionLogic: false, jewelryMode: 'random', headwearMode: 'random', embellishmentChance: 65, hairEffectsChance: 65,
      colorBoldnessChance: 65, poseControl: 'medium', outfitCompleteness: 'complete', outfitDiversity: 65, hairVariation: 65,
      eyewearMode: 'random', lightingMood: 'bright', semanticStack: false,
    });
  } finally { await a.close(); }
});

test('segments work with the keyboard and show focus', async () => {
  const a = await app();
  try {
    await a.page.focus('input[name="hair-variation"]:checked');
    await a.page.keyboard.press('ArrowRight');
    assert.equal(await a.page.evaluate(() => document.querySelector('input[name="hair-variation"]:checked').value), 'high');
    const outline = await a.page.evaluate(() => {
      const label = document.activeElement.closest('label');
      return parseFloat(getComputedStyle(label).outlineWidth);
    });
    assert.ok(outline > 0, `outline ${outline}`);
    await a.page.keyboard.press('Tab');
    assert.equal(await a.page.evaluate(() => document.activeElement.name), 'hair-effects');
  } finally { await a.close(); }
});

test('core hub and status bar carry the spec controls and text', async () => {
  const a = await app();
  try {
    for (const id of ['#prompt-output', '#generate-btn', '#copy-btn', '#semantic-toggle', '#download-btn', '#char-count',
      '#word-count', '#core-status', '#batch-size', '#batch-run', '#log-list', '#statusbar']) {
      assert.ok(await a.page.$(id), `${id} missing`);
    }
    assert.equal(await a.page.$$eval('[data-preset]', (b) => b.map((x) => x.dataset.preset).join()), 'fantasy,modern,vintage,natural');
    const sb = (await a.page.textContent('#statusbar')).replace(/\s+/g, ' ');
    assert.match(sb, /● SYS ONLINE/);
    assert.match(sb, /THEME (AUTO\/)?DAY/);
    assert.match(sb, /FLUX KREA · AURORA 1\.0/);
    assert.equal(await a.page.getAttribute('#batch-size', 'value'), '10');
    assert.equal(await a.page.getAttribute('[data-module="A1"] input[value="low"]', 'title') ??
      await a.page.$eval('[data-module="A1"] input[value="low"]', (i) => i.closest('label').title), 'Simple natural hairstyles and colors.');
  } finally { await a.close(); }
});
