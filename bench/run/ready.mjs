#!/usr/bin/env node
/**
 * Starts a benchmark command with everything it needs in place, so that after a clone and `npm ci` one command is enough:
 *
 *   node bench/run/ready.mjs compare [arguments]     npm run bench:compare
 *   node bench/run/ready.mjs check [arguments]       npm run bench
 *
 * Each of these is done only when it is missing, and says so: the benchmark's own packages (`npm ci` in `bench/`), Chromium for
 * Playwright, and this tree's build of the kit (`npm run build`, unless a released kit is asked for with `--kit`). A build that is
 * there is used as it is: after a change to the kit, run `npm run build` again. With `--enterprise`, AG Grid Enterprise is
 * installed beside the Community edition at the same version, into `bench/node_modules` alone: no manifest and no lockfile changes.
 *
 * It imports nothing of the benchmark's packages itself, since it may be the one to install them.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTool } from '../../scripts/cli.mjs';

const bench = join(dirname(fileURLToPath(import.meta.url)), '..');
const root = join(bench, '..');
const COMMANDS = { compare: 'compare.mjs', check: 'check.mjs' };

const [command, ...args] = process.argv.slice(2);
if (!(command in COMMANDS)) {
  console.error(`bench: name the command to run: ${Object.keys(COMMANDS).join(' or ')}`);
  process.exit(2);
}

const say = (text) => console.log(`bench: ${text}`);
/** Runs a step from a folder and stops the whole command when it fails. */
function step(tool, toolArgs, cwd) {
  const { status } = runTool(tool, toolArgs, { cwd, stdio: 'inherit' });
  if (status !== 0) {
    console.error(`bench: \`${tool} ${toolArgs.join(' ')}\` failed in ${cwd}`);
    process.exit(status ?? 1);
  }
}

if (!existsSync(join(root, 'node_modules/@angular/cli/package.json'))) {
  console.error("bench: the kit's own packages are not installed. Run `npm ci` at the repository's root, then this command again.");
  process.exit(2);
}

if (!existsSync(join(bench, 'node_modules/@angular/core/package.json'))) {
  say("installing the benchmark's own packages (npm ci in bench/). This happens once.");
  step('npm', ['ci', '--no-audit', '--no-fund'], bench);
}

// Asked of the benchmark's own Playwright, whose version names the Chromium it drives.
const { chromium } = createRequire(join(bench, 'package.json'))('playwright');
if (!existsSync(chromium.executablePath())) {
  say('installing Chromium for Playwright. This happens once.');
  step('node', [join(bench, 'node_modules/playwright/cli.js'), 'install', 'chromium'], bench);
}

if (args.includes('--enterprise') && !existsSync(join(bench, 'node_modules/ag-grid-enterprise/package.json'))) {
  const { version } = JSON.parse(readFileSync(join(bench, 'node_modules/ag-grid-community/package.json'), 'utf8'));
  say(`installing ag-grid-enterprise@${version} for this run. It is a paid product: read its license before you use it.`);
  step('npm', ['install', `ag-grid-enterprise@${version}`, '--no-save', '--no-audit', '--no-fund'], bench);
}

const at = args.indexOf('--kit');
const released = at >= 0 && args[at + 1] !== undefined && args[at + 1] !== 'local';
if (!released && !existsSync(join(root, 'dist/ui-kit/package.json'))) {
  say('building the kit (npm run build), since dist/ui-kit is not there yet.');
  step('npm', ['run', 'build'], root);
}

const { status } = runTool('node', [join(bench, 'run', COMMANDS[command]), ...args], { cwd: root, stdio: 'inherit' });
process.exit(status ?? 1);
