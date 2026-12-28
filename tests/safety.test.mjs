// Guards against regressions in content and page safety. Needs only Node 20+: node --test tests/safety.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const list = (dir, ext) => (existsSync(join(ROOT, dir))
  ? readdirSync(join(ROOT, dir)).filter((f) => f.endsWith(ext) && f !== 'package.json').map((f) => join(dir, f)) : []);

// Words that describe, or can be read as describing, someone under 18.
const MINOR = /\b(teen\w*|girls?|girly|schoolgirls?|under-?age\w*|adolescen\w*|juvenile|child\w*|kids?|innocen\w*|young\w*|youth\w*)\b/i;
const ADULT = /\b(adult|mature|(2[5-9]|[3-9]\d)-year-old|(early|mid|late)[- ](twenties|thirties|forties|fifties))\b/i;

function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) { out.push(k); strings(v, out); }
  return out;
}
const vocabulary = ['', 'data', 'archive'].flatMap((d) => list(d, '.json'));

test('no word list contains age-ambiguous terms', () => {
  assert.ok(vocabulary.length > 0);
  for (const file of vocabulary) {
    assert.deepEqual(strings(JSON.parse(read(file))).filter((s) => MINOR.test(s)), [], file);
  }
});

test('every subject is explicitly adult', () => {
  const file = vocabulary.find((f) => f.endsWith('subjects.json'));
  const subjects = file ? JSON.parse(read(file)).age_descriptors : JSON.parse(read('data.json')).Subject;
  assert.ok(subjects.length > 0);
  assert.deepEqual(subjects.filter((s) => !ADULT.test(s)), []);
});

test('generated prompts always describe an adult', { skip: !existsSync(join(ROOT, 'generator.js')) }, async () => {
  const context = {
    window: {}, console: { log() {}, warn() {}, error() {} },
    fetch: async (f) => ({ ok: true, json: async () => JSON.parse(read(f)) }),
  };
  vm.createContext(context);
  vm.runInContext(read('data-loader.js'), context);
  vm.runInContext(read('generator.js'), context);
  const loader = new context.window.DataLoader();
  await loader.loadAllData();
  const generator = new context.window.PromptGenerator(loader);
  for (const preferences of [{}, { clothingStyle: 'beachwear' }, { artStyle: 'anime' }, { clothingStyle: 'beachwear', artStyle: 'anime' }]) {
    for (let i = 0; i < 300; i++) {
      const prompt = await generator.generatePrompt(preferences);
      assert.equal(MINOR.test(prompt), false, `age-ambiguous word with ${JSON.stringify(preferences)}`);
      assert.match(prompt, ADULT);
      assert.doesNotMatch(prompt, /\ba adult\b/i);
    }
  }
});

test('page loads nothing from other sites and has a strict content policy', () => {
  const html = read('index.html');
  const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] ?? '';
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, /script-src 'self'(;|$)/);
  assert.doesNotMatch(html, /<(script|link)\b[^>]*(src|href)="https?:/);
  assert.doesNotMatch(html, /<script>/);
  assert.doesNotMatch(html, /\son\w+="/);
  for (const css of ['', 'css'].flatMap((d) => list(d, '.css'))) assert.doesNotMatch(read(css), /(@import|url\()\s*['"]?https?:/, css);
});
