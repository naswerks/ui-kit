/**
 * The kit under test: this tree's own build (`dist/ui-kit`) or a released version from npm, copied to where the app's imports
 * find it, and read for the parts it has.
 *
 * A copy, never a link: the kit's files must find Angular in the benchmark's own packages, as they do in an application that
 * installed it.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runTool } from '../../../scripts/cli.mjs';
import { bench, kept, placed, root } from './paths.mjs';

/**
 * The parts a kit may lack, and how each is found in the built package. A part the kit lacks is built from its stub
 * (`src/parts/<name>.stub.ts`), and a scenario that needs it reports "not in this kit".
 */
export const PARTS = {
  blocks: ({ source }) => /['"]blocks['"]/.test(source),
  'set-rows': ({ source }) => /\bsetRows\s*\(/.test(source),
  'virtual-columns': ({ entries }) => entries.includes('./table/virtual-columns'),
  graphql: ({ entries }) => entries.includes('./table/graphql'),
};

/** A released version, fetched from npm once and kept. */
function released(version) {
  if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version))
    throw new Error(`--kit takes "local" or a released version such as 0.10.0, not "${version}"`);
  const home = join(kept, 'kits', version);
  const kit = join(home, 'node_modules/@naswerks/ui-kit');
  if (existsSync(join(kit, 'package.json'))) return kit;
  mkdirSync(home, { recursive: true });
  writeFileSync(join(home, 'package.json'), '{ "private": true }\n');
  // Its peers are the benchmark's own packages, so none is installed beside it.
  const install = ['install', `@naswerks/ui-kit@${version}`, '--prefix', home, '--no-save', '--no-package-lock', '--legacy-peer-deps'];
  const { status } = runTool('npm', [...install, '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: home, stdio: 'inherit' });
  if (status !== 0 || !existsSync(join(kit, 'package.json'))) throw new Error(`npm could not fetch @naswerks/ui-kit@${version}`);
  return kit;
}

/** What an entry's files say, typings and code together. */
function textOf(manifest, entry) {
  const target = manifest.exports?.[entry];
  const files = typeof target === 'string' ? [target] : Object.values(target ?? {}).filter((file) => typeof file === 'string');
  return files
    .filter((file) => existsSync(join(placed, file)))
    .map((file) => readFileSync(join(placed, file), 'utf8'))
    .join('\n');
}

/**
 * Puts a kit where the app finds it and answers what it is: its version, where it came from, its table entries and its parts.
 * `without` names parts to build from their stubs even though the kit has them.
 */
export function placeKit(which, without = []) {
  if (!existsSync(join(bench, 'node_modules/@angular/core/package.json'))) {
    throw new Error("the benchmark's packages are not installed: run `npm ci --prefix bench` first");
  }
  const from = which === 'local' ? join(root, 'dist/ui-kit') : released(which);
  if (!existsSync(join(from, 'package.json'))) throw new Error('dist/ui-kit is not built: run `npm run build` at the root first');
  rmSync(placed, { recursive: true, force: true });
  cpSync(from, placed, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(placed, 'package.json'), 'utf8'));
  const entries = Object.keys(manifest.exports ?? {})
    .filter((key) => key.startsWith('./table/'))
    .sort();
  const read = { entries, source: textOf(manifest, './table/source') };
  const unknown = without.filter((name) => !(name in PARTS));
  if (unknown.length > 0) throw new Error(`--without takes ${Object.keys(PARTS).join(', ')}, not ${unknown.join(', ')}`);
  const parts = Object.fromEntries(Object.entries(PARTS).map(([name, has]) => [name, has(read) && !without.includes(name)]));
  return {
    version: manifest.version,
    from: which === 'local' ? "this tree's build (dist/ui-kit)" : 'npm',
    label: which === 'local' ? `${manifest.version} (this tree)` : manifest.version,
    entries,
    parts,
  };
}
