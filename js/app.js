import { THEME_ORDER, THEME_NAMES, initTheme } from './theme.js';

const switcher = document.getElementById('theme-switch');
for (const key of THEME_ORDER) {
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.themeChoice = key; b.textContent = THEME_NAMES[key];
  switcher.append(b);
}
const theme = initTheme(document, localStorage, (q) => window.matchMedia(q), ({ choice }) => {
  for (const b of switcher.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.themeChoice === choice));
});
switcher.addEventListener('click', (e) => {
  const b = e.target.closest('[data-theme-choice]');
  if (b) theme.set(b.dataset.themeChoice);
});
