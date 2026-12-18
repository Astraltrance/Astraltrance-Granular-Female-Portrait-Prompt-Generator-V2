import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from './helpers/browser.mjs';

const ringInfo = (page) => page.evaluate(() => [...document.querySelectorAll('#reactor circle.ring')].map((c) => {
  const g = c.closest('.rot');
  const cs = g ? getComputedStyle(g) : null;
  return { r: +c.getAttribute('r'), cx: +c.getAttribute('cx'), cy: +c.getAttribute('cy'),
    name: cs?.animationName ?? 'none', dur: cs?.animationDuration ?? '' };
}));

test('three rings centred on the hub with the spec radii and speeds', async () => {
  const a = await app();
  try {
    const rings = await ringInfo(a.page);
    assert.deepEqual(rings.map((r) => r.r), [352, 322, 298]);
    for (const r of rings) assert.deepEqual([r.cx, r.cy], [720, 466]);
    assert.equal(rings[0].name, 'none');
    assert.equal(rings[1].name, 'rot-cw'); assert.equal(rings[1].dur, '60s');
    assert.equal(rings[2].name, 'rot-ccw'); assert.equal(rings[2].dur, '45s');
  } finally { await a.close(); }
});

test('reduced motion stops the rings', async () => {
  const a = await app({ reducedMotion: 'reduce' });
  try {
    const rings = await ringInfo(a.page);
    assert.equal(rings.length, 3);
    assert.ok(rings.every((r) => r.name === 'none'), JSON.stringify(rings));
  } finally { await a.close(); }
});

test('the spoke of the last changed module lights up', async () => {
  const a = await app();
  try {
    const n = await a.page.$$eval('#reactor line.spoke', (l) => l.length);
    assert.equal(n, 8);
    await a.page.click('[data-module="A2"] label:has(input[name="embellishment"][value="dramatic"])');
    const s = await a.page.evaluate(() => {
      const v = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
      const st = (id) => getComputedStyle(document.querySelector(`line.spoke[data-spoke="${id}"]`));
      const hex = (rgb) => '#' + rgb.match(/\d+/g).slice(0, 3).map((x) => (+x).toString(16).padStart(2, '0')).join('');
      return { ring: v('--ring'), border: v('--border'), a2: hex(st('A2').stroke), a2w: st('A2').strokeWidth,
        b1: hex(st('B1').stroke), b1w: st('B1').strokeWidth };
    });
    assert.equal(s.a2, s.ring); assert.equal(s.a2w, '3px');
    assert.equal(s.b1, s.border); assert.equal(s.b1w, '1.5px');
  } finally { await a.close(); }
});
