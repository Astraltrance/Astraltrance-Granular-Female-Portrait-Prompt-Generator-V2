export const THEME_ORDER = ['auto', 'day', 'night', 'amber', 'red', 'green', 'blueprint', 'neon'];
export const THEME_NAMES = {
  auto: 'Auto', day: 'Day', night: 'Night', amber: 'Amber',
  red: 'Red', green: 'Green', blueprint: 'Blueprint', neon: 'Neon',
};
const KEY = 'reactor.theme';

/** Maps a user choice to a concrete palette key. */
export function resolveTheme(choice, prefersDark) {
  if (choice === 'auto') return prefersDark ? 'night' : 'day';
  return THEME_ORDER.includes(choice) ? choice : 'amber';
}

export function loadThemeChoice(storage) {
  try {
    const v = storage.getItem(KEY);
    return THEME_ORDER.includes(v) ? v : 'auto';
  } catch { return 'auto'; }
}

export function saveThemeChoice(storage, choice) {
  try { storage.setItem(KEY, choice); } catch { /* storage unavailable: keep in memory only */ }
}

/**
 * Applies the stored theme to <html data-theme> and keeps Auto in step with the OS.
 * onChange(state) is called after every change.
 */
export function initTheme(doc, storage, matchMedia, onChange = () => {}) {
  const mq = matchMedia('(prefers-color-scheme: dark)');
  let choice = loadThemeChoice(storage);
  const apply = () => {
    doc.documentElement.dataset.theme = resolveTheme(choice, mq.matches);
    onChange(api.current());
  };
  const api = {
    set(next) { choice = THEME_ORDER.includes(next) ? next : 'auto'; saveThemeChoice(storage, choice); apply(); },
    current: () => ({ choice, key: doc.documentElement.dataset.theme }),
  };
  mq.addEventListener('change', () => { if (choice === 'auto') apply(); });
  apply();
  return api;
}
