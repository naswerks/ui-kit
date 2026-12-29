/**
 * The builds: the app that draws either grid, and the three small applications whose JavaScript is weighed. Each is one
 * production build of `bench/angular.json`, into the repository's `dist/bench`.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { runTool } from '../../../scripts/cli.mjs';
import { bench, kept, out } from './paths.mjs';

const slashes = (path) => path.split('\\').join('/');

/**
 * Writes the build's TypeScript configuration for a project and answers its path from the benchmark's folder. It names the one
 * file the build starts from, so a part's file the kit cannot compile is never read, and says for each part whether the app
 * imports its file or its stub. AG Grid Enterprise is a part too: its file in a run that loads it, its stub in every other.
 */
function configFor(project, entry, parts) {
  mkdirSync(out, { recursive: true });
  const file = join(out, `tsconfig.${project}.json`);
  const here = (path) => slashes(relative(out, join(bench, path)));
  const paths = Object.fromEntries(
    Object.keys(parts).map((name) => [`@parts/${name}`, [here(`src/parts/${name}${parts[name] ? '' : '.stub'}.ts`)]]),
  );
  const config = { extends: here('tsconfig.json'), compilerOptions: { paths }, files: [here(entry)] };
  writeFileSync(file, JSON.stringify(config, null, 2) + '\n');
  return slashes(relative(bench, file));
}

function build(project, entry, parts) {
  rmSync(join(out, project === 'bench' ? 'app' : project), { recursive: true, force: true });
  const args = ['build', project, '--ts-config', configFor(project, entry, parts), '--no-progress'];
  const { status } = runTool('ng', args, { cwd: bench, stdio: 'inherit', env: { ...process.env, NG_CLI_ANALYTICS: 'false' } });
  if (status !== 0) throw new Error(`ng build ${project} exited ${status}`);
}

/** The parts of a build: the kit's, and AG Grid Enterprise, which only a run that asks for it loads. */
const partsOf = (kit, enterprise) => ({ ...kit.parts, 'ag-enterprise': Boolean(enterprise) });

/** Builds the app against the kit in place, each part from its file or from its stub, and answers the folder to serve. */
export function buildApp(kit, { enterprise = false } = {}) {
  build('bench', 'src/main.ts', partsOf(kit, enterprise));
  return join(out, 'app/browser');
}

/** The gzipped size of every script of a built application together, in bytes. */
function scriptBytes(project) {
  const folder = join(out, project, 'browser');
  return readdirSync(folder, { recursive: true })
    .filter((name) => String(name).endsWith('.js'))
    .reduce((sum, name) => sum + gzipSync(readFileSync(join(folder, String(name))), { level: 9 }).length, 0);
}

/**
 * Builds the applications that are weighed and answers the JavaScript each adds to an empty application, gzipped, in bytes: the
 * kit's table entries (every export of every one of them) and, when asked, AG Grid with the modules a table needs.
 */
export function buildSizes(kit, { ag }) {
  mkdirSync(kept, { recursive: true });
  // Every export of every table entry is put where the bundler cannot drop it: an entry the kit gains is weighed with the rest.
  const names = kit.entries.map((entry) => `@naswerks/ui-kit/${entry.slice(2)}`);
  const lines = names.map((name, at) => `import * as entry${at} from '${name}';`);
  writeFileSync(
    join(kept, 'table-entries.mjs'),
    `${lines.join('\n')}\nglobalThis.tableEntries = [${names.map((_, at) => `entry${at}`).join(', ')}];\n`,
  );
  build('size-empty', 'size/empty.ts', partsOf(kit, false));
  build('size-kit', 'size/kit.ts', partsOf(kit, false));
  const empty = scriptBytes('size-empty');
  const sizes = { empty, kit: scriptBytes('size-kit') - empty, ag: null };
  if (ag) {
    build('size-ag', 'size/ag.ts', partsOf(kit, false));
    sizes.ag = scriptBytes('size-ag') - empty;
  }
  return sizes;
}

/** Whether the app is built already, for a run that is told to build nothing. */
export function appIsBuilt() {
  return existsSync(join(out, 'app/browser/index.html'));
}
