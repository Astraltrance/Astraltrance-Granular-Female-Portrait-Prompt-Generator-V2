import { THEME_ORDER, THEME_NAMES, initTheme } from './theme.js';
import { renderModules } from './render.js';

const $ = (s) => document.querySelector(s);

// Reading localStorage itself throws when the browser blocks site storage; run without persistence then.
let store = null;
try { store = window.localStorage; } catch { store = null; }

// Scale the 1440×900 scene to the window.
function fit() {
  const s = Math.min(window.innerWidth / 1440, window.innerHeight / 900);
  document.documentElement.style.setProperty('--scale', String(s));
}
window.addEventListener('resize', fit);
fit();

renderModules(document);

const switcher = $('#theme-switch');
for (const key of THEME_ORDER) {
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.themeChoice = key; b.textContent = THEME_NAMES[key];
  switcher.append(b);
}
const theme = initTheme(document, store, (q) => window.matchMedia(q), ({ choice, key }) => {
  for (const b of switcher.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.themeChoice === choice));
  $('#sb-theme').textContent = (choice === 'auto' ? `AUTO/${THEME_NAMES[key]}` : THEME_NAMES[key]).toUpperCase();
});
switcher.addEventListener('click', (e) => {
  const b = e.target.closest('[data-theme-choice]');
  if (b) theme.set(b.dataset.themeChoice);
});

// Spokes from the hub to every module; the last changed module lights up.
import { computeSpokes, drawSpokes, moduleRects } from './spokes.js';
const CENTER = { x: 720, y: 466 };
let lastModule = null;
const redrawSpokes = () => drawSpokes($('#reactor'), computeSpokes(CENTER, moduleRects(document)), lastModule);
redrawSpokes();
window.addEventListener('resize', redrawSpokes);
// Module heights change when web fonts arrive or content grows; keep spoke ends on the modules.
if ('ResizeObserver' in window) {
  const ro = new ResizeObserver(() => redrawSpokes());
  for (const m of document.querySelectorAll('#scene > .module')) ro.observe(m);
}
document.addEventListener('change', (e) => {
  const mod = e.target.closest('[data-module]');
  if (mod) { lastModule = mod.dataset.module; redrawSpokes(); }
});

// ---- Generate flow -------------------------------------------------------
import { buildPreferences } from './preferences.js';
import { readValues } from './render.js';
import { countStats } from './text.js';
import { createLog } from './log.js';
import { playGenerateFx } from './fx.js';

const out = $('#prompt-output');
const actionButtons = () => [$('#generate-btn'), $('#batch-run'), ...document.querySelectorAll('[data-preset]')];
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { generator: null, prompt: '', semantic: false, lastWasBatch: false, busy: false, logShown: 200 };
const LOG_PAGE = 200;
const log = createLog(store);
window.__reactor = state;

const PLACEHOLDER = out.placeholder;
function setStatus(s) {
  $('#core-status').textContent = s;
  $('#sb-core').textContent = s;
  // One polite live region announces status, and the counts once a prompt is ready (spec §10).
  const { chars, words } = countStats(out.value);
  $('#sr-status').textContent = s === 'READY' ? `READY, ${chars} characters, ${words} words` : s;
  if (s !== 'FAULT') {
    document.documentElement.classList.remove('fault');
    $('#statusbar .on').textContent = '● SYS ONLINE';
    out.placeholder = PLACEHOLDER;
  }
}
/** FAULT state (spec §10): accent-coloured status, a message in the hub, no effects. */
function fault(message) {
  setStatus('FAULT');
  document.documentElement.classList.add('fault');
  $('#statusbar .on').textContent = '● SYS FAULT';
  out.placeholder = message;
}
function setReady(ok) { for (const b of actionButtons()) b.disabled = !ok; }

function show(prompt) {
  state.prompt = prompt;
  out.value = prompt;
  updateCounts();
}
function updateCounts() {
  const { chars, words } = countStats(out.value);
  $('#char-count').textContent = `${chars} ch`;
  $('#word-count').textContent = `${words} w`;
  const has = out.value.trim().length > 0;
  $('#copy-btn').disabled = !has;
  $('#download-btn').disabled = !has;
}

export function renderLog() {
  const list = $('#log-list');
  const entries = log.list();
  $('#log-empty').hidden = entries.length > 0;
  const remaining = entries.length - state.logShown;
  const more = $('#log-more');
  more.hidden = remaining <= 0;
  more.textContent = `Show ${Math.min(LOG_PAGE, Math.max(remaining, 0))} more`;
  list.replaceChildren(...entries.slice(0, state.logShown).map((e) => {
    const li = document.createElement('li');
    li.dataset.id = e.id;
    const b = document.createElement('button');
    b.type = 'button';
    b.disabled = state.busy;
    const ts = document.createElement('span'); ts.className = 'ts';
    ts.textContent = new Date(e.ts).toTimeString().slice(0, 8);
    const t = document.createElement('span'); t.className = 'txt';
    t.textContent = e.text.length > 80 ? `${e.text.slice(0, 80)}…` : e.text;
    b.append(ts, t); li.append(b);
    return li;
  }));
}

async function run(produce) {
  if (!state.generator) return;
  setStatus('WORKING');
  try {
    const prompt = await produce();
    show(prompt);
    log.add(prompt);
    state.lastWasBatch = false;
    renderLog();
    setStatus('READY');
    playGenerateFx(document, { reducedMotion: reducedMotion() });
  } catch (err) {
    console.error(err);
    fault('Generation failed. Try again.');
  }
}

