#!/usr/bin/env node
/**
 * The publish gate, over the built package (dist/ui-kit): what a release must hold before it leaves.
 *
 *   node scripts/publish-gate.mjs [--package <folder>]
 *
 * - the version has a CHANGELOG section, or, while it is 0.0.0, an Unreleased section with something in it;
 * - `license` is MIT and LICENSE is the MIT license text, in the tarball;
 * - the tarball's files are the package's: the entries and their source maps, the stylesheets, pages/, docs/, skills/, contracts/, the
 *   examples' manifest, README.md, CHANGELOG.md and LICENSE, and nothing private (a spec, a test helper, an environment or key file);
 * - what a coding agent reads is whole: each page of pages/ has its finished page in docs/, none of which names an example by its
 *   id; docs/llms.txt links every one, and each of its links is a file of the tarball; the skill is named for its folder and
 *   names no page, import path or part the package does not hold;
 * - each source map a module names is in the tarball;
 * - each package the built modules or their typings import is a peer or a dependency;
 * - each peer's floor is the version the kit is built on (the workspace's own devDependency), or a lower one the consumer smoke
 *   passed on (`consumer/goldens/floors.json`, which `node scripts/smoke.mjs --floor` holds);
 * - `dependencies` holds tslib alone, and `sideEffects` names the stylesheets and nothing else.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTool } from './cli.mjs';
import {
  exampleFences,
  floorFindings,
  indexFindings,
  missingMaps,
  skillFindings,
  undeclaredImports,
  unpairedPages,
} from './publish-rules.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const at = process.argv.indexOf('--package');
const pkgDir = at > 0 ? process.argv[at + 1] : join(root, 'dist/ui-kit');
const missing = [];
const require_ = (condition, item) => {
  if (!condition) missing.push(item);
};

if (!existsSync(join(pkgDir, 'package.json'))) {
  console.error(`publish gate: no package at ${pkgDir}; run npm run build first`);
  process.exit(2);
}
const manifest = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
const workspace = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const changelog = existsSync(join(root, 'CHANGELOG.md')) ? readFileSync(join(root, 'CHANGELOG.md'), 'utf8') : '';

// The changelog knows the version being published.
const section = (heading) => {
  const start = changelog.indexOf(`\n## ${heading}`);
  if (start < 0) return null;
  const rest = changelog.slice(start + 1);
  const next = rest.indexOf('\n## ', 1);
  return (next < 0 ? rest : rest.slice(0, next)).split('\n').slice(1).join('\n').trim();
};
if (manifest.version === '0.0.0') require_(!!section('Unreleased'), 'CHANGELOG.md has no Unreleased section with something in it');
else require_(!!section(`[${manifest.version}]`) || !!section(manifest.version), `CHANGELOG.md has no section for ${manifest.version}`);

// The license.
require_(manifest.license === 'MIT', 'package.json must declare license MIT');
require_(
  existsSync(join(pkgDir, 'LICENSE')) && readFileSync(join(pkgDir, 'LICENSE'), 'utf8').startsWith('MIT License'),
  'LICENSE, the MIT license text, must be in the package',
);

// Each package the built code imports is declared, and each peer's floor is one the kit is known to work on.
const built = ['fesm2022', 'types'].flatMap((folder) =>
  readdirSync(join(pkgDir, folder))
    .filter((file) => /\.(mjs|d\.ts)$/.test(file))
    .map((file) => ({ path: `${folder}/${file}`, text: readFileSync(join(pkgDir, folder, file), 'utf8') })),
);
missing.push(...undeclaredImports(built, manifest));
const floors = join(root, 'consumer/goldens/floors.json');
const proved = existsSync(floors) ? JSON.parse(readFileSync(floors, 'utf8')) : {};
missing.push(...floorFindings(manifest.peerDependencies ?? {}, workspace.devDependencies ?? {}, proved));
for (const peer of [
  '@angular/core',
  '@angular/common',
  '@angular/router',
  '@angular/forms',
  '@angular/cdk',
  '@angular/aria',
  'tailwindcss',
  'daisyui',
]) {
  require_(!!manifest.peerDependencies?.[peer], `peer ${peer} is missing`);
}
require_(JSON.stringify(Object.keys(manifest.dependencies ?? {})) === JSON.stringify(['tslib']), 'dependencies must hold tslib alone');
require_(
  JSON.stringify(manifest.sideEffects) === JSON.stringify(['./styles/*.css']),
  'sideEffects must name the stylesheets and nothing else',
);
require_(
  manifest.publishConfig?.registry === 'https://registry.npmjs.org',
  'publishConfig.registry must name the registry the package releases to',
);
require_(manifest.publishConfig?.access === 'public', 'publishConfig.access must be public: a scoped package is private unless it says so');
require_(
  manifest.repository?.url === 'git+https://github.com/naswerks/ui-kit.git',
  'repository.url must name this repository: the registry checks a release against it',
);

// The tarball holds the package's files and nothing private.
const dryRun = runTool('npm', ['pack', '--dry-run', '--json'], { cwd: pkgDir, encoding: 'utf8' });
if (dryRun.status !== 0) {
  console.error(`publish gate: npm pack --dry-run exited ${dryRun.status}: ${dryRun.stderr}`);
  process.exit(1);
}
const packed = JSON.parse(dryRun.stdout)[0].files.map((f) => f.path);
const ALLOWED =
  /^(package\.json|README\.md|CHANGELOG\.md|LICENSE|examples-manifest\.json|first-paint\.js|fesm2022\/[\w-]+\.mjs(\.map)?|types\/[\w-]+\.d\.ts|styles\/[\w-]+\.(css|txt)|pages\/.+\.(md|yaml)|docs\/(llms\.txt|.+\.md)|skills\/[\w-]+\/SKILL\.md|contracts\/(api|hooks)\.txt)$/;
const stray = packed.filter((p) => !ALLOWED.test(p));
require_(stray.length === 0, `files outside the package's own: ${stray.join(', ')}`);
for (const needed of [
  'LICENSE',
  'README.md',
  'CHANGELOG.md',
  'examples-manifest.json',
  'first-paint.js',
  'styles/ui-kit.css',
  'styles/engine.css',
  'styles/example-theme.css',
  'styles/classes.txt',
  'docs/llms.txt',
  'skills/ui-kit/SKILL.md',
  'contracts/api.txt',
  'contracts/hooks.txt',
]) {
  require_(packed.includes(needed), `${needed} is not in the tarball`);
}
const PRIVATE = /\.spec\.|test-support|\.env|\.pem$|\.key$|npmrc/;
const secret = packed.filter((p) => PRIVATE.test(p));
require_(secret.length === 0, `private files packed: ${secret.join(', ')}`);
missing.push(...missingMaps(built, packed));

// What a coding agent reads from the installed package: the finished pages, their index and the skill.
const read = (path) => readFileSync(join(pkgDir, path), 'utf8');
const finished = packed.filter((path) => /^docs\/.+\.md$/.test(path)).map((path) => ({ path, text: read(path) }));
require_(finished.length > 0, 'docs/ holds no finished page');
missing.push(...unpairedPages(packed), ...exampleFences(finished));
if (packed.includes('docs/llms.txt')) missing.push(...indexFindings(read('docs/llms.txt'), packed));
for (const path of packed.filter((p) => /^skills\/[\w-]+\/SKILL\.md$/.test(p))) {
  missing.push(...skillFindings(path, read(path), { packed, manifest, typings: built.filter((file) => file.path.endsWith('.d.ts')) }));
}

if (missing.length > 0) {
  console.error(`publish gate: ${missing.length} item(s) stand in the way:\n  - ${missing.join('\n  - ')}`);
  process.exit(1);
}
console.log(
  `publish gate: ${manifest.name}@${manifest.version} is publishable (${packed.length} files, license MIT, every import declared, every peer's floor proved, ${finished.length} finished pages each in the index)`,
);
