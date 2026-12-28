#!/usr/bin/env node
/**
 * The browser lane: builds the demo, then runs the Playwright specs in e2e/ over the demo's build and the consumer smoke's host
 * builds: every script in Chromium, the ones that press keys and move focus in Firefox and WebKit too, and the touch scripts on a
 * phone's screen (playwright.config.mjs). Its shots (the right-to-left walk, the forced-colors shot) go to the folder `--out` names.
 *
 *   node scripts/browser.mjs [--out <folder>] [any Playwright argument, e.g. --project touch, or --shard 1/2]
 *
 * Run `node scripts/smoke.mjs` first: the lane loads the host builds it leaves. The three browsers are installed once with
 * `npx playwright install chromium firefox webkit`.
 */
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTool } from './cli.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const at = args.indexOf('--out');
const out = resolve(at >= 0 ? args[at + 1] : join(root, 'test-results'));
const passed = at >= 0 ? [...args.slice(0, at), ...args.slice(at + 2)] : args;

/** Runs a command from the root, as Node running the tool's own entry: an argument with a space arrives whole. */
function run(command, commandArgs, env = {}) {
  return runTool(command, commandArgs, { cwd: root, stdio: 'inherit', env: { ...process.env, ...env } }).status ?? 1;
}
function stop(text) {
  console.error(`browser: ${text}`);
  process.exit(1);
}

if (!existsSync(join(root, 'dist/ui-kit/examples-manifest.json'))) {
  console.log('browser: the package is not built; building it for its examples manifest');
  const status = existsSync(join(root, 'scripts/build.mjs')) ? run('node', ['scripts/build.mjs']) : run('ng', ['build', 'ui-kit']);
  if (status !== 0) stop('the package did not build');
}
console.log('browser: building the demo');
if (run('ng', ['build', 'demo']) !== 0) stop('the demo did not build');
for (const folder of ['consumer', 'consumer-zone', 'consumer-ngxs', 'consumer-examples'].map((name) => `consumer/dist/${name}/browser`)) {
  if (!existsSync(join(root, folder, 'index.html'))) stop(`no host build at ${folder}: run node scripts/smoke.mjs first`);
}
console.log(`browser: the lane's shots go to ${out}`);
process.exit(run('playwright', ['test', ...passed], { E2E_OUT: out }));
