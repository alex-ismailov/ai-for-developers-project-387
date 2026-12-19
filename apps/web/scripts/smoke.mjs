import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const webDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = process.env.NEXT_DIST_DIR ?? '.next';
const HOSTNAME = '127.0.0.1';
const PORT = 3000;
const API_BASE_URL = process.env.API_BASE_URL ?? 'http://127.0.0.1:8000';
const NEXT_PUBLIC_API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? API_BASE_URL;

const run = (command, args, options = {}) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', ...options });
    child.on('error', reject);
    child.on('exit', (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`${command} ${args.join(' ')} exited with ${code ?? signal}`));
    });
  });

await run('pnpm', ['build'], {
  cwd: webDir,
  env: {
    ...process.env,
    NEXT_DIST_DIR: distDir,
    NEXT_PUBLIC_API_BASE_URL,
  },
});

const serverPath = resolve(webDir, distDir, 'standalone', 'server.js');
const server = spawn(process.execPath, [serverPath], {
  cwd: webDir,
  env: {
    ...process.env,
    API_BASE_URL,
    HOSTNAME,
    NODE_ENV: 'production',
    PORT: String(PORT),
  },
  stdio: 'inherit',
});

const waitForOk = async () => {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (server.exitCode !== null || server.signalCode !== null) {
      throw new Error(`smoke: standalone server exited before / was ready (${server.exitCode ?? server.signalCode})`);
    }
    try {
      const response = await fetch(`http://${HOSTNAME}:${PORT}/`);
      if (response.ok) {
        return;
      }
    } catch {}
    await sleep(1000);
  }
  throw new Error('smoke: / not ready');
};

const stopServer = async () => {
  if (server.exitCode !== null || server.signalCode !== null) {
    return;
  }
  const exited = new Promise(resolve => server.once('exit', resolve));
  server.kill('SIGTERM');
  const timer = setTimeout(() => {
    if (server.exitCode === null && server.signalCode === null) {
      server.kill('SIGKILL');
    }
  }, 5000);
  await exited;
  clearTimeout(timer);
};

try {
  await waitForOk();
  console.log('smoke ok');
} finally {
  await stopServer();
}
