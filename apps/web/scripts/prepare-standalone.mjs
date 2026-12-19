import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Next.js `output: 'standalone'` emits only the server and traced
// `node_modules`. Copy the browser assets into that directory so the emitted
// server can run by itself for both the normal and e2e `distDir`.
const webDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = process.env.NEXT_DIST_DIR ?? '.next';
const standaloneDir = resolve(webDir, distDir, 'standalone');
const serverFile = resolve(standaloneDir, 'server.js');
const staticSource = resolve(webDir, distDir, 'static');
const staticDestination = resolve(standaloneDir, distDir, 'static');
const publicSource = resolve(webDir, 'public');
const publicDestination = resolve(standaloneDir, 'public');

if (!existsSync(serverFile)) {
  throw new Error(`prepare-standalone: ${serverFile} is missing; run next build with output: 'standalone'`);
}
if (!existsSync(staticSource)) {
  throw new Error(`prepare-standalone: ${staticSource} is missing; run next build first`);
}

rmSync(staticDestination, { recursive: true, force: true });
mkdirSync(dirname(staticDestination), { recursive: true });
cpSync(staticSource, staticDestination, { recursive: true });

// `public` is optional in this app; copy it only when it exists and always
// remove any stale copy so incremental builds do not keep deleted assets.
rmSync(publicDestination, { recursive: true, force: true });
if (existsSync(publicSource)) {
  cpSync(publicSource, publicDestination, { recursive: true });
}
