#!/usr/bin/env node
/**
 * The package checks over what a consumer receives: publint audits the built package's manifest, and attw resolves its packed
 * types the way an ESM-only package is resolved. The stylesheet, text and JSON paths carry no types, so attw leaves them out by
 * name.
 *
 *   node scripts/check-pack.mjs
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTool } from './cli.mjs';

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
