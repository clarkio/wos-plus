import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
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

if (typeof process.env.CORS_ALLOWED_ORIGINS !== 'string' || process.env.CORS_ALLOWED_ORIGINS.trim() === '') {
  throw new Error('Missing CORS_ALLOWED_ORIGINS. Set it as a Cloudflare Builds variable.');
}

const result = spawnSync(process.execPath, [cfEntrypoint, ...cfArgs, ...extraArgs], {
  cwd: projectRoot,
  env: process.env,
  stdio: 'inherit',
});

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
