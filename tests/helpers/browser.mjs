import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startServer } from './server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
export const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** Opens the app in Chromium. Collects page errors in `errors`. */
export async function openPage(url, opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1440, height: 900 },
    reducedMotion: opts.reducedMotion || 'no-preference',
    colorScheme: opts.colorScheme || 'light',
    permissions: opts.permissions || [],
    acceptDownloads: true,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e));
  if (opts.beforeLoad) await opts.beforeLoad(page);
  await page.goto(url + (opts.path || ''));
  return { page, context, errors, close: () => browser.close() };
}

/** Starts a server for the repo root plus a page; returns both closers in one. */
export async function app(opts = {}) {
  const server = await startServer(ROOT);
  const p = await openPage(server.url, opts);
  return { ...p, url: server.url, close: async () => { await p.close(); await server.close(); } };
}

/** Waits until the generator finished booting (status leaves BOOT). */
export async function ready(page) {
  await page.waitForFunction(() => {
    const s = document.querySelector('#core-status');
    return s && s.textContent.trim() !== 'BOOT';
  }, null, { timeout: 15000 });
}
