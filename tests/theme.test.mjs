import test from 'node:test';
import assert from 'node:assert/strict';
import { THEME_ORDER, THEME_NAMES, resolveTheme, loadThemeChoice, saveThemeChoice } from '../js/theme.js';
import { memStore } from './helpers/memstore.mjs';

test('auto resolves to night when the OS prefers dark', () => assert.equal(resolveTheme('auto', true), 'night'));
test('auto resolves to day when the OS prefers light', () => assert.equal(resolveTheme('auto', false), 'day'));
test('a concrete theme ignores the OS setting', () => assert.equal(resolveTheme('blueprint', true), 'blueprint'));
test('an unknown theme falls back to amber', () => assert.equal(resolveTheme('bogus', false), 'amber'));
test('there are eight theme choices in spec order', () => {
  assert.deepEqual(THEME_ORDER, ['auto', 'day', 'night', 'amber', 'red', 'green', 'blueprint', 'neon']);
  assert.equal(THEME_NAMES.blueprint, 'Blueprint');
});
test('loadThemeChoice defaults to auto', () => assert.equal(loadThemeChoice(memStore()), 'auto'));
test('loadThemeChoice rejects unknown stored values', () => assert.equal(loadThemeChoice(memStore({ 'reactor.theme': 'x' })), 'auto'));
test('saveThemeChoice round-trips', () => {
  const s = memStore(); saveThemeChoice(s, 'neon'); assert.equal(loadThemeChoice(s), 'neon');
});
test('theme storage errors do not throw', () => {
  const bad = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.equal(loadThemeChoice(bad), 'auto');
  assert.doesNotThrow(() => saveThemeChoice(bad, 'amber'));
});
