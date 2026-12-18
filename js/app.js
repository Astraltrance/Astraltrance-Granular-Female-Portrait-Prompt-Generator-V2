import { THEME_ORDER, THEME_NAMES, initTheme } from './theme.js';
import { renderModules } from './render.js';

const $ = (s) => document.querySelector(s);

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
const theme = initTheme(document, localStorage, (q) => window.matchMedia(q), ({ choice, key }) => {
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
document.addEventListener('change', (e) => {
  const mod = e.target.closest('[data-module]');
  if (mod) { lastModule = mod.dataset.module; redrawSpokes(); }
});
