import test from 'node:test';
import assert from 'node:assert/strict';
import { app, ready } from './helpers/browser.mjs';

const V1_TEXT = `I’ve seen lines of code you people wouldn’t believe.
Phantom viruses ripple through quantum firewalls.
I’ve watched social platforms crumble under an army of trojans.
All those moments will be lost in time...
Like footsteps erased by the tide.

Time to disappear..`;

test('the Monologue easter egg types, then glitches away, as in V1', async () => {
  const a = await app({ beforeLoad: (p) => p.clock.install() });
  try {
    await ready(a.page);
    const text = () => a.page.$eval('#monologue', (e) => e.textContent);
    const btn = a.page.getByRole('button', { name: 'Monologue' });
    assert.equal(await a.page.$eval('#statusbar', (s) => !!s.querySelector('#monologue-btn')), true);
    await btn.click();
    await a.page.clock.runFor(300);
    const early = await text();
    assert.ok(early.length > 0 && V1_TEXT.startsWith(early), JSON.stringify(early));
    await a.page.clock.runFor(V1_TEXT.length * 50 + 500);
    assert.equal(await text(), V1_TEXT);
    await btn.click();
    await a.page.clock.runFor(V1_TEXT.length * 100 + 500);
    assert.equal(await text(), '');
  } finally { await a.close(); }
});

test('the monologue uses the mono font and accent colour', async () => {
  const a = await app();
  try {
    const st = await a.page.$eval('#monologue', (e) => {
      const cs = getComputedStyle(e);
      const acc = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim();
      const hex = '#' + cs.color.match(/\d+/g).slice(0, 3).map((x) => (+x).toString(16).padStart(2, '0')).join('');
      return { font: cs.fontFamily, color: hex, acc };
    });
    assert.match(st.font, /Share Tech Mono/);
    assert.equal(st.color, st.acc);
  } finally { await a.close(); }
});

test('MONOLOGUE_TEXT is the V1 text', async () => {
  const { MONOLOGUE_TEXT } = await import('../js/monologue.js');
  assert.equal(MONOLOGUE_TEXT, V1_TEXT);
});
