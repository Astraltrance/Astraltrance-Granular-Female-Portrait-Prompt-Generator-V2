import test from 'node:test';
import assert from 'node:assert/strict';
import { countStats } from '../js/text.js';

test('empty text has no characters or words', () => assert.deepEqual(countStats(''), { chars: 0, words: 0 }));
test('words split on any whitespace like V1', () => assert.deepEqual(countStats('  a  b\nc '), { chars: 9, words: 3 }));
test('whitespace only has zero words', () => assert.deepEqual(countStats('   '), { chars: 3, words: 0 }));
