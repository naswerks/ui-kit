#!/usr/bin/env node
/**
 * The two goldens a release's number follows from, written from the built package (dist/ui-kit), never from the source:
 *
 *   contracts/api.txt    per entry, each export with its declaration; a part's selector, export name, slots, inputs (public name,
 *                        type, required, two-way) and outputs, and every other public member with its type, inherited ones
 *                        among them (scripts/api-record.mjs). No public type may be `any`.
 *   contracts/hooks.txt  each data-part the built code writes as a literal (a template's attribute, a host entry, a setAttribute
 *                        call); each other data attribute the kit writes or reads, with each value it is written with or read at;
 *                        each CSS variable the kit reads or sets; each test-id suffix written through testIdOf with a literal. A
 *                        data-part bound by an expression or set through setInput, and a suffix built another way, are not read.
 *
 *   node scripts/api-golden.mjs --check    exit 1 when either differs from the built package (run the build first)
 *   node scripts/api-golden.mjs --write    write both from the built package
 *   node scripts/api-golden.mjs --diff     print the difference from the last release's goldens (the newest v* tag) as a
 *                                          release's list, and the number it calls for
 *
 * Under 0.x a removed or changed line is a minor release with a Breaking line in its changelog, an added line a minor, and no
 * difference a patch.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { apiRecord, recordDifference } from './api-record.mjs';
import { hookLiterals } from './page-hooks.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist/ui-kit');
const contracts = join(root, 'contracts');

if (!existsSync(join(dist, 'package.json'))) {
  console.error('api-golden: no built package at dist/ui-kit; run npm run build first');
  process.exit(2);
}

/** Each entry the package's exports name, and the typings file that holds it, in the exports' order of names. */
function entries() {
  const manifest = JSON.parse(readFileSync(join(dist, 'package.json'), 'utf8'));
  return Object.entries(manifest.exports)
    .filter(([, target]) => typeof target === 'object' && target.types)
    .map(([key, target]) => [key === '.' ? manifest.name : `${manifest.name}/${key.slice(2)}`, join(dist, target.types)])
    .sort(([a], [b]) => a.localeCompare(b));
}

/** The keys of an object, or the strings of an array, that a bundle declares as a top-level const. */
function declared(text, name) {
  const source = ts.createSourceFile('bundle.mjs', text, ts.ScriptTarget.Latest, false);
  for (const statement of source.statements.filter(ts.isVariableStatement)) {
    for (const d of statement.declarationList.declarations) {
      if (!ts.isIdentifier(d.name) || d.name.text !== name || !d.initializer) continue;
      if (ts.isObjectLiteralExpression(d.initializer))
        return d.initializer.properties.flatMap((p) =>
          p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? [p.name.text] : [],
        );
      if (ts.isArrayLiteralExpression(d.initializer)) return d.initializer.elements.filter(ts.isStringLiteral).map((e) => e.text);
    }
  }
  return [];
}

/** The attributes whose values a part takes from a registry the kit ships, and the registry's name in the bundle. */
const REGISTRIES = [
  ['data-glyph', 'NAS_GLYPHS'],
  ['data-kind', 'NAS_GENERAL_VALUE_KINDS'],
  ['data-scheme', 'NAS_SCHEMES'],
];

/**
 * Each data attribute the kit writes or reads, other than `data-part` (its own section) and the test id: its name, and a line
 * for each value it is written with or read at. A part's template, its host and its code write them; a class's variant and a
 * sheet's selector read them. A bound attribute is listed by name, with each string its binding can take, and an attribute whose
 * values come from a shipped registry with each of the registry's keys.
 */
