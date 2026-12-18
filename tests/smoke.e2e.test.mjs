import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from './helpers/browser.mjs';

test('page boots and exposes generator classes', async () => {
  const a = await app();
  try {
    await a.page.waitForLoadState('load');
    assert.equal(await a.page.evaluate(() => typeof window.DataLoader), 'function');
    assert.equal(await a.page.evaluate(() => typeof window.PromptGenerator), 'function');
    assert.deepEqual(a.errors.map(String), []);
  } finally { await a.close(); }
});
