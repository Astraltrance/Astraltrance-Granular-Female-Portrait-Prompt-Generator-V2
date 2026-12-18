import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from './helpers/browser.mjs';

const cssVar = (page, name) => page.evaluate((n) =>
  getComputedStyle(document.documentElement).getPropertyValue(n).trim().toLowerCase(), name);

test('auto follows a dark OS on load', async () => {
  const a = await app({ colorScheme: 'dark' });
  try { assert.equal(await cssVar(a.page, '--bg'), '#0a0e15'); } finally { await a.close(); }
});

test('auto follows a light OS on load', async () => {
  const a = await app({ colorScheme: 'light' });
  try { assert.equal(await cssVar(a.page, '--bg'), '#e8ecf1'); } finally { await a.close(); }
});

test('choosing Blueprint applies its palette and survives reload', async () => {
  const a = await app();
  try {
    await a.page.click('[data-theme-choice="blueprint"]');
    assert.equal(await cssVar(a.page, '--acc'), '#ffffff');
    assert.equal(await cssVar(a.page, '--bg'), '#0b3a6e');
    assert.equal(await a.page.getAttribute('[data-theme-choice="blueprint"]', 'aria-pressed'), 'true');
    await a.page.reload();
    assert.equal(await a.page.evaluate(() => document.documentElement.dataset.theme), 'blueprint');
  } finally { await a.close(); }
});

test('auto switches live when the OS flips, a manual choice does not', async () => {
  const a = await app({ colorScheme: 'light' });
  try {
    const theme = () => a.page.evaluate(() => document.documentElement.dataset.theme);
    assert.equal(await theme(), 'day');
    await a.page.emulateMedia({ colorScheme: 'dark' });
    await a.page.waitForFunction(() => document.documentElement.dataset.theme === 'night');
    await a.page.click('[data-theme-choice="amber"]');
    await a.page.emulateMedia({ colorScheme: 'light' });
    await a.page.waitForTimeout(100);
    assert.equal(await theme(), 'amber');
  } finally { await a.close(); }
});

test('every theme meets AA contrast for text and accent', async () => {
  const a = await app();
  try {
    const rows = await a.page.evaluate(() => {
      const lum = (hex) => {
        const c = hex.replace('#', '').match(/../g).map((h) => parseInt(h, 16) / 255)
          .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      };
      const ratio = (x, y) => { const [h, l] = [lum(x), lum(y)].sort((p, q) => q - p); return (h + 0.05) / (l + 0.05); };
      const out = [];
      for (const key of ['day', 'night', 'amber', 'red', 'green', 'blueprint', 'neon']) {
        document.documentElement.dataset.theme = key;
        const cs = getComputedStyle(document.documentElement);
        const v = (n) => cs.getPropertyValue(n).trim();
        out.push({ key, text: ratio(v('--text'), v('--panel')), dim: ratio(v('--dim'), v('--panel')),
          acc: ratio(v('--acc'), v('--panel')), on: ratio(v('--on'), v('--acc')),
          border: ratio(v('--border'), v('--panel')), borderSeg: ratio(v('--border'), v('--seg')) });
      }
      return out;
    });
    for (const r of rows) {
      assert.ok(r.text >= 4.5, `${r.key} text ${r.text.toFixed(2)}`);
      assert.ok(r.dim >= 4.5, `${r.key} dim ${r.dim.toFixed(2)}`);
      assert.ok(r.acc >= 3, `${r.key} acc ${r.acc.toFixed(2)}`);
      assert.ok(r.on >= 4.5, `${r.key} on-acc ${r.on.toFixed(2)}`);
      assert.ok(r.border >= 3, `${r.key} border/panel ${r.border.toFixed(2)}`);
      assert.ok(r.borderSeg >= 3, `${r.key} border/seg ${r.borderSeg.toFixed(2)}`);
    }
  } finally { await a.close(); }
});