function dataAttributes(bundles, sheets) {
  const lines = new Set();
  const own = (name) => name !== 'data-part' && name !== 'data-testid';
  const add = (name, value, op = '=') => {
    if (!own(name)) return;
    lines.add(name);
    if (value !== undefined) lines.add(`${name}${op}"${value}"`);
  };
  const strings = (expression) => [...expression.matchAll(/(?:\?|:|\|\|)\s*\\*["']([^"'\\]*)\\*["']/g)].map((m) => m[1]);
  for (const text of bundles) {
    for (const m of text.matchAll(/\s(data-[a-z][\w-]*)=\\"([^"\\]*)\\"/g)) add(m[1], m[2]);
    for (const m of text.matchAll(/\[attr\.(data-[a-z][\w-]*)\]=\\"((?:[^"\\]|\\[^"])*)\\"/g)) {
      add(m[1]);
      for (const value of strings(m[2])) add(m[1], value);
    }
    for (const m of text.matchAll(/"\[?attr\.(data-[a-z][\w-]*)\]?":\s*"((?:[^"\\]|\\.)*)"/g)) {
      add(m[1]);
      for (const value of strings(m[2])) add(m[1], value);
    }
    for (const m of text.matchAll(/"(data-[a-z][\w-]*)":\s*"([^"\\]*)"/g)) add(m[1], m[2]);
    for (const m of text.matchAll(/setAttribute\(["'](data-[a-z][\w-]*)["'],\s*(?:["']([^"']*)["']|[^)]*)\)/g)) add(m[1], m[2]);
    for (const m of text.matchAll(/[\s"'](data-[a-z][\w-]*):[a-z]/g)) add(m[1]);
    for (const m of text.matchAll(/\[\[(data-[a-z][\w-]*)\]\]/g)) add(m[1]);
  }
  for (const [name, registry] of REGISTRIES) {
    const keys = bundles.flatMap((text) => declared(text, registry));
    if (keys.length === 0) {
      console.error(`api-golden: no ${registry} in the built package, so ${name}'s values cannot be read`);
      process.exit(1);
    }
    for (const key of keys) add(name, key);
  }
  for (const text of sheets) {
    for (const m of text.matchAll(/\[(data-[a-z][\w-]*)(?:([\^$*~|]?=)['"]([^'"]*)['"])?\]/g)) add(m[1], m[3], m[2]);
  }
  return lines;
}

function hooks() {
  const found = { part: new Set(), variable: new Set(), testId: new Set() };
  const fesm = join(dist, 'fesm2022');
  const bundles = [];
  const sheets = [];
  for (const file of readdirSync(fesm).filter((f) => f.endsWith('.mjs') && !f.includes('examples'))) {
    const text = readFileSync(join(fesm, file), 'utf8');
    bundles.push(text);
    const { parts, testIds } = hookLiterals(text);
    parts.forEach((name) => found.part.add(name));
    testIds.forEach((name) => found.testId.add(name));
    for (const m of text.matchAll(/var\((--[\w-]+)/g)) found.variable.add(m[1]);
  }
  for (const sheet of readdirSync(join(dist, 'styles')).filter((f) => f.endsWith('.css'))) {
    const text = readFileSync(join(dist, 'styles', sheet), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    sheets.push(text);
    for (const m of text.matchAll(/(--[\w-]+)\s*:/g)) found.variable.add(m[1]);
    for (const m of text.matchAll(/var\((--[\w-]+)/g)) found.variable.add(m[1]);
  }
  const section = (title, set) => [`# ${title}`, ...[...set].sort(), ''];
  return [
    ...section('data-part', found.part),
    ...section('data attributes', dataAttributes(bundles, sheets)),
    ...section('css variables', found.variable),
    ...section('test-id suffixes', found.testId),
  ].join('\n');
}

const wanted = { 'api.txt': apiRecord(entries()), 'hooks.txt': hooks() };
const anyLines = wanted['api.txt'].split('\n').filter((line) => /(^|[^\w$])any([^\w$]|$)/.test(line));
const mode = process.argv[2];
/** The last release reachable from here (the newest `v*` tag), whose goldens `--diff` compares with: a release's list starts there. */
const released = () => {
  const tag = spawnSync('git', ['describe', '--tags', '--abbrev=0', '--match', 'v*', 'HEAD'], { cwd: root, encoding: 'utf8' });
  return tag.status === 0 ? tag.stdout.trim() : null;
};
const lastRelease = mode === '--diff' ? released() : null;
/** A golden as `--check` and `--write` read it (contracts/), or as the last release wrote it (`--diff`). */
const read = (name) => {
  if (lastRelease) {
    const shown = spawnSync('git', ['show', `${lastRelease}:contracts/${name}`], { cwd: root, encoding: 'utf8' });
    return shown.status === 0 ? shown.stdout.replace(/\r\n/g, '\n') : '';
  }
  return existsSync(join(contracts, name)) ? readFileSync(join(contracts, name), 'utf8').replace(/\r\n/g, '\n') : '';
};

if (anyLines.length > 0 && mode !== '--diff') {
  console.error(`api-golden: a public type is any:\n  ${anyLines.join('\n  ')}`);
  process.exit(1);
}
if (mode === '--write') {
  mkdirSync(contracts, { recursive: true });
  for (const [name, text] of Object.entries(wanted)) writeFileSync(join(contracts, name), text);
  console.log('api-golden: wrote contracts/api.txt and contracts/hooks.txt from the built package');
} else if (mode === '--check' || mode === '--diff') {
  let removed = 0;
  let added = 0;
  const report = [];
  for (const [name, text] of Object.entries(wanted)) {
    const moved = recordDifference(read(name), text);
    removed += moved.removed.length;
    added += moved.added.length;
    for (const line of moved.removed) report.push(`- ${name}: ${line}`);
    for (const line of moved.added) report.push(`+ ${name}: ${line}`);
  }
  if (mode === '--diff') {
    console.log(`against ${lastRelease ?? 'contracts/ (no release tag found)'}:`);
    console.log(report.length ? report.join('\n') : 'no difference');
    console.log(
      removed > 0
        ? 'calls for: a minor release with a Breaking line'
        : added > 0
          ? 'calls for: a minor release'
          : 'calls for: a patch release',
    );
  } else if (report.length > 0) {
    console.error(
      `api-golden: the built package differs from contracts/:\n${report.join('\n')}\nrun npm run api:update and review the difference`,
    );
    process.exit(1);
  } else {
    console.log('api-golden: the built package matches contracts/api.txt and contracts/hooks.txt');
  }
} else {
  console.error('usage: api-golden.mjs --check | --write | --diff');
  process.exit(2);
}
