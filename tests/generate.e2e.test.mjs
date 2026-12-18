import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { app, ready } from './helpers/browser.mjs';

const text = (page, s) => page.$eval(s, (e) => e.textContent.trim());
const value = (page) => page.$eval('#prompt-output', (e) => e.value);
const disabled = (page, s) => page.$eval(s, (e) => e.disabled);
const logCount = (page) => page.$$eval('#log-list li', (l) => l.length);

test('boots from BOOT to IDLE with output actions disabled', async () => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const a = await app({ beforeLoad: (p) => p.route('**/data/hair-styles.json', async (r) => { await gate; await r.continue(); }) });
  try {
    assert.equal(await text(a.page, '#core-status'), 'BOOT');
    assert.equal(await disabled(a.page, '#generate-btn'), true);
    release();
    await ready(a.page);
    assert.equal(await text(a.page, '#core-status'), 'IDLE');
    assert.equal(await text(a.page, '#sb-core'), 'IDLE');
    assert.equal(await disabled(a.page, '#generate-btn'), false);
    assert.equal(await disabled(a.page, '#copy-btn'), true);
    assert.equal(await disabled(a.page, '#download-btn'), true);
    assert.equal(await a.page.getAttribute('#core-status', 'aria-live'), 'polite');
    assert.equal(await a.page.getAttribute('#reactor', 'aria-hidden'), 'true');
  } finally { await a.close(); }
});

test('GENERATE fills the hub, counts, log and READY status', async () => {
  const a = await app();
  try {
    await ready(a.page);
    await a.page.click('#generate-btn');
    await a.page.waitForFunction(() => document.querySelector('#prompt-output').value.length > 0);
    const v = await value(a.page);
    assert.equal(await text(a.page, '#core-status'), 'READY');
    assert.equal(await text(a.page, '#char-count'), `${v.length} ch`);
    assert.equal(await text(a.page, '#word-count'), `${v.trim().split(/\s+/).length} w`);
    assert.equal(await disabled(a.page, '#copy-btn'), false);
    assert.equal(await disabled(a.page, '#download-btn'), false);
    assert.equal(await logCount(a.page), 1);
    assert.deepEqual(a.errors.map(String), []);
  } finally { await a.close(); }
});

test('Ctrl+Enter generates too', async () => {
  const a = await app();
  try {
    await ready(a.page);
    await a.page.keyboard.press('Control+Enter');
    await a.page.waitForFunction(() => document.querySelector('#prompt-output').value.length > 0);
  } finally { await a.close(); }
});

test('generate passes the current controls to the generator', async () => {
  const a = await app();
  try {
    await ready(a.page);
    await a.page.evaluate(() => {
      const orig = window.PromptGenerator.prototype.generatePrompt;
      window.__calls = [];
      window.PromptGenerator.prototype.generatePrompt = function (p, o) { window.__calls.push(JSON.parse(JSON.stringify(p))); return orig.call(this, p, o); };
    });
    await a.page.click('label:has(input[name="pose"][value="always"])');
    await a.page.selectOption('#art-style', 'anime');
    await a.page.click('#generate-btn');
    await a.page.waitForFunction(() => window.__calls.length === 1);
    const p = await a.page.evaluate(() => window.__calls[0]);
    assert.equal(p.poseControl, 'always');
    assert.equal(p.artStyle, 'anime');
  } finally { await a.close(); }
});

test('Semantic toggle reformats the current prompt', async () => {
  const a = await app();
  try {
    await ready(a.page);
    await a.page.click('#generate-btn');
    await a.page.waitForFunction(() => document.querySelector('#prompt-output').value.length > 0);
    const prev = await value(a.page);
    await a.page.evaluate(() => {
      const orig = window.PromptGenerator.prototype.transformPromptFormat;
      window.PromptGenerator.prototype.transformPromptFormat = function (p, o) {
        const r = orig.call(this, p, o); window.__tf = { input: p, opts: { ...o }, result: r }; return r;
      };
    });
    await a.page.click('#semantic-toggle');
    const tf = await a.page.evaluate(() => window.__tf);
    assert.equal(tf.input, prev);
    assert.deepEqual(tf.opts, { semanticStack: true });
    assert.equal(await value(a.page), tf.result);
    assert.notEqual(tf.result, prev);
    assert.equal(await a.page.getAttribute('#semantic-toggle', 'aria-pressed'), 'true');
    assert.equal(await text(a.page, '#semantic-toggle'), 'Semantic: on');
  } finally { await a.close(); }
});

