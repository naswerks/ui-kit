#!/usr/bin/env node
/**
 * The consumer smoke: the packed package installed into a fresh host app (consumer/) as a stranger installs it, then proved.
 *
 *   node scripts/smoke.mjs            build, pack, install, and run every step; exit 1 when any step is red
 *   node scripts/smoke.mjs --write    the same, writing the selector-set and first-load goldens instead of checking them
 *   node scripts/smoke.mjs --floor    the same steps on the oldest versions the package says it takes: a copy of the host, outside
 *                                     this repository, with every peer at its floor; `--floor --write` records the floors that
 *                                     passed in consumer/goldens/floors.json, which the publish gate reads
 *
 * The steps: the package builds and packs; the host installs the tarball; the host builds, its pages rendered on a server at
 * build time; its built selector set equals its golden; the one part only a lazy page mounts is absent from the first load;
 * each entry's bytes in the first load equal their golden; the host's zone.js build builds; one jsdom spec of the host runs
 * through the packed testing entry; every class in any example's rendered markup is in one of the two class lists; every
 * example's source from the manifest builds in the host and renders on a server; the host's
 * NGXS build builds; the engine entry loads in plain Node with no Angular module and runs the gates; and two stylesheets compiled
 * with the host's own Tailwind show what the engine's sheet changes. A red
 * check is named and the next check still runs; a step the rest stand on (a build, the install) stops the run. The browser
 * lane (scripts/browser.mjs) then loads the host's builds: hydration with no mismatch, the zone.js boot and the NGXS boot.
 *
 * On the floors the package is taken as built, and the two measures only the newest versions can match (the selector set, the
 * first load's bytes) are read another way: every class of the kit's that the newest build draws must be drawn there too.
 */
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { runTool } from './cli.mjs';
import { compareSelectorSet, selectorSet, writeSelectorSet } from './css-selector-set.mjs';
import { floorOf } from './publish-rules.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const goldens = join(root, 'consumer/goldens');
const dist = join(root, 'dist/ui-kit');
const floor = process.argv.includes('--floor');
/** The host: this repository's own, or for the floors a copy of it outside, where nothing newer can be found in a folder above. */
const consumer = floor ? mkdtempSync(join(tmpdir(), 'ui-kit-floor-')) : join(root, 'consumer');
const tarball = join(floor ? consumer : root, 'ui-kit-smoke.tgz');
const write = process.argv.includes('--write');

let step = 0;
const reds = [];
function say(text) {
  step += 1;
  console.log(`smoke ${step}: ${text}`);
}
/** A step the rest stand on failed: stop. */
function stop(text) {
  console.error(`smoke STOPPED at step ${step}: ${text}`);
  process.exit(1);
}
/** A check failed: name it, keep going. */
function red(text) {
  console.error(`  RED: ${text}`);
  reds.push(`step ${step}: ${text}`);
}
function exec(command, args, cwd) {
  return runTool(command, args, { cwd, stdio: 'inherit' }).status;
}
function run(command, args, cwd) {
  const status = exec(command, args, cwd);
  if (status !== 0) stop(`${command} ${args.join(' ')} (in ${relative(root, cwd) || '.'}) exited ${status}`);
}

