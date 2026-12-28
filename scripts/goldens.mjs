#!/usr/bin/env node
/**
 * Writes the DOM goldens (goldens/examples and goldens/ui) from what the parts render now, for their difference to be read before it
 * is committed.
 *
 *   node scripts/goldens.mjs     (after npm run examples and npm run classes, which the examples' spec reads; before a build,
 *                                 whose manifest carries the examples' goldens)
 *
 * It runs each spec that holds a golden. A spec leaves the render that differs beside its golden (`x.received.html`), which takes the
 * golden's place, and the specs run again until every one passes: a test stops at its first difference, so a second may show only
 * then. The golden of an example that is gone is taken out. A spec that fails for any other reason stops it.
 */
import { existsSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTool } from './cli.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const library = join(root, 'projects/ui-kit');
const under = (folder) => (existsSync(folder) ? readdirSync(folder, { recursive: true }).map((name) => join(folder, name)) : []);
const received = () => under(join(root, 'goldens')).filter((file) => /\.received\.\w+$/.test(file));

const specs = under(library).filter((file) => file.endsWith('.spec.ts') && readFileSync(file, 'utf8').includes('expectGolden('));
if (specs.length === 0) {
  console.error('goldens: no spec holds a golden');
  process.exit(1);
}
const include = specs.flatMap((file) => ['--include', `**/${basename(file)}`]);

// A render left by an earlier run may not be what the parts render now.
for (const file of received()) rmSync(file);
const written = new Set();
for (;;) {
  const { status } = runTool('ng', ['test', 'ui-kit', '--watch=false', ...include], { cwd: root, stdio: 'inherit' });
  const renders = received();
  if (status === 0) break;
  const again = renders.find((file) => written.has(file));
  if (renders.length === 0 || again) {
    console.error(
      again ? `goldens: ${basename(again)} renders differently each time` : 'goldens: a spec fails, and not on a golden: see above',
    );
    process.exit(1);
  }
  for (const file of renders) {
    renameSync(file, file.replace(/\.received(\.\w+)$/, '$1'));
    written.add(file);
  }
}

const examples = readFileSync(join(library, 'examples/src/examples.ts'), 'utf8');
const ids = new Set([...examples.matchAll(/\bid: '([\w-]+)',\s*name:/g)].map((m) => m[1]));
const gone = under(join(root, 'goldens/examples')).filter((file) => !ids.has(basename(file, '.html')));
for (const file of gone) rmSync(file);
console.log(
  `goldens: ${written.size} written, ${gone.length} of examples that are gone taken out; read the difference before you commit it`,
);
