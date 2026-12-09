import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const pkg = JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf8'));
const zipName = `${pkg.name}-v${pkg.version}.zip`;
const zipPath = resolve(rootDir, zipName);

rmSync(zipPath, { force: true });

if (process.platform === 'win32') {
  execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      `Compress-Archive -Path '${resolve(rootDir, 'dist')}\\*' -DestinationPath '${zipPath}' -Force`
    ],
    { stdio: 'inherit' }
  );
} else {
  execFileSync('zip', ['-r', zipPath, '.'], {
    cwd: resolve(rootDir, 'dist'),
    stdio: 'inherit'
  });
}

console.log(`Created CWS package: ${zipName}`);
