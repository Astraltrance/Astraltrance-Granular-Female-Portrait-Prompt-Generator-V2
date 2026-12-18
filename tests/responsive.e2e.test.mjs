import test from 'node:test';
import assert from 'node:assert/strict';
import { app, ready } from './helpers/browser.mjs';

const BOXES = ['#core', '[data-module="A0"]', '[data-module="A1"]', '[data-module="A2"]', '[data-module="B1"]',
  '[data-module="B2"]', '[data-module="P"]', '[data-module="B3"]', '#batch'];
const boxes = (page) => page.evaluate((sels) => sels.map((s) => {
  const r = document.querySelector(s).getBoundingClientRect();
  return { s, x: Math.round(r.left), y: Math.round(r.top + window.scrollY), w: r.width, h: r.height };
}), BOXES);
const overlaps = (list) => {
  const bad = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const p = list[i], q = list[j];
    if (p.x < q.x + q.w - 1 && q.x < p.x + p.w - 1 && p.y < q.y + q.h - 1 && q.y < p.y + p.h - 1) bad.push(`${p.s}×${q.s}`);
  }
  return bad;
};
const hScroll = (page) => page.evaluate(() => document.scrollingElement.scrollWidth - window.innerWidth);
async function generates(page) {
  await ready(page);
  await page.click('#generate-btn');
  await page.waitForFunction(() => document.querySelector('#prompt-output').value.length > 0);
}

test('1280×800 keeps the reactor layout, scaled, without overlap or scroll', async () => {
  const a = await app({ viewport: { width: 1280, height: 800 } });
  try {
    assert.deepEqual(overlaps(await boxes(a.page)), []);
    assert.ok(await hScroll(a.page) <= 0);
    assert.notEqual(await a.page.$eval('#reactor', (e) => getComputedStyle(e).display), 'none');
    await generates(a.page);
  } finally { await a.close(); }
});

test('1024×768 drops the rings, puts the hub first and modules in two columns', async () => {
  const a = await app({ viewport: { width: 1024, height: 768 } });
  try {
    assert.equal(await a.page.$eval('#reactor', (e) => getComputedStyle(e).display), 'none');
    const b = await boxes(a.page);
    const core = b[0];
    const mods = b.slice(1);
    assert.ok(mods.every((m) => m.y >= core.y + core.h), 'hub is not first');
    assert.equal(new Set(mods.map((m) => m.x)).size, 2, JSON.stringify(mods.map((m) => m.x)));
    assert.deepEqual(overlaps(b), []);
    assert.ok(await hScroll(a.page) <= 0);
    await generates(a.page);
  } finally { await a.close(); }
});

test('390×844 is one column in spec order with 44 px touch targets', async () => {
  const a = await app({ viewport: { width: 390, height: 844 } });
  try {
    const b = await boxes(a.page);
    const order = ['#core', '[data-module="A0"]', '[data-module="A1"]', '[data-module="A2"]', '[data-module="B1"]',
      '[data-module="B2"]', '[data-module="P"]', '[data-module="B3"]'];
    const ys = order.map((s) => b.find((x) => x.s === s).y);
    assert.deepEqual([...ys].sort((p, q) => p - q), ys, 'order');
    assert.equal(new Set(b.map((m) => m.x)).size, 1);
    assert.deepEqual(overlaps(b), []);
    assert.ok(await hScroll(a.page) <= 0, `h-scroll ${await hScroll(a.page)}`);
    const small = await a.page.$$eval('.seg label, .theme-switch button, .presets button, .core-row button',
      (els) => els.map((e) => e.getBoundingClientRect().height).filter((h) => h < 44));
    assert.deepEqual(small, []);
    await generates(a.page);
  } finally { await a.close(); }
});
