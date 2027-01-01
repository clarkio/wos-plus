import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cfEntrypoint = resolve(projectRoot, 'node_modules/cf/bin/cf');
const secretNames = ['SUPABASE_URL', 'SUPABASE_KEY', 'CORS_ALLOWED_ORIGINS'];
const command = process.argv[2];
const extraArgs = process.argv.slice(3).filter((arg) => arg !== '--');

const cfArgs = command === 'deploy'
  ? ['deploy']
  : command === 'version'
    ? ['workers', 'versions', 'create']
    : null;

if (!cfArgs) {
  throw new Error('Expected deploy or version as the command.');
}

process.env.CF_SEND_TELEMETRY = '0';

const envSecrets = Object.fromEntries(secretNames.map((name) => [name, process.env[name]]));
const missingEnvSecrets = secretNames.filter((name) => {
  const value = envSecrets[name];
  return typeof value !== 'string' || value.trim() === '';
});

let secretsFile;
let tempDir;

if (missingEnvSecrets.length === 0) {
  tempDir = mkdtempSync(join(tmpdir(), 'wos-plus-worker-secrets-'));
  secretsFile = join(tempDir, 'secrets.json');
  writeFileSync(secretsFile, JSON.stringify(envSecrets), { mode: 0o600 });
} else if (existsSync(resolve(projectRoot, '.dev.vars'))) {
  secretsFile = resolve(projectRoot, '.dev.vars');
} else {
  throw new Error(
    `Missing deploy secrets: ${missingEnvSecrets.join(', ')}. Set them as Cloudflare Builds secrets or copy .dev.vars.example to .dev.vars.`,
  );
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
