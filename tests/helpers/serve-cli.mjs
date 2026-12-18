import { fileURLToPath } from 'node:url';
import { startServer } from './server.mjs';
const root = fileURLToPath(new URL('../../', import.meta.url));
const { url } = await startServer(root, Number(process.env.PORT || 8080));
console.log(`Serving ${root} at ${url}`);
