import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cfEntrypoint = resolve(projectRoot, 'node_modules/cf/bin/cf');
const command = process.argv[2];
const extraArgs = process.argv.slice(3).filter((arg) => arg !== '--');

const cfArgs = command === 'version'
    ? ['workers', 'versions', 'create']
    : null;

if (!cfArgs) {
  throw new Error('Expected version as the command.');
}

process.env.CF_SEND_TELEMETRY = '0';

let secretsFile;
let tempDir;

if (typeof process.env.CORS_ALLOWED_ORIGINS === 'string' && process.env.CORS_ALLOWED_ORIGINS.trim() !== '') {
  tempDir = mkdtempSync(join(tmpdir(), 'wos-plus-worker-secrets-'));
  secretsFile = join(tempDir, 'secrets.json');
  const envSecrets = Object.fromEntries(
    ['SUPABASE_URL', 'SUPABASE_KEY', 'CORS_ALLOWED_ORIGINS']
      .filter((name) => typeof process.env[name] === 'string' && process.env[name].trim() !== '')
      .map((name) => [name, process.env[name]]),
  );
  writeFileSync(secretsFile, JSON.stringify(envSecrets), { mode: 0o600 });
} else if (existsSync(resolve(projectRoot, '.dev.vars'))) {
  secretsFile = resolve(projectRoot, '.dev.vars');
} else {
  throw new Error('Missing CORS_ALLOWED_ORIGINS. Set it as a Cloudflare Builds secret or copy .dev.vars.example to .dev.vars.');
}

try {
  const result = spawnSync(process.execPath, [cfEntrypoint, ...cfArgs, ...extraArgs, '--secrets-file', secretsFile], {
    cwd: projectRoot,
    env: process.env,
    stdio: 'inherit',
  });

  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  if (tempDir) rmSync(tempDir, { recursive: true, force: true });
}
