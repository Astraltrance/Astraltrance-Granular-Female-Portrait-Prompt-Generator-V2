import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { app, ready } from './helpers/browser.mjs';

const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('reactor.log') || '[]'));
const value = (page) => page.$eval('#prompt-output', (e) => e.value);
const status = (page) => page.$eval('#core-status', (e) => e.textContent.trim());

async function runBatch(page, n) {
  await page.fill('#batch-size', String(n));
  await page.dispatchEvent('#batch-size', 'change');
  const before = (await stored(page)).length;
  await page.click('#batch-run');
  await page.waitForFunction(() => document.querySelector('#core-status').textContent.trim() === 'READY', null, { timeout: 120000 });
  return before;
}

test('a batch of 4 lands in the log as one batch and shows the last prompt', async () => {
  const a = await app();
  try {
    await ready(a.page);
    await runBatch(a.page, 4);
    const log = await stored(a.page);
    assert.equal(log.length, 4);
    assert.equal(new Set(log.map((e) => e.batchId)).size, 1);
    assert.ok(log[0].batchId);
    assert.equal(await value(a.page), log[0].text);
    assert.equal(await a.page.$$eval('#log-list li', (l) => l.length), 4);
    assert.equal(await a.page.textContent('#batch-run'), 'Run ×4');
  } finally { await a.close(); }
});

test('Download after a batch saves the whole batch in order', async () => {
  const a = await app();
  try {
    await ready(a.page);
    await runBatch(a.page, 4);
    const texts = (await stored(a.page)).slice().reverse().map((e) => e.text);
    const [dl] = await Promise.all([a.page.waitForEvent('download'), a.page.click('#download-btn')]);
    assert.equal(await readFile(await dl.path(), 'utf8'), texts.join('\n\n'));

    await a.page.click('#generate-btn');
    await a.page.waitForFunction(() => JSON.parse(localStorage.getItem('reactor.log')).length === 5);
    const [dl2] = await Promise.all([a.page.waitForEvent('download'), a.page.click('#download-btn')]);
    assert.equal(await readFile(await dl2.path(), 'utf8'), await value(a.page));
  } finally { await a.close(); }
});

test('clicking a log entry brings it back into the hub', async () => {
  const a = await app();
  try {
    await ready(a.page);
    await runBatch(a.page, 3);
    const oldest = (await stored(a.page)).at(-1);
    await a.page.click(`#log-list li[data-id="${oldest.id}"] button`);
    assert.equal(await value(a.page), oldest.text);
    assert.equal(await a.page.textContent('#char-count'), `${oldest.text.length} ch`);
  } finally { await a.close(); }
});

test('the log survives a reload', async () => {
  const a = await app();
  try {
    await ready(a.page);
    await runBatch(a.page, 2);
    await a.page.reload();
    await ready(a.page);
    assert.equal(await a.page.$$eval('#log-list li', (l) => l.length), 2);
  } finally { await a.close(); }
});

test('batch size is clamped to 1–1000', async () => {
  const a = await app();
  try {
    await ready(a.page);
    for (const [input, want] of [['0', '1'], ['5000', '1000'], ['abc', '10'], ['7', '7']]) {
      await a.page.fill('#batch-size', input).catch(() => a.page.$eval('#batch-size', (e, v) => { e.value = v; }, input));
      await a.page.dispatchEvent('#batch-size', 'change');
      assert.equal(await a.page.$eval('#batch-size', (e) => e.value), want, `input ${input}`);
      assert.equal(await a.page.textContent('#batch-run'), `Run ×${want}`);
    }
  } finally { await a.close(); }
});

test('a 1000 batch on a full log keeps 1000, shows progress and plays the effect once', async () => {
  const a = await app({
    beforeLoad: (p) => p.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      const old = Array.from({ length: 1000 }, (_, i) => ({ id: `old-${i}`, text: `old ${i}`, ts: 1, batchId: null }));
      localStorage.setItem('reactor.log', JSON.stringify(old));
    }),
  });
  try {
    await ready(a.page);
    await a.page.evaluate(() => {
      window.__progress = new Set(); window.__fx = 0;
      new MutationObserver(() => window.__progress.add(document.querySelector('#sb-extra').textContent))
        .observe(document.querySelector('#sb-extra'), { childList: true, characterData: true, subtree: true });
      new MutationObserver(() => { window.__fx += 1; })
        .observe(document.querySelector('#rings'), { attributes: true, attributeFilter: ['class'] });
    });
    await runBatch(a.page, 1000);
    const log = await stored(a.page);
    assert.equal(log.length, 1000);
    assert.ok(log.every((e) => e.batchId && e.batchId === log[0].batchId));
    const progress = await a.page.evaluate(() => [...window.__progress]);
    assert.ok(progress.some((t) => /^BATCH \d+\/1000$/.test(t)), JSON.stringify(progress.slice(0, 5)));
    assert.ok(await a.page.evaluate(() => window.__fx) <= 1);
    assert.equal(await status(a.page), 'READY');
  } finally { await a.close(); }
});