/** The first load's files: the scripts and module preloads the built index names. */
function firstLoadFiles(browser) {
  const html = readFileSync(join(browser, 'index.html'), 'utf8');
  const named = [...html.matchAll(/<(?:script[^>]*\ssrc|link[^>]*rel="modulepreload"[^>]*\shref)="([^"]+\.js)"/g)].map((m) => m[1]);
  return [...new Set(named)].map((name) => name.replace(/^\//, ''));
}

/** The package's entries and the files they build to, read from the built package's exports: each ./forms part is an entry. */
function entryFiles() {
  const manifest = JSON.parse(readFileSync(join(root, 'dist/ui-kit/package.json'), 'utf8'));
  return Object.fromEntries(
    Object.entries(manifest.exports)
      .filter(([, target]) => typeof target === 'object' && typeof target.default === 'string' && target.default.endsWith('.mjs'))
      .map(([key, target]) => [key, target.default.split('/').pop()]),
  );
}

/** Each peer's floor, as the built package's manifest states it. */
function floorsOf() {
  const { peerDependencies } = JSON.parse(readFileSync(join(dist, 'package.json'), 'utf8'));
  return Object.fromEntries(Object.entries(peerDependencies).map(([name, range]) => [name, floorOf(range)]));
}

/**
 * Writes the floor host: the host's own files, with each peer at its floor, Angular's and Tailwind's other packages at the same
 * version as their floor, and each tool Angular's builder runs (its TypeScript, its test runner) at the range that builder names.
 */
function writeFloorHost(floors) {
  const from = join(root, 'consumer');
  const own = (path) => !/^(node_modules|dist|\.angular|goldens|package-lock\.json|src[\\/]examples)([\\/]|$)/.test(relative(from, path));
  cpSync(from, consumer, { recursive: true, filter: own });
  const angular = floors['@angular/core'];
  const viewed = runTool('npm', ['view', `@angular/build@${angular}`, 'peerDependencies', '--json'], { cwd: root, encoding: 'utf8' });
  if (viewed.status !== 0) stop(`npm view @angular/build@${angular} exited ${viewed.status}: ${viewed.stderr}`);
  const tools = JSON.parse(viewed.stdout);
  const manifest = JSON.parse(readFileSync(join(consumer, 'package.json'), 'utf8'));
  for (const group of [manifest.dependencies, manifest.devDependencies]) {
    for (const name of Object.keys(group)) {
      group[name] =
        floors[name] ??
        (name.startsWith('@angular/') ? angular : name.startsWith('@tailwindcss/') ? floors['tailwindcss'] : (tools[name] ?? group[name]));
    }
  }
  manifest.dependencies['@naswerks/ui-kit'] = `file:${tarball.split('\\').join('/')}`;
  writeFileSync(join(consumer, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
}

/** What a picker or a menu draws once a person opens it: no server renders these. */
const DRAWN_OPEN = new Set(['nas-list-panel', 'nas-option-list', 'nas-option-row']);
/** The kit's parts, by the elements and the attributes the API record says their selectors match. */
function kitParts() {
  const record = readFileSync(join(root, 'contracts/api.txt'), 'utf8').split('# @naswerks/ui-kit/examples')[0];
  return [...record.matchAll(/^ {2}selector (.+)$/gm)]
    .map(([, selector]) => ({
      selector,
      elements: [...selector.matchAll(/(?:^|[\s,])(nas-[a-z-]+)/g)].map((m) => m[1]),
      attributes: [...selector.matchAll(/\[(nas[A-Z]\w*)\]/g)].map((m) => m[1]),
    }))
    .filter(({ elements }) => !elements.some((name) => DRAWN_OPEN.has(name)));
}

// 1. The package, built and packed as a release packs it.
say('build the package');
if (floor && existsSync(join(dist, 'package.json'))) console.log('  dist/ui-kit, as it is built');
else run('node', ['scripts/build.mjs'], root);
say('pack the package');
rmSync(tarball, { force: true });
const packed = runTool('npm', ['pack', '--json', '--pack-destination', dirname(tarball)], { cwd: dist, encoding: 'utf8' });
if (packed.status !== 0) stop(`npm pack exited ${packed.status}: ${packed.stderr}`);
const filename = JSON.parse(packed.stdout)[0]
  .filename.replace(/^@naswerks\//, '')
  .replace(/\//g, '-');
copyFileSync(join(dirname(tarball), filename), tarball);
rmSync(join(dirname(tarball), filename), { force: true });
console.log(`  packed ${relative(root, tarball)}`);

// 2. The host installs its own dependencies from its lockfile, then the tarball; the floor host, every peer at its floor at once.
const floors = floorsOf();
if (floor) {
  say(
    `install the host with each peer at its floor: ${Object.entries(floors)
      .map((pair) => pair.join(' '))
      .join(', ')}`,
  );
  writeFloorHost(floors);
  run('npm', ['install', '--no-package-lock', '--no-audit', '--no-fund'], consumer);
} else {
  say('install the host from its lockfile, then the tarball');
  run('npm', ['ci', '--no-audit', '--no-fund'], consumer);
  run('npm', ['install', '--no-save', '--no-audit', '--no-fund', tarball], consumer);
}

// 3. The host builds; both of its pages are rendered on a server at build time.
say('build the host: its pages rendered on a server');
rmSync(join(consumer, 'dist'), { recursive: true, force: true });
run('ng', ['build', 'consumer', '--stats-json'], consumer);
const browser = join(consumer, 'dist/consumer/browser');
const home = readFileSync(join(browser, 'index.html'), 'utf8');
const lazy = existsSync(join(browser, 'lazy/index.html')) ? readFileSync(join(browser, 'lazy/index.html'), 'utf8') : '';
const missing = [
  'nas-select',
  'nas-combobox',
  'nas-menu',
  'nas-config-field',
  'nas-page-header',
  'nas-value',
  'nas-tabs',
  'nas-steps',
  'nas-avatar',
  'nas-progress',
  'nas-splitter',
  'nas-file-drop',
  'nas-date-range',
  'nas-calendar',
  'nas-calendar-range',
  'nas-money-box',
  'nas-number-box',
  'nas-bullet-list',
  'nas-tree',
  'nas-reorder-list',
].filter((part) => !home.includes(`<${part}`));
if (missing.length) red(`the server render of the home page holds no ${missing.map((p) => `<${p}>`).join(', ')}`);
if (!lazy.includes('<nas-multi-select')) red('the server render of the lazy page holds no <nas-multi-select>');
const frames = ['nas-report-frame', 'nas-editor-frame', 'nas-dashboard-frame', 'nas-wizard-frame'].filter(
  (part) => !lazy.includes(`<${part}`),
);
if (frames.length) red(`the server render of the lazy page holds no ${frames.map((p) => `<${p}>`).join(', ')}`);
if (!/ngh=/.test(home)) red('the server render carries no hydration annotations (ngh)');
const frame = ['nas-shell', 'nas-sidebar', 'nas-navbar', 'nas-footer', 'nas-theme-menu'].filter((part) => !home.includes(`<${part}`));
if (frame.length) red(`the server render of the home page holds no ${frame.map((p) => `<${p}>`).join(', ')}`);
// A strict content security policy refuses a style attribute in the server's markup until the page hydrates. These parts write one,
// since a number of the host's sizes them, and the Installation page names them; no other element of either page does.
const STYLED_PARTS = 'nas-splitter, nas-tree, tr[data-part="virtual-spacer"]';
const styled = [home, lazy].flatMap((html) => [...new JSDOM(html).window.document.querySelectorAll('body [style]')]);
const unlisted = styled.filter((element) => !element.closest(STYLED_PARTS)).map((element) => element.outerHTML.slice(0, 160));
if (styled.length === 0) red("the server render holds no style attribute, not even the splitter's: the check read nothing");
if (unlisted.length)
  red(`a style attribute in the server render, on a part the Installation page does not name:\n    ${unlisted.join('\n    ')}`);
if (!missing.length && !frame.length && lazy.includes('<nas-multi-select') && /ngh=/.test(home)) {
  console.log(
    '  the home page, in the shell with its theme menu, and the lazy page were rendered on the server, with their hydration annotations',
  );
}

// 4. The built selector set equals its golden.
say('the built selector set');
const list = (name) =>
  readFileSync(join(dist, 'styles', name), 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
const selectorsGolden = join(goldens, 'css-selectors.txt');
/** The class names a selector set draws, unescaped. */
const drawn = (lines) =>
  new Set(lines.flatMap((line) => [...line.matchAll(/\.((?:\\.|[\w-])+)/g)].map((m) => m[1].replace(/\\(.)/g, '$1'))));
if (floor) {
  const newest = drawn(readFileSync(selectorsGolden, 'utf8').split(/\r?\n/));
  const here = drawn(selectorSet(browser).lines);
  const wanted = list('classes.txt').filter((name) => newest.has(name));
  const lost = wanted.filter((name) => !here.has(name));
  if (wanted.length === 0) red('no class of the kit is in the newest selector set: the check read nothing');
  else if (lost.length) red(`these classes of the kit draw nothing on the floors: ${lost.join(', ')}`);
  else console.log(`  each of the ${wanted.length} classes the newest build draws is drawn on the floors too`);
} else if (write) {
  console.log(`  wrote ${writeSelectorSet(selectorsGolden, browser)} selectors to ${relative(root, selectorsGolden)}`);
} else {
  const { lines, added, removed } = compareSelectorSet(selectorsGolden, browser);
  if (added.length || removed.length) {
    for (const line of added.slice(0, 40)) console.error(`  + ${line}`);
    for (const line of removed.slice(0, 40)) console.error(`  - ${line}`);
    red(`the built selector set differs from ${relative(root, selectorsGolden)}: ${added.length} added, ${removed.length} removed`);
  } else {
    console.log(`  ${lines.length} selectors, unchanged`);
  }
}

// 5. A forms part mounted only by a lazy page stays out of the first load, while another forms part rides it.
say('a part only a lazy page mounts is absent from the first load');
const initial = firstLoadFiles(browser);
const carriers = initial.filter((file) => readFileSync(join(browser, file), 'utf8').includes('nas-multi-select'));
const lazyCarriers = readdirSync(browser)
  .filter((f) => f.endsWith('.js') && !initial.includes(f))
  .filter((file) => readFileSync(join(browser, file), 'utf8').includes('nas-multi-select'));
if (!initial.some((file) => readFileSync(join(browser, file), 'utf8').includes('"nas-select"'))) {
  red('no first-load file carries nas-select: the eager half of the check read nothing');
}
if (carriers.length > 0) red(`nas-multi-select is in the first load: ${carriers.join(', ')}`);
else if (lazyCarriers.length === 0) red('no lazy file carries nas-multi-select: the check read nothing');
else console.log(`  absent from the ${initial.length} first-load files, present in ${lazyCarriers.join(', ')}`);

// 6. Each entry's bytes in the first load, against their golden.
say("each entry's bytes in the first load");
const statsFile = ['dist/consumer/browser-stats.json', 'dist/consumer/stats.json'].map((p) => join(consumer, p)).find((p) => existsSync(p));
if (!statsFile) stop('the build wrote no stats file');
const stats = JSON.parse(readFileSync(statsFile, 'utf8'));
const ENTRY_FILES = entryFiles();
const bytes = Object.fromEntries(Object.keys(ENTRY_FILES).map((entry) => [entry, 0]));
for (const [output, info] of Object.entries(stats.outputs)) {
  const name = output.replace(/\\/g, '/').split('/').pop();
  if (!initial.includes(name)) continue;
  for (const [input, { bytesInOutput }] of Object.entries(info.inputs)) {
    const path = input.replace(/\\/g, '/');
    for (const [entry, file] of Object.entries(ENTRY_FILES))
      if (path.endsWith(`@naswerks/ui-kit/fesm2022/${file}`)) bytes[entry] += bytesInOutput;
  }
}
const firstLoadGolden = join(goldens, 'first-load.json');
if (bytes['./core'] === 0) red('what every part shares contributes no bytes to the first load: the measure read nothing');
if (bytes['.'] !== 0) red(`the main entry only names the parts again, and holds ${bytes['.']} bytes of its own`);
if (bytes['./testing'] !== 0 || bytes['./examples'] !== 0) red(`a test or examples entry is in the first load: ${JSON.stringify(bytes)}`);
if (floor) console.log("  read, and not compared: the bytes are the newest versions' own");
else if (write) {
  writeFileSync(firstLoadGolden, JSON.stringify(bytes, null, 2) + '\n');
  console.log(`  wrote ${JSON.stringify(bytes)} to ${relative(root, firstLoadGolden)}`);
} else {
  const before = existsSync(firstLoadGolden) ? JSON.parse(readFileSync(firstLoadGolden, 'utf8')) : {};
  const moved = Object.keys(bytes).filter((entry) => before[entry] !== bytes[entry]);
  if (moved.length)
    red(`the first load moved: ${moved.map((e) => `${e} ${before[e]} -> ${bytes[e]}`).join(', ')}; read it, then run with --write`);
  else console.log(`  ${JSON.stringify(bytes)}, unchanged`);
}

// 7. The host builds under zone.js too; the browser lane boots it.
say('build the host under zone.js');
run('ng', ['build', 'consumer-zone'], consumer);

// 8. One jsdom spec of the host, through the packed testing entry and its stand-ins.
say("a host's jsdom spec through the packed testing entry");
const tested = exec('ng', ['test', 'consumer', '--watch=false'], consumer);
if (tested !== 0) red(`the host's jsdom spec exited ${tested}`);

// 9. Every class an example's markup uses is registered by one of the two lists.
say("every class in an example's rendered markup is registered");
const registered = new Set([...list('classes.txt'), ...list('examples-classes.txt')]);
const manifestFile = join(dist, 'examples-manifest.json');
const fromManifest = existsSync(manifestFile);
const markups = fromManifest ? JSON.parse(readFileSync(manifestFile, 'utf8')).examples.map((e) => [e.id, e.markup ?? '']) : [];
// The CDK's drag and drop writes its own classes at run time, which no stylesheet build generates, so a host's build owes them
// nothing. They are read from the CDK's own code, where it names one in a string or binds one to a state (`class.cdk-drag-disabled`):
// any other name, one that only looks like the CDK's too, must be in a list.
const cdk = join(consumer, 'node_modules/@angular/cdk/fesm2022');
const theCdks = new Set(
  [...readFileSync(join(cdk, 'drag-drop.mjs'), 'utf8').matchAll(/(?:["' ]|class\.)(cdk-[a-z-]+)(?=["' \]])/g)].map((m) => m[1]),
);
if (!theCdks.has('cdk-drop-list')) red("no class was read from the CDK's drag and drop: the check cannot tell its classes");
const unregistered = markups.flatMap(([id, markup]) =>
  [...markup.matchAll(/\sclass="([^"]*)"/g)]
    // An ampersand in a class is written `&amp;` in markup, and is read back as itself.
    .flatMap((m) => m[1].replace(/&amp;/g, '&').split(/\s+/))
    .filter((c) => c && !registered.has(c) && !theCdks.has(c))
    .map((c) => `${id}: ${c}`),
);
if (markups.length === 0) red('no example markup was read');
else if (unregistered.length) red(`classes in no list: ${unregistered.slice(0, 20).join(', ')}`);
else console.log(`  ${markups.length} examples read from the manifest, every class registered`);

// 10. Every example's code, as a reader copies it from the manifest, builds in the host and renders on a server: one file per
// example, each mounted on one page by its class, never by its selector (the part examples share `app-example`). Together they hold
// one of every part, and the browser lane hydrates the page.
say("every example's source builds in the host and renders on a server");
const examplesDir = join(consumer, 'src/examples');
rmSync(examplesDir, { recursive: true, force: true });
const manifestExamples = fromManifest ? JSON.parse(readFileSync(manifestFile, 'utf8')).examples : [];
if (manifestExamples.length === 0) red('no example was read from the manifest: the step builds nothing');
else {
  mkdirSync(examplesDir, { recursive: true });
  const mounted = manifestExamples.map((example, i) => {
    writeFileSync(join(examplesDir, `${example.id}.ts`), example.source);
    const classes = [...example.source.matchAll(/^export class (\w+)/gm)].map((m) => m[1]);
    return { id: example.id, name: classes.at(-1), alias: `Example${i}` };
  });
  const unnamed = mounted.filter((m) => !m.name).map((m) => m.id);
  if (unnamed.length) red(`a source exports no component: ${unnamed.join(', ')}`);
  writeFileSync(
    join(examplesDir, 'page.ts'),
    [
      "import { NgComponentOutlet } from '@angular/common';",
      "import { Component, type Type } from '@angular/core';",
      ...mounted.filter((m) => m.name).map((m) => `import { ${m.name} as ${m.alias} } from './${m.id}';`),
      '',
      'const EXAMPLES: readonly { readonly id: string; readonly component: Type<unknown> }[] = [',
      ...mounted.filter((m) => m.name).map((m) => `  { id: '${m.id}', component: ${m.alias} },`),
      '];',
      '',
      '@Component({',
      "  selector: 'app-root',",
      '  imports: [NgComponentOutlet],',
      '  template: `@for (example of examples; track example.id) {',
      '    <section [attr.data-example-host]="example.id"><ng-container *ngComponentOutlet="example.component" /></section>',
      '  }`,',
      '})',
      'export class ExamplesPage {',
      '  protected readonly examples = EXAMPLES;',
      '}',
      '',
    ].join('\n'),
  );
  writeFileSync(
    join(examplesDir, 'config.ts'),
    [
      "import { provideZonelessChangeDetection, type ApplicationConfig } from '@angular/core';",
      "import { provideClientHydration } from '@angular/platform-browser';",
      "import { provideRouter } from '@angular/router';",
      "import { kitProviders } from '../app/kit';",
      "import { ExamplesPage } from './page';",
      '',
      'export const config: ApplicationConfig = {',
      '  providers: [',
      '    provideZonelessChangeDetection(),',
      "    provideRouter([{ path: '', component: ExamplesPage }]),",
      '    provideClientHydration(),',
      '    ...kitProviders,',
      '  ],',
      '};',
      '',
    ].join('\n'),
  );
  writeFileSync(
    join(examplesDir, 'main.ts'),
    [
      "import { bootstrapApplication } from '@angular/platform-browser';",
      "import { config } from './config';",
      "import { ExamplesPage } from './page';",
      '',
      'bootstrapApplication(ExamplesPage, config).catch((error: unknown) => console.error(error));',
      '',
    ].join('\n'),
  );
  writeFileSync(
    join(examplesDir, 'main.server.ts'),
    [
      "import { mergeApplicationConfig } from '@angular/core';",
      "import { bootstrapApplication, type BootstrapContext } from '@angular/platform-browser';",
      "import { provideServerRendering, RenderMode, withRoutes } from '@angular/ssr';",
      "import { config } from './config';",
      "import { ExamplesPage } from './page';",
      '',
      'const server = mergeApplicationConfig(config, {',
      "  providers: [provideServerRendering(withRoutes([{ path: '', renderMode: RenderMode.Prerender }]))],",
      '});',
      '',
      'export default (context: BootstrapContext) => bootstrapApplication(ExamplesPage, server, context);',
      '',
    ].join('\n'),
  );
  rmSync(join(consumer, 'dist/consumer-examples'), { recursive: true, force: true });
  const built = exec('ng', ['build', 'consumer-examples'], consumer);
  const page = join(consumer, 'dist/consumer-examples/browser/index.html');
  if (built !== 0 || !existsSync(page))
    red(`the examples' host did not build or render (exit ${built}): its output above names the source`);
  else {
    const html = readFileSync(page, 'utf8');
    const empty = mounted.filter(({ id }) => !new RegExp(`data-example-host="${id}"><[a-z]`).test(html)).map(({ id }) => id);
    if (empty.length) red(`these examples rendered nothing on the server: ${empty.join(', ')}`);
    // The examples' sources, and the templates of the host's own two pages, which the browser lane hydrates too.
    const sources = [
      ...manifestExamples.map((example) => example.source),
      ...['home.html', 'lazy-page.html'].map((name) => readFileSync(join(consumer, 'src/app', name), 'utf8')),
    ];
    const inSources = (name) => sources.some((source) => new RegExp(`\\b${name}\\b`).test(source));
    const absent = kitParts().filter(({ elements, attributes }) =>
      attributes.length ? !attributes.some(inSources) : !elements.some((name) => html.includes(`<${name}`)),
    );
    if (absent.length)
      red(
        `no example and no page of the host holds these parts, so nothing proves they render: ${absent.map((part) => part.selector).join(', ')}`,
      );
    if (!empty.length && !absent.length)
      console.log(
        `  ${mounted.length} examples' sources built in the host and rendered on the server, and one of every part is among them and the host's pages`,
      );
  }
}

// 11. The host builds on NGXS too: the kit's state behind its ports, a state of the host's own named layout beside it.
say('build the host on NGXS');
run('ng', ['build', 'consumer-ngxs'], consumer);

/** Runs an ES module's code in plain Node from the host's folder, and reads the one JSON line it prints last. */
function nodeIn(code) {
  const result = runTool('node', ['--input-type=module', '-e', code], { cwd: consumer, encoding: 'utf8' });
  const last = result.stdout.trim().split(/\r?\n/).pop() ?? '';
  try {
    return { status: result.status, ...JSON.parse(last), stderr: result.stderr };
  } catch {
    return { status: result.status, stderr: result.stderr, stdout: result.stdout };
  }
}

// 12. The engine entry in plain Node, from the installed tarball: no Angular module is resolved, and it runs the gates.
say('the engine entry in plain Node: no Angular module resolved, the gates run over the example theme');
const importing = (entry) => `
import { createRequire, registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
const resolved = [];
registerHooks({ resolve(specifier, context, next) { resolved.push(specifier); return next(specifier, context); } });
const file = createRequire(process.cwd() + '/package.json').resolve('${entry}');
let gates = null;
try {
  const entry = await import(pathToFileURL(file).href);
  if (entry.runGates) gates = { failing: entry.runGates(entry.NAS_EXAMPLE_THEME).length, measured: entry.measureGates(entry.NAS_EXAMPLE_THEME).length };
} catch {}
console.log(JSON.stringify({ angular: resolved.filter((s) => s.startsWith('@angular/')), gates }));`;
const engine = nodeIn(importing('@naswerks/ui-kit/engine'));
// The control: the same instrument over an entry that does import Angular must see it, or the check reads nothing.
const control = nodeIn(importing('@naswerks/ui-kit/theme'));
if (engine.status !== 0 || !engine.angular) red(`the engine entry did not load in plain Node: ${engine.stderr ?? engine.stdout}`);
else if (engine.angular.length) red(`the engine entry resolves Angular: ${engine.angular.join(', ')}`);
else if (!control.angular?.includes('@angular/core'))
  red('the instrument saw no Angular in the theme entry either: the check reads nothing');
else if (!engine.gates || engine.gates.measured === 0) red('the gates measured nothing over the example theme');
else if (engine.gates.failing) red(`the example theme fails ${engine.gates.failing} of the gates' ${engine.gates.measured} measures`);
else
  console.log(
    `  no Angular module resolved (the theme entry resolves ${control.angular.length}); the example theme clears all ${engine.gates.measured} measures`,
  );

// 13. Two stylesheets compiled with the host's own Tailwind: what the engine's sheet changes, and what it never mints.
say("two stylesheets compiled with the host's own Tailwind");
const css = nodeIn(`
import postcss from 'postcss';
import tailwind from '@tailwindcss/postcss';
const compile = async (text) => (await postcss([tailwind()]).process(text, { from: process.cwd() + '/src/smoke.css' })).css;
const head = "@import 'tailwindcss' source(none);\\n@source inline('text-primary');\\n@plugin 'daisyui';\\n@import '@naswerks/ui-kit/styles/ui-kit.css';\\n";
const plain = await compile(head);
const engine = await compile(head + "@import '@naswerks/ui-kit/styles/engine.css';\\n");
const seeded = await compile(head + "@import '@naswerks/ui-kit/styles/engine.css';\\n@import '@naswerks/ui-kit/styles/example-theme.css';\\n");
const color = (text) => /\\.text-primary\\s*\\{\\s*color:\\s*([^;}]+)/.exec(text)?.[1]?.trim() ?? null;
console.log(JSON.stringify({ plain: color(plain), engine: color(engine), engineMints: engine.includes('nas-example'), seededMints: seeded.includes('nas-example') }));`);
if (css.status !== 0 || css.plain === undefined) red(`the stylesheets did not compile: ${css.stderr ?? css.stdout}`);
else {
  if (css.plain !== 'var(--color-primary)') red(`a plain host's text-primary reads ${css.plain}, not the fill`);
  if (css.engine !== 'var(--ink-primary)') red(`with the engine's sheet, text-primary reads ${css.engine}, not the ink`);
  if (css.engineMints) red("the engine's sheet alone mints a nas-example selector");
  if (!css.seededMints) red("the example theme's seed minted no nas-example selector: the check reads nothing");
  if (css.plain === 'var(--color-primary)' && css.engine === 'var(--ink-primary)' && !css.engineMints && css.seededMints)
    console.log(
      "  a plain host's text-primary reads the fill, the engine's sheet makes it the ink, and only the example's seed mints nas-example",
    );
}

// The floors that passed, which the publish gate holds the manifest to.
if (floor) {
  const record = join(goldens, 'floors.json');
  const text = JSON.stringify(floors, null, 2) + '\n';
  if (write && !reds.length) {
    writeFileSync(record, text);
    console.log(`smoke: wrote the floors to ${relative(root, record)}`);
  } else if (!existsSync(record) || readFileSync(record, 'utf8').replace(/\r\n/g, '\n') !== text) {
    red(`${relative(root, record)} does not hold these floors; run node scripts/smoke.mjs --floor --write`);
  }
  if (reds.length) console.error(`smoke: the floor host is left at ${consumer}`);
  else rmSync(consumer, { recursive: true, force: true });
}
if (reds.length) {
  console.error(`smoke: ${reds.length} red of ${step} steps`);
  for (const line of reds) console.error(`  ${line}`);
  process.exit(1);
}
console.log(`smoke: every step passed (${step} steps)`);
