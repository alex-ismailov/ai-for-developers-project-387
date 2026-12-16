import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// `next typegen` and `next build` rewrite the tracked `next-env.d.ts` to point
// at their own output directory. The committed file pins the `next dev` path,
// so restore it after the command instead of leaving a dirty working tree (or
// asking a human to `git checkout` it after every check).
const webDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = resolve(webDir, 'next-env.d.ts');
const repoRoot = execFileSync('git', ['-C', webDir, 'rev-parse', '--show-toplevel'], {
  encoding: 'utf8',
}).trim();
const committed = execFileSync('git', ['-C', repoRoot, 'show', 'HEAD:apps/web/next-env.d.ts'], {
  encoding: 'utf8',
});

const command = process.argv[2];
if (!command) {
  throw new Error('usage: with-next-env.mjs <shell command>');
}

let status = 1;
try {
  const result = spawnSync('sh', ['-c', command], { cwd: webDir, stdio: 'inherit' });
  status = result.status ?? 1;
} finally {
  if (readFileSync(file, 'utf8') !== committed) {
    writeFileSync(file, committed);
  }
}

process.exit(status);
