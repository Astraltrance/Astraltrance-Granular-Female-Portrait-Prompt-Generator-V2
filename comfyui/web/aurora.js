import { app } from '../../scripts/app.js';
import { api } from '../../scripts/api.js';
import { LOAD_FAILED, attachAurora, createEngineState, loadEngine } from './aurora-core.js';

const notify = (detail) => app.extensionManager.toast.add({
  severity: 'error', summary: 'Aurora Portrait Prompter', detail, life: 8000,
});

const state = createEngineState(loadEngine(api.apiURL('/aurora-prompter')));
state.done.then(() => { if (state.status === 'failed') notify(LOAD_FAILED); });

app.registerExtension({
  name: 'aurora.portrait-prompter',
  nodeCreated(node) {
    if (node.comfyClass === 'AuroraPortraitPrompter') attachAurora(node, state, notify);
  },
});
