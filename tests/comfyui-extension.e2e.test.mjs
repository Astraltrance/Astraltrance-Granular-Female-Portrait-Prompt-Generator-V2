import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { openPage, ROOT } from './helpers/browser.mjs';
import { CONTROLS } from '../js/preferences.js';

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const FOLDERS = [['/extensions/test/', 'comfyui/web'], ['/api/aurora-prompter/', '.'], ['/', 'tests/helpers/comfy-stub']];
const FIELDS = [
  ...CONTROLS.map((c) => [c.name.replaceAll('-', '_'), c.options.find((o) => o.value === c.default).label]),
  ['semantic', false], ['new_prompt', 'Every run'], ['prompt', ''],
];

/** Serves the node at the addresses ComfyUI uses and opens the stand-in page. */
async function comfy({ failing } = {}) {
  const server = http.createServer(async (req, res) => {
    const path = req.url === '/' ? '/index.html' : new URL(req.url, 'http://x').pathname;
    if (path === '/favicon.ico') { res.writeHead(204).end(); return; }
    if (failing && path.endsWith(failing)) { res.writeHead(500).end(); return; }
    const [prefix, folder] = FOLDERS.find(([p]) => path.startsWith(p));
    try {
      const body = await readFile(join(ROOT, folder, path.slice(prefix.length)));
      res.writeHead(200, { 'content-type': MIME[extname(path)] }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const p = await openPage(`http://127.0.0.1:${server.address().port}/`);
  const close = async () => { await p.close(); await new Promise((r) => server.close(r)); };
  try {
    await p.page.waitForLoadState('networkidle');
    await p.page.evaluate((fields) => {
      window.node = window.app.createNode('AuroraPortraitPrompter', fields);
      window.w = (name) => window.node.widgets.find((x) => x.name === name);
    }, FIELDS);
  } catch (error) { await close(); throw error; }
  return { ...p, close };
}

async function withComfy(options, run) {
  const c = await comfy(options);
  try { await run(c.page, c.errors); } finally { await c.close(); }
}

test('five queued jobs carry five different prompts', () => withComfy({}, async (page, errors) => {
  const jobs = await page.evaluate(() => window.app.queue(window.node, 5));
  assert.equal(new Set(jobs.map((j) => j.prompt)).size, 5);
  for (const j of jobs) assert.ok(j.prompt.length > 50);
  assert.equal(await page.evaluate(() => window.w('prompt').value), jobs[4].prompt);
  assert.deepEqual(errors.map(String), []);
}));

test('Keep queues the edited text five times', () => withComfy({}, async (page) => {
  const jobs = await page.evaluate(() => {
    window.w('new_prompt').value = 'Keep';
    window.w('prompt').value = 'my own text';
    return window.app.queue(window.node, 5);
  });
  assert.deepEqual(jobs.map((j) => j.prompt), Array(5).fill('my own text'));
}));

test('saved values survive reload with the button present', () => withComfy({}, async (page) => {
  const { saved, restored } = await page.evaluate((fields) => {
    window.w('pose').value = 'Always';
    window.w('prompt').value = 'my own text';
    const values = window.app.save(window.node);
    const copy = window.app.createNode('AuroraPortraitPrompter', fields);
    window.app.restore(copy, values);
    return { saved: values, restored: Object.fromEntries(copy.widgets.map((x) => [x.name, x.value])) };
  }, FIELDS);
  assert.equal(saved.length, FIELDS.length);
  assert.deepEqual(restored, { ...Object.fromEntries(FIELDS), pose: 'Always', prompt: 'my own text', Generate: null });
}));

test('data failure shows one error', () => withComfy({ failing: 'poses.json' }, async (page) => {
  const result = await page.evaluate((fields) => {
    window.app.createNode('AuroraPortraitPrompter', fields);
    return { toasts: window.app.toasts, disabled: window.w('Generate').disabled };
  }, FIELDS);
  assert.deepEqual(result.toasts, [{ severity: 'error', summary: 'Aurora Portrait Prompter', life: 8000,
    detail: 'Prompt engine failed to load. Restart ComfyUI and reload the page.' }]);
  assert.equal(result.disabled, true);
}));

test('other nodes are left alone', () => withComfy({}, async (page) => {
  assert.equal(await page.evaluate(() => window.app.createNode('KSampler', [['seed', 1]]).widgets.length), 1);
}));

test('a new node is taller, so several lines of the prompt show', () => withComfy({}, async (page) => {
  assert.deepEqual(await page.evaluate(() => window.node.size), [400, 660]);
}));
