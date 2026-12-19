import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from './helpers/browser.mjs';

test('the page carries the Aurora Portrait Prompter name', async () => {
  const a = await app();
  try {
    assert.equal(await a.page.title(), 'Aurora Portrait Prompter – Flux Krea prompt generator');
    assert.equal((await a.page.textContent('h1.wordmark')).replace(/\s+/g, ' ').trim(), 'Aurora // portrait prompter');
    const meta = (n) => a.page.$eval(`meta[${n}]`, (m) => m.content);
    assert.match(await meta('name="description"'), /portrait prompts/i);
    assert.equal(await meta('property="og:title"'), 'Aurora Portrait Prompter');
    assert.match(await meta('property="og:image"'), /docs\/screenshots\/amber\.png$/);
  } finally { await a.close(); }
});
