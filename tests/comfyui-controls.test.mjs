import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CONTROLS } from '../js/preferences.js';

// The node declares the web app's controls in Python; this keeps the two lists equal.
const fields = () => Object.entries(JSON.parse(execFileSync('python3', ['-B', '-c',
  'import json, node; print(json.dumps(node.AuroraPortraitPrompter.INPUT_TYPES()["required"]))'],
{ encoding: 'utf8', cwd: fileURLToPath(new URL('../comfyui/', import.meta.url)) })));

test('the node has the same controls as the web app', () => {
  const expected = CONTROLS.map((c) => {
    const tooltip = c.options.filter((o) => o.tip).map((o) => `${o.label}: ${o.tip}`).join('\n');
    return [c.name.replaceAll('-', '_'), [c.options.map((o) => o.label), {
      default: c.options.find((o) => o.value === c.default).label,
      socketless: true,
      ...(tooltip && { tooltip }),
    }]];
  });
  assert.deepEqual(fields().slice(0, CONTROLS.length), expected);
});

test('semantic, new_prompt and prompt come last', () => {
  const rest = fields().slice(CONTROLS.length);
  assert.deepEqual(rest.map(([name]) => name), ['semantic', 'new_prompt', 'prompt']);
  const [semantic, newPrompt] = rest.map(([, spec]) => spec);
  assert.equal(semantic[0], 'BOOLEAN');
  assert.deepEqual([semantic[1].default, semantic[1].label_on, semantic[1].label_off, semantic[1].socketless], [false, 'On', 'Off', true]);
  assert.deepEqual([newPrompt[0], newPrompt[1].default, newPrompt[1].socketless], [['Every run', 'Keep'], 'Every run', true]);
});
