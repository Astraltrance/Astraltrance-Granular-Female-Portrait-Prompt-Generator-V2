// Node logic without any ComfyUI imports, so it can be tested on its own. Importing it has no side effects.

const LOADING = 'Prompt data is still loading. Try again in a moment.';
export const LOAD_FAILED = 'Prompt engine failed to load. Restart ComfyUI and reload the page.';
const CREATE_FAILED = 'Could not create a prompt. Try again.';
const SKIPPED_MODES = [2, 4]; // LiteGraph: muted, bypassed

const SUBGRAPH_INPUT = '-10'; // LiteGraph: origin_id of a link that comes from the subgraph's own input

const fieldName = (control) => control.name.replaceAll('-', '_');

/** Loads the web app's engine and data. Rejects if any file is missing. */
export async function loadEngine(baseUrl, importModule = (url) => import(url)) {
  const [{ CONTROLS, buildPreferences }] = await Promise.all(
    ['js/preferences.js', 'data-loader.js', 'generator.js'].map((file) => importModule(`${baseUrl}/${file}`)),
  );
  const { DataLoader, PromptGenerator } = window;

  class NodeDataLoader extends DataLoader {
    // The original fetches relative to the page and hides failures.
    async _loadFile(filename) {
      const response = await fetch(`${baseUrl}/data/${filename}`);
      if (!response.ok) throw new Error(`${filename}: HTTP ${response.status}`);
      const data = await response.json();
      if (!Object.keys(data).length) throw new Error(`${filename} is empty`);
      this.data[filename.replace('.json', '')] = data;
    }
  }
  const loader = new NodeDataLoader();
  await loader.loadAllData();
  const generator = new PromptGenerator(loader);

  return {
    controls: CONTROLS,
    generate(fields) {
      const values = Object.fromEntries(CONTROLS.map((c) => {
        const option = c.options.find((o) => o.label === fields[fieldName(c)]);
        return [c.name, option ? option.value : c.default];
      }));
      return generator.generatePromptSync(buildPreferences(values, fields.semantic));
    },
  };
}

/** Tracks loading so that queueing can check it without waiting. `done` never rejects. */
export function createEngineState(promise) {
  const state = { status: 'loading', engine: null };
  state.done = promise.then(
    (engine) => { state.engine = engine; state.status = 'ready'; },
    (error) => { console.error('[Aurora]', error); state.status = 'failed'; },
  );
  return state;
}

/** Every way from the node's graph out to the root, as lists of subgraph nodes, innermost first. */
function hostPaths(graph) {
  const root = graph?.rootGraph;
  if (!root || root === graph) return [[]];
  const hosts = [];
  const seen = new Set();
  const visit = (g) => {
    if (seen.has(g)) return;
    seen.add(g);
    for (const n of g.nodes) {
      if (!n.isSubgraphNode?.()) continue;
      if (n.subgraph === graph) hosts.push(n);
      visit(n.subgraph);
    }
  };
  visit(root);
  return hosts.flatMap((host) => hostPaths(host.graph).map((path) => [host, ...path]));
}

/** The widget that decides a field's value (a subgraph can show it on the outside), and whether another node feeds it. */
function findField(node, name, path) {
  let widget = node.widgets.find((w) => w.name === name);
  let input = node.inputs?.find((i) => i.widget?.name === name);
  let { graph } = node;
  for (const host of path) {
    if (input?.link == null) break;
    const link = graph.getLink(input.link);
    if (String(link?.origin_id) !== SUBGRAPH_INPUT) break;
    const slot = graph.inputs[link.origin_slot];
    input = host.inputs.find((i) => i.name === slot.name);
    widget = (input && host.getWidgetFromSlot(input)) ?? widget;
    graph = host.graph;
  }
  return { widget, connected: input?.link != null };
}

/** Adds the Generate button and makes a new prompt before every queued job. */
export function attachAurora(node, state, notify) {
  const widget = (name) => node.widgets.find((w) => w.name === name);
  const names = node.widgets.map((w) => w.name);

  /** Writes a new prompt. Returns false, after telling the user, if there is none to write. */
  function generate(path) {
    if (state.status !== 'ready') {
      notify(state.status === 'loading' ? LOADING : LOAD_FAILED);
      return false;
    }
    try {
      const fields = Object.fromEntries(names.map((name) => [name, findField(node, name, path).widget.value]));
      findField(node, 'prompt', path).widget.value = state.engine.generate(fields);
      return true;
    } catch (error) {
      console.error('[Aurora]', error);
      notify(CREATE_FAILED);
      return false;
    }
  }

  // ComfyUI calls this once per queued job and reads the widgets right after, without waiting: keep it synchronous.
  widget('prompt').beforeQueued = () => {
    for (const path of hostPaths(node.graph)) {
      if ([node, ...path].some((n) => SKIPPED_MODES.includes(n.mode))) continue;
      const prompt = findField(node, 'prompt', path);
      if (prompt.connected || findField(node, 'new_prompt', path).widget.value !== 'Every run') continue;
      // An empty prompt stops the job in Python; an old one would run unnoticed.
      if (!generate(path)) prompt.widget.value = '';
    }
  };

  // Last on purpose: ComfyUI saves widget values by position, so a button between fields could shift them.
  const button = node.addWidget('button', 'Generate', null, async () => {
    await state.done;
    for (const path of hostPaths(node.graph)) generate(path);
  }, { serialize: false });
  button.serialize = false;

  widget('semantic').label = 'Semantic';
  widget('new_prompt').label = 'New prompt';
  const onLoaded = () => {
    if (state.status === 'failed') button.disabled = true;
    for (const c of state.engine?.controls ?? []) {
      const w = widget(fieldName(c));
      if (w) w.label = c.label;
    }
  };
  if (state.status === 'loading') state.done.then(onLoaded); else onLoaded();
}
