import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Playwright's Chromium needs system libraries. CI installs them with
// `playwright install --with-deps` (root + apt); the Dev Container bakes them
// into Dockerfile.dev. A sandbox without passwordless sudo can still run the
// same browser by unpacking the Debian packages into a user cache and pointing
// `LD_LIBRARY_PATH` at them — no API stubs, no weakened test.
//
// Package names mirror Playwright's `debian13-x64.chromium` native-deps list.
const PACKAGES = [
  'libasound2t64',
  'libatk-bridge2.0-0t64',
  'libatk1.0-0t64',
  'libatspi2.0-0t64',
  'libcairo2',
  'libcups2t64',
  'libdbus-1-3',
  'libdrm2',
  'libgbm1',
  'libglib2.0-0t64',
  'libnspr4',
  'libnss3',
  'libpango-1.0-0',
  'libx11-6',
  'libxcb1',
  'libxcomposite1',
  'libxdamage1',
  'libxext6',
  'libxfixes3',
  'libxkbcommon0',
  'libxrandr2',
  'libfontconfig1',
  'libfreetype6',
  'fonts-liberation',
];
const CACHE_VERSION = 'debian13-chromium-v1';

const webDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cacheDir = join(process.env.XDG_CACHE_HOME ?? join(homedir(), '.cache'), 'playwright-system-deps');
const rootDir = join(cacheDir, 'root');
const marker = join(cacheDir, CACHE_VERSION);

const run = (command, args, options = {}) => {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options });
  if (result.error) {
    throw result.error;
  }
  return result.status ?? 1;
};

const isInstalled = packageName => {
  const result = spawnSync('dpkg-query', ['-W', '-f=${Status}', packageName], { encoding: 'utf8' });
  return result.status === 0 && result.stdout.trim() === 'install ok installed';
};

const aptOptions = () => [
  '-o',
  `Dir::State::lists=${join(cacheDir, 'lists')}`,
  '-o',
  `Dir::Cache=${join(cacheDir, 'apt-cache')}`,
  '-o',
  `Dir::Cache::archives=${join(cacheDir, 'apt-cache', 'archives')}`,
  '-o',
  `APT::Sandbox::User=${process.env.USER ?? 'app'}`,
];

const dependencyClosure = () => {
  const seen = new Set();
  const queue = [...PACKAGES];
  while (queue.length > 0) {
    const packageName = queue.shift();
    if (!packageName || seen.has(packageName) || packageName.startsWith('<')) {
      continue;
    }
    seen.add(packageName);
    if (isInstalled(packageName)) {
      continue;
    }

    const result = spawnSync('apt-cache', [...aptOptions(), 'depends', packageName], {
      encoding: 'utf8',
    });
    if (result.status !== 0) {
      throw new Error(`apt-cache depends ${packageName} failed`);
    }
    for (const line of result.stdout.split('\n')) {
      const match = line.match(/^\s+(?:Pre)?Depends:\s+(.+)$/);
      if (!match) {
        continue;
      }
      const dependency = match[1].replace(/\s*\(.*\)$/, '').trim();
      if (dependency.startsWith('<')) {
        continue;
      }
      queue.push(dependency);
    }
  }
  return [...seen].filter(packageName => !isInstalled(packageName));
};

const ensureDependencies = () => {
  if (PACKAGES.every(isInstalled)) {
    return undefined;
  }
  if (!existsSync(marker) || !existsSync(rootDir)) {
    process.stderr.write(`Installing Playwright system libraries into ${cacheDir} (no root required)...\n`);
    for (const dir of [
      join(cacheDir, 'lists', 'partial'),
      join(cacheDir, 'apt-cache', 'archives', 'partial'),
      join(cacheDir, 'debs'),
      rootDir,
    ]) {
      mkdirSync(dir, { recursive: true });
    }

    if (run('apt-get', [...aptOptions(), 'update']) !== 0) {
      throw new Error('apt-get update failed');
    }
    const packages = dependencyClosure();
    if (
      packages.length > 0 &&
      run('apt-get', [...aptOptions(), 'download', ...packages], { cwd: join(cacheDir, 'debs') }) !== 0
    ) {
      throw new Error('apt-get download failed');
    }
    for (const deb of readdirSync(join(cacheDir, 'debs')).filter(name => name.endsWith('.deb'))) {
      if (run('dpkg-deb', ['-x', join(cacheDir, 'debs', deb), rootDir]) !== 0) {
        throw new Error(`dpkg-deb -x ${deb} failed`);
      }
    }
    writeFileSync(marker, `${CACHE_VERSION}\n`);
  }

  const libraryPath = [
    join(rootDir, 'usr', 'lib', 'x86_64-linux-gnu'),
    join(rootDir, 'lib', 'x86_64-linux-gnu'),
    join(rootDir, 'usr', 'lib'),
    join(rootDir, 'lib'),
  ].filter(existsSync);
  return libraryPath.join(':');
};

const env = { ...process.env };
const extraLibraryPath = process.env.CI ? undefined : ensureDependencies();
if (extraLibraryPath) {
  env.LD_LIBRARY_PATH = [extraLibraryPath, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  // The sandbox has no /etc/fonts, so Chromium's Skia font manager aborts on the
  // first font lookup. Point fontconfig at the unpacked config/fonts and a
  // writable cache; without a matching family Skia hits an unimplemented path.
  const fontConfig = join(cacheDir, 'fonts.conf');
  writeFileSync(
    fontConfig,
    `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">
<fontconfig>
  <cachedir>${join(cacheDir, 'fontconfig-cache')}</cachedir>
  <include ignore_missing="yes">${join(rootDir, 'usr', 'share', 'fontconfig', 'conf.avail')}</include>
  <dir>${join(rootDir, 'usr', 'share', 'fonts')}</dir>
</fontconfig>
`
  );
  env.FONTCONFIG_FILE = fontConfig;
  env.FONTCONFIG_PATH = join(rootDir, 'etc', 'fonts');
}

process.exit(run('pnpm', ['exec', 'playwright', 'test', ...process.argv.slice(2)], { cwd: webDir, env }));
