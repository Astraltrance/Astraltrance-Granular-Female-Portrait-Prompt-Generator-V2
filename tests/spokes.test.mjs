import test from 'node:test';
import assert from 'node:assert/strict';
import { spokeEnd, computeSpokes } from '../js/spokes.js';

const C = { x: 720, y: 466 };
test('a left module ends at its nearest corner to the hub', () =>
  assert.deepEqual(spokeEnd(C, { left: 32, top: 84, width: 400, height: 150 }), { x: 432, y: 234 }));
test('a right module ends on its left edge', () =>
  assert.deepEqual(spokeEnd(C, { left: 1008, top: 290, width: 400, height: 140 }), { x: 1008, y: 430 }));
test('a rect around the centre returns the centre', () =>
  assert.deepEqual(spokeEnd(C, { left: 700, top: 400, width: 100, height: 100 }), C));
test('computeSpokes maps every rect to a line from the centre', () => {
  const s = computeSpokes(C, { A1: { left: 32, top: 84, width: 400, height: 150 } });
  assert.deepEqual(s, { A1: { x1: 720, y1: 466, x2: 432, y2: 234 } });
});
