#!/usr/bin/env node
/**
 * The package's build: the examples' sources, then Angular's library builder into dist/ui-kit (each entry is a key of the
 * library's package.json `exports`), then the package files a build that reads no TypeScript finds beside the entries:
 *
 * - pages/, the pages of docs/ as the documentation website compiles them, and the examples' manifest it draws them with;
 * - docs/, a finished page for each of them with its examples' code and its API, docs/llms.txt, their index, and skills/, for a
 *   coding agent that reads the installed package (scripts/agent-pages.mjs);
 * - contracts/, the package's every export and every hook a host's styles and tests reach (a `data-part`, a data attribute, a CSS
 *   variable, a test-id suffix), one line each, so two versions can be compared with a diff. They are the goldens the checks hold
 *   equal to the built package (scripts/api-golden.mjs);
 * - README.md, CHANGELOG.md and LICENSE.
 *
 *   node scripts/build.mjs
 */
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTool } from './cli.mjs';
import { withoutContexts } from './docs-code.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist/ui-kit');
const run = (command, args) => {
  const { status } = runTool(command, args, { cwd: root, stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};

run('node', ['scripts/examples.mjs', '--write']);
rmSync(dist, { recursive: true, force: true });
run('ng', ['build', 'ui-kit']);
for (const file of ['README.md', 'CHANGELOG.md', 'LICENSE']) cpSync(join(root, file), join(dist, file));
cpSync(join(root, 'contracts'), join(dist, 'contracts'), { recursive: true });
cpSync(join(root, 'docs'), join(dist, 'pages'), { recursive: true });
// What the docs check compiles a page's fragment with is no reader's concern: the package's pages leave it out.
for (const file of ['README.md', ...readdirSync(join(dist, 'pages'), { recursive: true }).map((name) => join('pages', name))]) {
  if (file.endsWith('.md')) writeFileSync(join(dist, file), withoutContexts(readFileSync(join(dist, file), 'utf8')));
}
run('node', ['scripts/examples.mjs', '--manifest', join(dist, 'examples-manifest.json')]);
// The finished pages read the built typings and the manifest, so they come last.
run('node', ['scripts/agent-pages.mjs']);
console.log(
  "build: dist/ui-kit holds the entries, the stylesheets, pages/, the examples' manifest, docs/ with llms.txt, skills/, contracts/, README.md, CHANGELOG.md and LICENSE",
);
