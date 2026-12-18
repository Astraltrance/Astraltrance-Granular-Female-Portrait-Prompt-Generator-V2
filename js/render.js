import { CONTROLS } from './preferences.js';

/** Renders every control into its module: selects for A0, segmented radio rows for the rest. */
export function renderModules(root, controls = CONTROLS) {
  for (const c of controls) {
    const mod = root.querySelector(`[data-module="${c.module}"]`);
    if (c.kind === 'select') {
      const label = document.createElement('label');
      label.className = 'select-row';
      label.innerHTML = `<span class="row-label"></span><select id="${c.name}"></select>`;
      label.firstChild.textContent = c.label;
      const sel = label.querySelector('select');
      for (const o of c.options) sel.add(new Option(o.label, o.value, o.value === c.default, o.value === c.default));
      mod.append(label);
      continue;
    }
    const fs = document.createElement('fieldset');
    fs.className = 'seg-row';
    const legend = document.createElement('legend');
    legend.className = 'row-label';
    legend.textContent = c.label;
    const seg = document.createElement('div');
    seg.className = 'seg';
    for (const o of c.options) {
      const l = document.createElement('label');
      l.title = o.tip;
      const input = document.createElement('input');
      Object.assign(input, { type: 'radio', name: c.name, value: o.value, checked: o.value === c.default });
      const span = document.createElement('span');
      span.textContent = o.label;
      l.append(input, span);
      seg.append(l);
    }
    fs.append(legend, seg);
    mod.append(fs);
  }
}

/** Reads the current value of every control, keyed by control name. */
export function readValues(root, controls = CONTROLS) {
  const out = {};
  for (const c of controls) {
    out[c.name] = c.kind === 'select'
      ? root.querySelector(`#${c.name}`).value
      : root.querySelector(`input[name="${c.name}"]:checked`)?.value ?? c.default;
  }
  return out;
}
