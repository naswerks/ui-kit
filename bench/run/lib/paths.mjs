/** Where the benchmark's files are. Everything a run writes goes under the repository's `dist/`, or into `bench/node_modules`. */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The benchmark's folder, and the repository's root above it. */
export const bench = join(dirname(fileURLToPath(import.meta.url)), '../..');
export const root = join(bench, '..');

/** The built pages and the build's own configuration. */
export const out = join(root, 'dist/bench');

/** What the runner keeps beside the installed packages: each released kit it fetched, and the module that names the table's entries. */
export const kept = join(bench, 'node_modules/.bench');

/** The kit under test, where the app's imports of `@naswerks/ui-kit/*` find it. */
export const placed = join(bench, 'node_modules/@naswerks/ui-kit');
