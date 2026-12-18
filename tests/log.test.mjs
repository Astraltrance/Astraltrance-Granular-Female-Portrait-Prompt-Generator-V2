import test from 'node:test';
import assert from 'node:assert/strict';
import { createLog } from '../js/log.js';
import { memStore } from './helpers/memstore.mjs';

test('add puts the newest entry first', () => {
  const log = createLog(memStore());
  log.add('one'); const e = log.add('two');
  assert.equal(log.list()[0].text, 'two');
  assert.equal(log.list().length, 2);
  assert.equal(e.batchId, null);
  assert.equal(typeof e.id, 'string');
  assert.equal(typeof e.ts, 'number');
});

test('addMany keeps a batch together in generation order', () => {
  const log = createLog(memStore());
  log.add('solo');
  log.addMany(['a', 'b', 'c'], 'B1');
  assert.equal(log.list()[0].text, 'c');
  assert.deepEqual(log.lastBatch().map((e) => e.text), ['a', 'b', 'c']);
});

test('lastBatch is empty when the newest entry is not from a batch', () => {
  const log = createLog(memStore());
  log.addMany(['a', 'b'], 'B1'); log.add('later');
  assert.deepEqual(log.lastBatch(), []);
});

test('the log is capped at max and drops the oldest', () => {
  const log = createLog(memStore());
  for (let i = 0; i < 1005; i++) log.add(`p${i}`);
  assert.equal(log.list().length, 1000);
  assert.equal(log.list()[0].text, 'p1004');
  assert.equal(log.list().at(-1).text, 'p5');
});

test('get finds an entry by id', () => {
  const log = createLog(memStore());
  const e = log.add('x');
  assert.equal(log.get(e.id).text, 'x');
  assert.equal(log.get('nope'), undefined);
});

test('entries persist across instances', () => {
  const s = memStore();
  createLog(s).addMany(['a', 'b'], 'B9');
  const again = createLog(s);
  assert.deepEqual(again.list().map((e) => e.text), ['b', 'a']);
  assert.deepEqual(again.lastBatch().map((e) => e.text), ['a', 'b']);
});

test('ids stay unique across instances in the same millisecond', () => {
  const s = memStore();
  const a = createLog(s).add('a');
  const b = createLog(s).add('b');
  assert.notEqual(a.id, b.id);
});

test('corrupt storage starts an empty log', () => {
  const log = createLog(memStore({ 'reactor.log': '{not json' }));
  assert.deepEqual(log.list(), []);
});

test('storage that is not an array starts an empty log', () => {
  assert.deepEqual(createLog(memStore({ 'reactor.log': '{"a":1}' })).list(), []);
});

test('a full storage keeps entries in memory without throwing', () => {
  const full = { getItem: () => null, setItem() { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } };
  const log = createLog(full);
  const e = log.add('kept');
  assert.equal(log.list()[0].id, e.id);
});

test('clear empties the log and storage', () => {
  const s = memStore();
  const log = createLog(s); log.add('x'); log.clear();
  assert.deepEqual(log.list(), []);
  assert.deepEqual(createLog(s).list(), []);
});
