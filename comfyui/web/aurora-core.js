// Node logic without any ComfyUI imports, so it can be tested on its own. Importing it has no side effects.

const LOADING = 'Prompt data is still loading. Try again in a moment.';
export const LOAD_FAILED = 'Prompt engine failed to load. Restart ComfyUI and reload the page.';
const CREATE_FAILED = 'Could not create a prompt. Try again.';
const SKIPPED_MODES = [2, 4]; // LiteGraph: muted, bypassed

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

/** Adds the Generate button and makes a new prompt before every queued job. */
export function attachAurora(node, state, notify) {
  const widget = (name) => node.widgets.find((w) => w.name === name);
  const prompt = widget('prompt');

  /** Writes a new prompt. Returns false, after telling the user, if there is none to write. */
  function generate() {
    if (state.status !== 'ready') {
      notify(state.status === 'loading' ? LOADING : LOAD_FAILED);
      return false;
    }
    try {
      prompt.value = state.engine.generate(Object.fromEntries(node.widgets.map((w) => [w.name, w.value])));
      return true;
    } catch (error) {
      console.error('[Aurora]', error);
      notify(CREATE_FAILED);
      return false;
    }
  }

  // ComfyUI calls this once per queued job and reads the widgets right after, without waiting: keep it synchronous.
  prompt.beforeQueued = () => {
    const connected = node.inputs?.some((i) => i.widget?.name === 'prompt' && i.link != null);
    if (widget('new_prompt').value !== 'Every run' || SKIPPED_MODES.includes(node.mode) || connected) return;
    // An empty prompt stops the job in Python; an old one would run unnoticed.
    if (!generate()) prompt.value = '';
  };

  // Last on purpose: ComfyUI saves widget values by position, so a button between fields could shift them.
  const button = node.addWidget('button', 'Generate', null, async () => {
    await state.done;
    generate();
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
