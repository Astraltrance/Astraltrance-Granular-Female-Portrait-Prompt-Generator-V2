import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from './helpers/engine.mjs';
import { CONTROLS, buildPreferences, defaultValues } from '../js/preferences.js';

const realRandom = Math.random;
afterEach(() => { Math.random = realRandom; });

/** mulberry32: small deterministic stand-in for Math.random. */
function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

for (const artStyle of [undefined, 'photorealistic', 'anime', 'painting']) {
  for (const semanticStack of [false, true]) {
    test(`sync equals async: ${artStyle || 'random'}, semantic ${semanticStack}`, async () => {
      const prefs = { ...buildPreferences(defaultValues(), semanticStack), ...(artStyle && { artStyle }) };
      const [a, b] = [await createEngine(), await createEngine()];
      for (let seed = 1; seed <= 20; seed++) {
        Math.random = seeded(seed);
        const viaAsync = await a.generatePrompt({ ...prefs });
        Math.random = seeded(seed);
        const viaSync = b.generatePromptSync({ ...prefs });
        assert.equal(typeof viaSync, 'string');
        assert.ok(viaSync.trim());
        assert.equal(viaSync, viaAsync);
      }
    });
  }
}

test('every option of every control gives a prompt', async () => {
  const g = await createEngine();
  for (const c of CONTROLS) for (const option of c.options) for (const semantic of [false, true]) {
    const text = g.generatePromptSync(buildPreferences({ ...defaultValues(), [c.name]: option.value }, semantic));
    assert.ok(text.trim(), `${c.name}=${option.value}, semantic ${semantic}`);
  }
});
