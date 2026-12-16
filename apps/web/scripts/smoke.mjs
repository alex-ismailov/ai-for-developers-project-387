import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const run = (command, args) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit' });
    child.on('exit', code => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`${command} ${args.join(' ')} exited with ${code}`));
    });
  });

await run('pnpm', ['exec', 'next', 'build']);

const server = spawn('pnpm', ['exec', 'next', 'start', '--hostname', '127.0.0.1', '--port', '3000'], {
  stdio: 'inherit',
});

const waitForOk = async () => {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    await sleep(1000);
    try {
      const response = await fetch('http://127.0.0.1:3000/');
      if (response.ok) {
        return;
      }
    } catch {}
  }
  throw new Error('smoke: / not ready');
};

try {
  await waitForOk();
  console.log('smoke ok');
} finally {
  server.kill('SIGTERM');
}