test('presets call generateThemed with V1 overrides', async () => {
  const a = await app();
  try {
    await ready(a.page);
    await a.page.evaluate(() => {
      const orig = window.PromptGenerator.prototype.generateThemed;
      window.__themed = [];
      window.PromptGenerator.prototype.generateThemed = function (t, o) { window.__themed.push([t, { ...o }]); return orig.call(this, t, o); };
    });
    await a.page.click('[data-preset="natural"]');
    await a.page.waitForFunction(() => window.__themed.length === 1);
    await a.page.waitForFunction(() => document.querySelector('#core-status').textContent.trim() === 'READY');
    await a.page.click('[data-preset="modern"]');
    await a.page.waitForFunction(() => window.__themed.length === 2);
    const calls = await a.page.evaluate(() => window.__themed);
    assert.deepEqual(calls[0], ['natural', { semanticStack: false, lightingMood: 'bright' }]);
    assert.deepEqual(calls[1], ['modern', { semanticStack: false }]);
  } finally { await a.close(); }
});

test('Copy puts the prompt on the clipboard', async () => {
  const a = await app({ permissions: ['clipboard-read', 'clipboard-write'] });
  try {
    await ready(a.page);
    await a.page.click('#generate-btn');
    await a.page.waitForFunction(() => document.querySelector('#prompt-output').value.length > 0);
    await a.page.click('#copy-btn');
    assert.equal(await a.page.evaluate(() => navigator.clipboard.readText()), await value(a.page));
  } finally { await a.close(); }
});

test('Download saves the prompt as prompt-batch-DATE.txt', async () => {
  const a = await app();
  try {
    await ready(a.page);
    await a.page.click('#generate-btn');
    await a.page.waitForFunction(() => document.querySelector('#prompt-output').value.length > 0);
    const [dl] = await Promise.all([a.page.waitForEvent('download'), a.page.click('#download-btn')]);
    assert.match(dl.suggestedFilename(), /^prompt-batch-\d{4}-\d{2}-\d{2}\.txt$/);
    assert.equal(await readFile(await dl.path(), 'utf8'), await value(a.page));
  } finally { await a.close(); }
});

test('rapid double generate gives two prompts and one running effect', async () => {
  const a = await app();
  try {
    await ready(a.page);
    await a.page.click('#generate-btn');
    await a.page.click('#generate-btn');
    await a.page.waitForFunction(() => document.querySelectorAll('#log-list li').length === 2);
    const cls = await a.page.$eval('#rings', (e) => [e.classList.contains('fx-a'), e.classList.contains('fx-b')]);
    assert.equal(cls.filter(Boolean).length, 1);
  } finally { await a.close(); }
});

test('data that fails to load gives FAULT and a disabled GENERATE', async () => {
  const a = await app({ beforeLoad: (p) => p.route('**/data/*.json', (r) => r.abort()) });
  try {
    await ready(a.page);
    assert.equal(await text(a.page, '#core-status'), 'FAULT');
    assert.equal(await text(a.page, '#sb-core'), 'FAULT');
    assert.equal(await disabled(a.page, '#generate-btn'), true);
    assert.deepEqual(a.errors.map(String), []);
  } finally { await a.close(); }
});

test('the effect starts after the prompt is shown', async () => {
  const a = await app();
  try {
    await ready(a.page);
    await a.page.evaluate(() => {
      window.__seen = null;
      new MutationObserver(() => { if (window.__seen === null) window.__seen = document.querySelector('#prompt-output').value.length; })
        .observe(document.querySelector('#rings'), { attributes: true, attributeFilter: ['class'] });
    });
    await a.page.click('#generate-btn');
    await a.page.waitForFunction(() => window.__seen !== null);
    assert.ok(await a.page.evaluate(() => window.__seen) > 0);
    assert.ok(await a.page.$eval('#core .scan', (e) => e.classList.contains('fx-a') || e.classList.contains('fx-b')));
    assert.ok(await a.page.$$eval('#reactor .pulse', (l) => l.every((x) => x.classList.contains('fx-a') || x.classList.contains('fx-b'))));
  } finally { await a.close(); }
});

test('reduced motion sets no effect classes', async () => {
  const a = await app({ reducedMotion: 'reduce' });
  try {
    await ready(a.page);
    await a.page.click('#generate-btn');
    await a.page.waitForFunction(() => document.querySelector('#prompt-output').value.length > 0);
    assert.equal(await a.page.$eval('#rings', (e) => e.className.baseVal), '');
  } finally { await a.close(); }
});