const generate = () => run(() => state.generator.generatePrompt(buildPreferences(readValues(document), state.semantic)));
function generatePreset(theme) {
  const overrides = { semanticStack: state.semantic };
  if (theme === 'natural' || theme === 'fantasy') overrides.lightingMood = 'bright'; // as V1
  return run(() => state.generator.generateThemed(theme, overrides));
}

$('#generate-btn').addEventListener('click', generate);
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); if (!$('#generate-btn').disabled) generate(); }
});
for (const b of document.querySelectorAll('[data-preset]')) b.addEventListener('click', () => generatePreset(b.dataset.preset));
out.addEventListener('input', () => {
  state.prompt = out.value;
  state.lastWasBatch = false;
  updateCounts();
  if (state.generator && !document.documentElement.classList.contains('fault')) setStatus(out.value.trim() ? 'READY' : 'IDLE');
});

/** What Copy and Download hand out: the whole last batch when the hub shows a batch result. */
function outputText() {
  const batch = state.lastWasBatch ? log.lastBatch() : [];
  return batch.length ? batch.map((e) => e.text).join('\n\n') : out.value;
}

$('#semantic-toggle').addEventListener('click', (e) => {
  state.semantic = !state.semantic;
  e.currentTarget.setAttribute('aria-pressed', String(state.semantic));
  e.currentTarget.textContent = `Semantic: ${state.semantic ? 'on' : 'off'}`;
  if (state.generator && state.prompt && !state.lastWasBatch) {
    show(state.generator.transformPromptFormat(state.prompt, { semanticStack: state.semantic }));
  }
});

$('#copy-btn').addEventListener('click', async (e) => {
  const b = e.currentTarget;
  const text = outputText();
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch { ok = copyFallback(text); }
  b.textContent = ok ? 'Copied' : 'Failed';
  setTimeout(() => { b.textContent = 'Copy'; }, 1500);
});

/** execCommand copy for browsers without the async clipboard (e.g. plain-HTTP LAN addresses), as V1. */
function copyFallback(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
  document.body.append(ta);
  ta.focus(); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  out.focus({ preventScroll: true });
  return ok;
}

function downloadText(text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  a.download = `prompt-batch-${new Date().toISOString().slice(0, 10)}.txt`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$('#download-btn').addEventListener('click', () => {
  const text = outputText();
  if (text.trim()) downloadText(text);
});

// ---- Log panel and batch -------------------------------------------------
$('#log-list').addEventListener('click', (e) => {
  const li = e.target.closest('li[data-id]');
  const entry = li && log.get(li.dataset.id);
  if (!entry || state.busy) return;
  show(entry.text);
  state.lastWasBatch = false;
  if (state.generator && !document.documentElement.classList.contains('fault')) setStatus('READY');
});
$('#log-more').addEventListener('click', () => { state.logShown += LOG_PAGE; renderLog(); });
function setBusy(b) {
  state.busy = b;
  for (const btn of document.querySelectorAll('#log-list button')) btn.disabled = b;
}

function batchSize() {
  const input = $('#batch-size');
  const n = Number.parseInt(input.value, 10);
  const v = Number.isFinite(n) ? Math.min(1000, Math.max(1, n)) : 10;
  input.value = String(v);
  $('#batch-run').textContent = `Run ×${v}`;
  return v;
}
$('#batch-size').addEventListener('change', batchSize);

/** Generates `count` prompts with the current controls; all land in the log as one batch. */
export async function runBatch(count) {
  if (!state.generator) return [];
  const prefs = buildPreferences(readValues(document), state.semantic);
  const big = count > 100;
  const texts = [];
  setReady(false);
  setBusy(true);
  setStatus('WORKING');
  try {
    for (let i = 0; i < count; i++) {
      texts.push(await state.generator.generatePrompt({ ...prefs }));
      if (big && (i + 1) % 25 === 0) {
        $('#sb-extra').textContent = `BATCH ${i + 1}/${count}`;
        await new Promise((r) => requestAnimationFrame(() => r()));
      }
    }
    log.addMany(texts, `b${Date.now().toString(36)}`);
    state.lastWasBatch = true;
    show(texts.at(-1));
    renderLog();
    setStatus('READY');
    playGenerateFx(document, { reducedMotion: reducedMotion() });
  } catch (err) {
    console.error(err);
    fault('Batch failed. Try again.');
  } finally {
    $('#sb-extra').textContent = '';
    setBusy(false);
    setReady(true);
  }
  return texts;
}
$('#batch-run').addEventListener('click', () => runBatch(batchSize()));

async function boot() {
  setReady(false);
  setStatus('BOOT');
  renderLog();
  updateCounts();
  try {
    const loader = new window.DataLoader();
    await loader.loadAllData();
    // DataLoader swallows per-file failures and stores {} instead; treat any empty file as a fault.
    const missing = loader.getFileList().filter((f) => !Object.keys(loader.data[f.replace('.json', '')] || {}).length);
    if (missing.length) {
      fault(`Prompt data failed to load (${missing.length} of ${loader.getFileList().length} files). Reload the page.`);
      $('#sb-extra').textContent = `DATA MISSING ${missing.length}/${loader.getFileList().length}`;
      return;
    }
    state.generator = new window.PromptGenerator(loader);
    setStatus('IDLE');
    setReady(true);
  } catch (err) {
    console.error(err);
    fault('Prompt data failed to load. Reload the page.');
  }
}
boot();

// ---- Monologue easter egg (kept from V1) ---------------------------------
import { createMonologue } from './monologue.js';
const monologue = createMonologue($('#monologue'));
$('#monologue-btn').addEventListener('click', () => monologue.toggle());
