import test, { before, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import * as preferences from '../js/preferences.js';
import { loadEngine, createEngineState, attachAurora } from '../comfyui/web/aurora-core.js';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const BASE = '/api/aurora-prompter';
const LOADING = 'Prompt data is still loading. Try again in a moment.';
const LOAD_FAILED = 'Prompt engine failed to load. Restart ComfyUI and reload the page.';
const CREATE_FAILED = 'Could not create a prompt. Try again.';

/** A node with every widget at its default value. */
function fakeNode(overrides = {}) {
  const node = {
    mode: 0,
    inputs: [],
    widgets: [
      ...preferences.CONTROLS.map((c) => ({
        name: c.name.replaceAll('-', '_'), value: c.options.find((o) => o.value === c.default).label,
      })),
      { name: 'semantic', value: false }, { name: 'new_prompt', value: 'Every run' }, { name: 'prompt', value: '' },
    ],
    addWidget(type, name, value, callback, options) {
      const w = { type, name, value, callback, options };
      this.widgets.push(w);
      return w;
    },
    ...overrides,
  };
  node.w = (name) => node.widgets.find((w) => w.name === name);
  node.queue = () => { for (const w of node.widgets) w.beforeQueued?.({}); return node.w('prompt').value; };
  return node;
}

/** Engine stand-in that counts calls. */
function counter() {
  const engine = { controls: preferences.CONTROLS, calls: [], generate(fields) { engine.calls.push(fields); return `prompt ${engine.calls.length}`; } };
  return engine;
}

async function attached(engine, overrides) {
  const state = createEngineState(engine instanceof Error ? Promise.reject(engine) : Promise.resolve(engine));
  await state.done;
  const node = fakeNode(overrides);
  const messages = [];
  attachAurora(node, state, (m) => messages.push(m));
  return { node, messages };
}
const broken = () => ({ controls: preferences.CONTROLS, generate() { throw new Error('boom'); } });

test('Every run makes a new prompt per queued job', async () => {
  const engine = counter();
  const { node } = await attached(engine);
  assert.deepEqual([node.queue(), node.queue(), node.queue()], ['prompt 1', 'prompt 2', 'prompt 3']);
  assert.equal(engine.calls.length, 3);
});

test('Keep leaves the text alone', async () => {
  const engine = counter();
  const { node } = await attached(engine);
  node.w('new_prompt').value = 'Keep';
  node.w('prompt').value = 'my own text';
  assert.equal(node.queue(), 'my own text');
  assert.equal(engine.calls.length, 0);
});

test('Generate works in both modes', async () => {
  const { node } = await attached(counter());
  await node.w('Generate').callback();
  assert.equal(node.w('prompt').value, 'prompt 1');
  node.w('new_prompt').value = 'Keep';
  await node.w('Generate').callback();
  assert.equal(node.w('prompt').value, 'prompt 2');
});

test('Generate is the last widget and is never saved', async () => {
  const { node } = await attached(counter());
  const button = node.widgets.at(-1);
  assert.deepEqual([button.name, button.type, button.serialize, button.options.serialize], ['Generate', 'button', false, false]);
});

test('Generate pressed while loading waits for the engine', async () => {
  let resolve;
  const state = createEngineState(new Promise((r) => { resolve = r; }));
  const node = fakeNode();
  attachAurora(node, state, assert.fail);
  const pressed = node.w('Generate').callback();
  resolve(counter());
  await pressed;
  assert.equal(node.w('prompt').value, 'prompt 1');
});

for (const mode of [2, 4]) {
  test(`muted and bypassed nodes are skipped: mode ${mode}`, async () => {
    const engine = counter();
    const { node } = await attached(engine, { mode });
    node.w('prompt').value = 'old';
    assert.equal(node.queue(), 'old');
    assert.equal(engine.calls.length, 0);
  });
}

test('connected prompt is skipped', async () => {
  const engine = counter();
  const { node } = await attached(engine, { inputs: [{ widget: { name: 'prompt' }, link: 5 }] });
  node.queue();
  assert.equal(engine.calls.length, 0);
});

test('an unconnected prompt socket still gets new prompts', async () => {
  const { node } = await attached(counter(), { inputs: [{ widget: { name: 'prompt' }, link: null }] });
  assert.equal(node.queue(), 'prompt 1');
});

test('queueing while loading clears the text', () => {
  const node = fakeNode();
  const messages = [];
  attachAurora(node, createEngineState(new Promise(() => {})), (m) => messages.push(m));
  node.w('prompt').value = 'old';
  assert.equal(node.queue(), '');
  assert.deepEqual(messages, [LOADING]);
});

test('failed engine clears the text and disables Generate', async () => {
  const { node, messages } = await attached(new Error('404'));
  await null;
  node.w('prompt').value = 'old';
  assert.equal(node.w('Generate').disabled, true);
  assert.equal(node.queue(), '');
  assert.deepEqual(messages, [LOAD_FAILED]);
});

test('Generate error keeps the text', async () => {
  const { node, messages } = await attached(broken());
  node.w('prompt').value = 'old';
  await node.w('Generate').callback();
  assert.equal(node.w('prompt').value, 'old');
  assert.deepEqual(messages, [CREATE_FAILED]);
});

test('queue error clears the text', async () => {
  const { node, messages } = await attached(broken());
  node.w('prompt').value = 'old';
  assert.equal(node.queue(), '');
  assert.deepEqual(messages, [CREATE_FAILED]);
});

test('Keep is unaffected by a failed engine', async () => {
  const { node, messages } = await attached(new Error('404'));
  node.w('new_prompt').value = 'Keep';
  node.w('prompt').value = 'old';
  assert.equal(node.queue(), 'old');
  assert.deepEqual(messages, []);
});

test('widgets get the web app labels', async () => {
  const { node } = await attached(counter());
  await null;
  assert.equal(node.w('eyewear_mode').label, 'Eyewear');
  assert.equal(node.w('semantic').label, 'Semantic');
  assert.equal(node.w('new_prompt').label, 'New prompt');
});

test('two nodes are independent', async () => {
  const state = createEngineState(Promise.resolve(counter()));
  await state.done;
  const [a, b] = [fakeNode(), fakeNode()];
  for (const n of [a, b]) attachAurora(n, state, assert.fail);
  b.w('prompt').value = 'b text';
  a.queue();
  assert.equal(b.w('prompt').value, 'b text');
});

// ---- Fields shown on the outside of a subgraph -----------------------------
// ComfyUI has used both a number and a string for the id of the subgraph's input.
let inputId = '-10';
/** Puts the node in a subgraph with `exposed` fields, used by one host node per entry in `hosts`. */
function inSubgraph(node, exposed, hosts) {
  const root = { nodes: [] };
  root.rootGraph = root;
  const links = new Map(exposed.map((_, i) => [i + 1, { origin_id: inputId, origin_slot: i }]));
  const subgraph = { rootGraph: root, nodes: [node], inputs: exposed.map((name) => ({ name })), getLink: (id) => links.get(id) };
  node.graph = subgraph;
  node.inputs = exposed.map((name, i) => ({ widget: { name }, link: i + 1 }));
  root.nodes = hosts.map(({ mode = 0, linked = [], ...values }) => {
    const host = {
      mode, graph: root, subgraph, isSubgraphNode: () => true,
      inputs: exposed.map((name) => ({ name, link: linked.includes(name) ? 99 : null })),
      widgets: exposed.map((name) => ({ name, value: values[name] })),
      getWidgetFromSlot: (input) => host.widgets.find((w) => w.name === input.name),
    };
    return host;
  });
  root.getLink = () => ({ origin_id: 7, origin_slot: 0 });
  return root.nodes;
}
const hostValue = (host, name) => host.widgets.find((w) => w.name === name).value;

test('a prompt shown on the subgraph gets the new prompt', async () => {
  const { node } = await attached(counter());
  const [host] = inSubgraph(node, ['prompt'], [{ prompt: 'OLD' }]);
  node.queue();
  assert.equal(hostValue(host, 'prompt'), 'prompt 1');
});

test('numeric subgraph input ids work too', async () => {
  const { node } = await attached(counter());
  inputId = -10;
  const [host] = inSubgraph(node, ['prompt'], [{ prompt: 'OLD' }]);
  inputId = '-10';
  node.queue();
  assert.equal(hostValue(host, 'prompt'), 'prompt 1');
});

test('a control shown on the subgraph is the one that counts', async () => {
  const engine = counter();
  const { node } = await attached(engine);
  inSubgraph(node, ['pose'], [{ pose: 'Off' }]);
  assert.equal(node.queue(), 'prompt 1');
  assert.equal(engine.calls[0].pose, 'Off');
  assert.equal(engine.calls[0].headwear, 'Random');
});

test('Keep shown on the subgraph protects the text', async () => {
  const engine = counter();
  const { node } = await attached(engine);
  inSubgraph(node, ['new_prompt'], [{ new_prompt: 'Keep' }]);
  node.w('prompt').value = 'my own text';
  assert.equal(node.queue(), 'my own text');
  assert.equal(engine.calls.length, 0);
});

test('a prompt fed to the subgraph from another node is skipped', async () => {
  const engine = counter();
  const { node } = await attached(engine);
  inSubgraph(node, ['prompt'], [{ prompt: 'x', linked: ['prompt'] }]);
  node.queue();
  assert.equal(engine.calls.length, 0);
});

test('two copies of a subgraph each get their own prompt', async () => {
  const engine = counter();
  const { node } = await attached(engine);
  const [a, b] = inSubgraph(node, ['prompt', 'pose'], [{ prompt: '', pose: 'Off' }, { prompt: '', pose: 'Always' }]);
  node.queue();
  assert.deepEqual([hostValue(a, 'prompt'), hostValue(b, 'prompt')], ['prompt 1', 'prompt 2']);
  assert.deepEqual(engine.calls.map((c) => c.pose), ['Off', 'Always']);
});

test('a bypassed subgraph is skipped', async () => {
  const engine = counter();
  const { node } = await attached(engine);
  inSubgraph(node, ['prompt'], [{ prompt: 'x', mode: 4 }]);
  node.queue();
  assert.equal(engine.calls.length, 0);
});

test('fields shown through two levels of subgraphs', async () => {
  const { node } = await attached(counter());
  const [inner] = inSubgraph(node, ['prompt'], [{ prompt: 'OLD' }]);
  const [outer] = inSubgraph(inner, ['prompt'], [{ prompt: 'OLD' }]);
  inner.inputs = [{ name: 'prompt', link: 1 }];
  node.graph.rootGraph = outer.graph;
  node.queue();
  assert.equal(hostValue(outer, 'prompt'), 'prompt 1');
});

test('Generate writes to the prompt shown on the subgraph', async () => {
  const { node } = await attached(counter());
  const [host] = inSubgraph(node, ['prompt'], [{ prompt: 'OLD' }]);
  await node.w('Generate').callback();
  assert.equal(hostValue(host, 'prompt'), 'prompt 1');
});

// ---- loadEngine with the real engine files ---------------------------------
const realFetch = globalThis.fetch;
const [realLog, realWarn] = [console.log, console.warn];
let fetched = [];
const importModule = async (url) => { fetched.push(url); return url.endsWith('preferences.js') ? preferences : {}; };
function stubFetch(missing) {
  fetched = [];
  globalThis.fetch = async (url) => {
    fetched.push(url);
    if (url.endsWith(missing)) return new Response('', { status: 404 });
    return new Response(await read(url.slice(BASE.length + 1)));
  };
}
before(async () => {
  globalThis.window = globalThis;
  console.log = console.warn = () => {};
  for (const file of ['data-loader.js', 'generator.js']) vm.runInThisContext(await read(file));
});
afterEach(() => { globalThis.fetch = realFetch; console.log = realLog; console.warn = realWarn; });

async function engineWithSpy() {
  stubFetch();
  const engine = await loadEngine(BASE, importModule);
  const seen = [];
  const original = PromptGenerator.prototype.generatePromptSync;
  PromptGenerator.prototype.generatePromptSync = function spy(prefs) { seen.push({ ...prefs }); return original.call(this, prefs); };
  return { engine, seen, restore: () => { PromptGenerator.prototype.generatePromptSync = original; } };
}
const defaults = () => Object.fromEntries(fakeNode().widgets.map((w) => [w.name, w.value]));

test('loadEngine fetches from baseUrl', async () => {
  stubFetch();
  const engine = await loadEngine(BASE, importModule);
  assert.ok(fetched.length > 20);
  for (const url of fetched) assert.ok(url.startsWith(`${BASE}/`), url);
  assert.ok(engine.generate(defaults()).trim());
});

test('labels map to preferences', async () => {
  const { engine, seen, restore } = await engineWithSpy();
  try { engine.generate({ ...defaults(), lighting_mood: 'Daylight', semantic: true }); } finally { restore(); }
  assert.equal(seen[0].lightingMood, 'bright');
  assert.equal(seen[0].semanticStack, true);
});

test('default fields give the web app default preferences', async () => {
  const { engine, seen, restore } = await engineWithSpy();
  try { engine.generate(defaults()); } finally { restore(); }
  assert.deepEqual(seen[0], preferences.buildPreferences(preferences.defaultValues(), false));
});

test('unknown label uses the default', async () => {
  const { engine, seen, restore } = await engineWithSpy();
  try { engine.generate({ ...defaults(), pose: 'Gone' }); } finally { restore(); }
  assert.equal(seen[0].poseControl, 'medium');
});

test('loadEngine rejects when one data file is missing', async () => {
  stubFetch('poses.json');
  const realError = console.error;
  console.error = () => {};
  try { await assert.rejects(loadEngine(BASE, importModule), /poses\.json/); } finally { console.error = realError; }
});
