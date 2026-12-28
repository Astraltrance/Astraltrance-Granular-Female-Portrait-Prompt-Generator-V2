import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), 'utf8');

/** A PromptGenerator with all data loaded from disk. Shares this process's Math, so tests can seed Math.random. */
export async function createEngine() {
  const context = { Math, console: { log() {}, warn() {}, error: console.error } };
  context.window = context;
  vm.createContext(context);
  for (const file of ['data-loader.js', 'generator.js']) vm.runInContext(await read(file), context, { filename: file });
  const loader = new context.DataLoader();
  for (const file of loader.getFileList()) loader.data[file.replace('.json', '')] = JSON.parse(await read(`data/${file}`));
  loader.isLoaded = true;
  return new context.PromptGenerator(loader);
}
