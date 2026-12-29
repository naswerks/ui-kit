#!/usr/bin/env node
/**
 * The package checks over what a consumer receives: publint audits the built package's manifest, and attw resolves its packed
 * types the way an ESM-only package is resolved. The stylesheet, text and JSON paths carry no types, so attw leaves them out by
 * name.
 *
 * Then the pages laid over a copy of the built package (scripts/pages-over.mjs) must leave every file of it as the build wrote it:
 * what the documentation website writes between releases is what a release ships.
 *
 *   node scripts/check-pack.mjs
 */
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTool } from './cli.mjs';
import { layOver } from './pages-over.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist/ui-kit');
const run = ([command, ...args]) => {
  const { status } = runTool(command, args, { cwd: root, stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};
const UNTYPED = [
  './styles/ui-kit.css',
  './styles/refinements.css',
  './styles/touch.css',
  './styles/engine.css',
  './styles/example-theme.css',
  './styles/examples.css',
  './examples-manifest.json',
  './first-paint.js',
  './package.json',
];

run(['publint', '--strict', dist]);
run(['attw', '--pack', dist, '--profile', 'esm-only', '--exclude-entrypoints', ...UNTYPED]);
console.log('check-pack: publint and attw found nothing over the built package');

/** Every file under a folder, by its path from the folder, with forward slashes. */
const filesOf = (folder) =>
  readdirSync(folder, { recursive: true })
    .map((name) => name.split('\\').join('/'))
    .filter((name) => statSync(join(folder, name)).isFile())
    .sort();

const copy = mkdtempSync(join(tmpdir(), 'check-pack-'));
cpSync(dist, copy, { recursive: true });
const status = layOver(copy);
const built = filesOf(dist);
const laid = status === 0 ? filesOf(copy) : [];
const differing =
  status === 0
    ? [
        ...built.filter((name) => !laid.includes(name)).map((name) => `${name}: gone`),
        ...laid.filter((name) => !built.includes(name)).map((name) => `${name}: new`),
        ...built
          .filter((name) => laid.includes(name) && !readFileSync(join(dist, name)).equals(readFileSync(join(copy, name))))
          .map((name) => `${name}: other bytes`),
      ]
    : [];
rmSync(copy, { recursive: true, force: true });
if (status !== 0) {
  console.error('check-pack: the pages could not be laid over a copy of the built package');
  process.exit(status ?? 1);
}
if (differing.length > 0) {
  console.error(`check-pack: the pages laid over the built package change ${differing.length} file(s) of it:\n${differing.join('\n')}`);
  process.exit(1);
}
console.log(`check-pack: the pages laid over the built package leave its ${built.length} files as the build wrote them`);
