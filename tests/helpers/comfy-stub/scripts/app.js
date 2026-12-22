// The parts of ComfyUI's app that the node uses, with the real order of calls when a job is queued.
const extensions = [];
export const app = {
  toasts: [],
  registerExtension(extension) { extensions.push(extension); },
  extensionManager: { toast: { add: (toast) => app.toasts.push(toast) } },

  createNode(comfyClass, fields) {
    const node = {
      comfyClass, mode: 0, inputs: [], size: [400, 520],
      setSize(size) { this.size = size; },
      widgets: fields.map(([name, value]) => ({ name, value })),
      addWidget(type, name, value, callback, options) {
        const w = { type, name, value, callback, options };
        this.widgets.push(w);
        return w;
      },
    };
    for (const e of extensions) e.nodeCreated?.(node, app);
    return node;
  },
  async queue(node, count) {
    const jobs = [];
    for (let i = 0; i < count; i++) {
      for (const w of node.widgets) w.beforeQueued?.({ isPartialExecution: false });
      jobs.push(Object.fromEntries(node.widgets.filter((w) => w.options?.serialize !== false).map((w) => [w.name, w.value])));
      await null;
    }
    return jobs;
  },
  save: (node) => node.widgets.filter((w) => w.serialize !== false).map((w) => w.value),
  restore(node, values) { node.widgets.filter((w) => w.serialize !== false).forEach((w, i) => { w.value = values[i]; }); },
};
window.app = app;
