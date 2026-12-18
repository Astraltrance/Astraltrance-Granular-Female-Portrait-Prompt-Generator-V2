import test from 'node:test';
import assert from 'node:assert/strict';
import { app, ready } from './helpers/browser.mjs';

const seed = (n) => (p) => p.addInitScript((count) => {
  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded', '1');
  localStorage.setItem('reactor.log', JSON.stringify(Array.from({ length: count }, (_, i) => ({ id: `e${i}`, text: `prompt number ${i}`, ts: 1700000000000, batchId: null }))));
}, n);
const status = (page) => page.$eval('#core-status', (e) => e.textContent.trim());
const value = (page) => page.$eval('#prompt-output', (e) => e.value);

async function batch(page, n) {
  await page.fill('#batch-size', String(n));
  await page.dispatchEvent('#batch-size', 'change');
  await page.click('#batch-run');
  await page.waitForFunction(() => document.querySelector('#core-status').textContent.trim() === 'READY');
}

test('restoring a log entry during a data fault keeps FAULT', async () => {
  const a = await app({ beforeLoad: async (p) => { await seed(3)(p); await p.route('**/data/*.json', (r) => r.abort()); } });
  try {
    await ready(a.page);
    await a.page.click('#log-list li[data-id="e1"] button');
    assert.equal(await value(a.page), 'prompt number 1');
    assert.equal(await status(a.page), 'FAULT');
  } finally { await a.close(); }
});

test('log entries cannot be restored while a batch runs', async () => {
  const a = await app({ beforeLoad: seed(3) });
  try {
    await ready(a.page);
    assert.equal(await a.page.$eval('#log-list li button', (b) => b.disabled), false);
    await a.page.evaluate(() => {
      const orig = window.PromptGenerator.prototype.generatePrompt;
      window.PromptGenerator.prototype.generatePrompt = async function (...args) {
        await new Promise((r) => setTimeout(r, 30)); return orig.apply(this, args);
      };
    });
    await a.page.fill('#batch-size', '20');
    await a.page.dispatchEvent('#batch-size', 'change');
    await a.page.click('#batch-run');
    await a.page.waitForFunction(() => document.querySelector('#core-status').textContent.trim() === 'WORKING');
    assert.equal(await a.page.$eval('#log-list li button', (b) => b.disabled), true);
    await a.page.waitForFunction(() => document.querySelector('#core-status').textContent.trim() === 'READY');
    assert.equal(await a.page.$eval('#log-list li button', (b) => b.disabled), false);
  } finally { await a.close(); }
});

test('Copy after a batch copies the whole batch, like Download', async () => {
  const a = await app({ permissions: ['clipboard-read', 'clipboard-write'] });
  try {
    await ready(a.page);
    await batch(a.page, 3);
    const texts = await a.page.evaluate(() => JSON.parse(localStorage.getItem('reactor.log')).reverse().map((e) => e.text));
    await a.page.click('#copy-btn');
    assert.equal(await a.page.evaluate(() => navigator.clipboard.readText()), texts.join('\n\n'));
  } finally { await a.close(); }
});

test('Copy falls back to execCommand when the clipboard API is missing', async () => {
  const a = await app({ beforeLoad: (p) => p.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
    window.__copied = null;
    document.execCommand = (cmd) => { if (cmd === 'copy') window.__copied = document.activeElement.value ?? getSelection().toString(); return true; };
  }) });
  try {
    await ready(a.page);
    await a.page.click('#generate-btn');
    await a.page.waitForFunction(() => document.querySelector('#prompt-output').value.length > 0);
    await a.page.click('#copy-btn');
    assert.equal(await a.page.evaluate(() => window.__copied), await value(a.page));
    assert.equal(await a.page.textContent('#copy-btn'), 'Copied');
  } finally { await a.close(); }
});

test('all 1000 stored entries can be reached with Show more', async () => {
  const a = await app({ beforeLoad: seed(450) });
  try {
    await ready(a.page);
    const count = () => a.page.$$eval('#log-list li[data-id]', (l) => l.length);
    assert.equal(await count(), 200);
    await a.page.click('#log-more');
    assert.equal(await count(), 400);
    await a.page.click('#log-more');
    assert.equal(await count(), 450);
    assert.equal(await a.page.$eval('#log-more', (b) => b.hidden), true);
    await a.page.click('#log-list li[data-id="e449"] button');
    assert.equal(await value(a.page), 'prompt number 449');
  } finally { await a.close(); }
});

test('the page language matches its English text', async () => {
  const a = await app();
  try {
    assert.equal(await a.page.getAttribute('html', 'lang'), 'en');
    assert.equal(await a.page.getAttribute('#theme-switch', 'aria-label'), 'Color theme');
  } finally { await a.close(); }
});

test('status and counts are announced together after a prompt', async () => {
  const a = await app();
  try {
    await ready(a.page);
    await a.page.click('#generate-btn');
    await a.page.waitForFunction(() => document.querySelector('#prompt-output').value.length > 0);
    const v = await value(a.page);
    assert.equal(await a.page.getAttribute('#sr-status', 'aria-live'), 'polite');
    assert.equal(await a.page.textContent('#sr-status'), `READY, ${v.length} characters, ${v.trim().split(/\s+/).length} words`);
  } finally { await a.close(); }
});

test('clearing the prompt box returns the status to IDLE', async () => {
  const a = await app();
  try {
    await ready(a.page);
    await a.page.click('#generate-btn');
    await a.page.waitForFunction(() => document.querySelector('#core-status').textContent.trim() === 'READY');
    await a.page.fill('#prompt-output', '');
    assert.equal(await status(a.page), 'IDLE');
    await a.page.fill('#prompt-output', 'my own prompt');
    assert.equal(await status(a.page), 'READY');
  } finally { await a.close(); }
});
