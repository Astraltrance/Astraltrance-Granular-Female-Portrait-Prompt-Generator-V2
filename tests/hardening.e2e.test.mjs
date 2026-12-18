import test from 'node:test';
import assert from 'node:assert/strict';
import { app, ready } from './helpers/browser.mjs';

test('a browser that blocks localStorage still boots and generates', async () => {
  const a = await app({ beforeLoad: (p) => p.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } });
  }) });
  try {
    await ready(a.page);
    assert.equal(await a.page.$eval('#core-status', (e) => e.textContent.trim()), 'IDLE');
    await a.page.click('#generate-btn');
    await a.page.waitForFunction(() => document.querySelector('#prompt-output').value.length > 0);
    await a.page.click('[data-theme-choice="amber"]');
    assert.equal(await a.page.evaluate(() => document.documentElement.dataset.theme), 'amber');
    assert.deepEqual(a.errors.map(String), []);
  } finally { await a.close(); }
});

test('Tab goes from the last control to the prompt, not through the log', async () => {
  const a = await app({ beforeLoad: (p) => p.addInitScript(() => {
    localStorage.setItem('reactor.log', JSON.stringify(Array.from({ length: 300 }, (_, i) => ({ id: `e${i}`, text: `p ${i}`, ts: 1, batchId: null }))));
  }) });
  try {
    await ready(a.page);
    await a.page.focus('input[name="lighting-mood"]:checked');
    await a.page.keyboard.press('Tab');
    assert.equal(await a.page.evaluate(() => document.activeElement.id), 'prompt-output');
  } finally { await a.close(); }
});

test('spokes follow a module whose height changes (e.g. after web fonts load)', async () => {
  const a = await app();
  try {
    await ready(a.page);
    await a.page.$eval('[data-module="A1"]', (m) => { const d = document.createElement('div'); d.style.height = '20px'; m.append(d); });
    await a.page.waitForTimeout(100);
    const r = await a.page.evaluate(() => {
      const m = document.querySelector('[data-module="A1"]');
      const l = document.querySelector('line.spoke[data-spoke="A1"]');
      return { bottom: m.offsetTop + m.offsetHeight, y2: +l.getAttribute('y2') };
    });
    assert.equal(r.y2, r.bottom);
  } finally { await a.close(); }
});

test('the monologue does not cover any module at 1440×900', async () => {
  const a = await app({ beforeLoad: (p) => p.clock.install() });
  try {
    await ready(a.page);
    await a.page.click('#monologue-btn');
    await a.page.clock.runFor(20000);
    const hits = await a.page.evaluate(() => {
      const m = document.querySelector('#monologue').getBoundingClientRect();
      return [...document.querySelectorAll('#scene > .module, #core, #statusbar')].filter((el) => {
        const r = el.getBoundingClientRect();
        return m.left < r.right && r.left < m.right && m.top < r.bottom && r.top < m.bottom;
      }).map((el) => el.dataset.module || el.id);
    });
    assert.deepEqual(hits, []);
  } finally { await a.close(); }
});

test('a data fault is shown in the accent colour with a message in the hub', async () => {
  const a = await app({ beforeLoad: (p) => p.route('**/data/*.json', (r) => r.abort()) });
  try {
    await ready(a.page);
    const st = await a.page.evaluate(() => {
      const hex = (c) => '#' + c.match(/\d+/g).slice(0, 3).map((x) => (+x).toString(16).padStart(2, '0')).join('');
      const acc = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim();
      return { acc, core: hex(getComputedStyle(document.querySelector('#core-status')).color),
        sb: hex(getComputedStyle(document.querySelector('#sb-core')).color),
        placeholder: document.querySelector('#prompt-output').placeholder,
        online: document.querySelector('#statusbar .on').textContent };
    });
    assert.equal(st.core, st.acc);
    assert.equal(st.sb, st.acc);
    assert.match(st.placeholder, /failed to load/i);
    assert.match(st.online, /SYS FAULT/);
  } finally { await a.close(); }
});

test('redrawing spokes keeps a running pulse animation', async () => {
  const a = await app();
  try {
    await ready(a.page);
    await a.page.click('#generate-btn');
    await a.page.waitForFunction(() => document.querySelector('#rings').classList.length > 0);
    await a.page.$eval('[data-module="B2"]', (m) => { const d = document.createElement('div'); d.style.height = '4px'; m.append(d); });
    await a.page.waitForTimeout(100);
    assert.ok(await a.page.$$eval('#reactor .pulse', (l) => l.length === 8 && l.every((x) => x.classList.contains('fx-a') || x.classList.contains('fx-b'))));
  } finally { await a.close(); }
});
