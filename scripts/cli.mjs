/**
 * The command-line tools the scripts run, each as Node running the tool's own JavaScript entry with no shell between: every
 * argument reaches the tool as it was written, on every platform.
 *
 *   import { runTool } from './cli.mjs';
 *   runTool('ng', ['build', 'ui-kit'], { cwd: root, stdio: 'inherit' });
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** Each tool by the command a person types, and the package whose `bin` names its entry. */
const TOOLS = { ng: '@angular/cli', playwright: '@playwright/test', publint: 'publint', attw: '@arethetypeswrong/cli' };

/** A package's folder, found the way Node finds it: in `node_modules` here or in a folder above. */
function packageDir(name, from) {
  for (let dir = from; ; dir = dirname(dir)) {
    const manifest = join(dir, 'node_modules', name, 'package.json');
    if (existsSync(manifest)) return dirname(manifest);
    if (dirname(dir) === dir) throw new Error(`cli: ${name} is not installed in ${from} or a folder above it`);
  }
}

/** npm's own entry: the one running these scripts when npm started them, else the one installed beside this Node. */
function npmEntry() {
  const running = process.env.npm_execpath;
  if (running && /npm-cli\.js$/.test(running)) return running;
  const node = dirname(process.execPath);
  const found = [join(node, 'node_modules/npm/bin/npm-cli.js'), join(node, '../lib/node_modules/npm/bin/npm-cli.js')].find((p) =>
    existsSync(p),
  );
  if (!found) throw new Error('cli: no npm-cli.js beside this Node');
  return found;
}

/** The file and the arguments that run a command (`node`, `npm`, or a tool named above) from `cwd`: always this Node. */
export function toolCommand(command, args, cwd) {
  if (command === 'node') return [process.execPath, args];
  if (command === 'npm') return [process.execPath, [npmEntry(), ...args]];
  const name = TOOLS[command];
  if (!name) throw new Error(`cli: no entry known for ${command}; the tools are node, npm, ${Object.keys(TOOLS).join(', ')}`);
  const dir = packageDir(name, cwd);
  const { bin } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  return [process.execPath, [join(dir, typeof bin === 'string' ? bin : bin[command]), ...args]];
}

/** Runs a command as `toolCommand` writes it, with `spawnSync`'s options (`cwd` is required), and returns its result. */
export function runTool(command, args, options) {
  const [file, argv] = toolCommand(command, args, options.cwd);
  return spawnSync(file, argv, options);
}
