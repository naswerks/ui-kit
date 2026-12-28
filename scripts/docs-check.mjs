#!/usr/bin/env node
/**
 * The docs check: the pages in docs/ hold to their format and to the package they describe.
 *
 *   node scripts/docs-check.mjs     (run the build first: the pages' code compiles against dist/ui-kit)
 *
 * - every page's frontmatter keys are the format's, and the required ones are there; every folder has its groups.yaml;
 * - every example a page names (an ```example fence) exists, and every name in a page's `api` is an export of an entry;
 * - a component page's `card` names an example the page itself shows, and its `scale`, when it has one, is above 0 and at most 1;
 * - every class a `classnames` names is daisyUI's or in styles/classes.txt;
 * - every `data-part` and test-id suffix the code of a page's exports writes is on that page (scripts/page-hooks.mjs), and every
 *   one in contracts/hooks.txt is on some page;
 * - every slot of a page's parts is on that page (scripts/page-slots.mjs), and every slot, part, token and test id a page lists says
 *   what it is;
 * - every link inside docs/ resolves, and every outside link is on the public list;
 * - every public input, output and model in the source carries a doc comment, and an optional input's ends `@default` with
 *   the value its source holds;
 * - every public export is named by a page;
 * - every component page's body keeps the order a reader meets on the site: its callouts, its examples, then a part's Keyboard and
 *   Accessibility, and every part page has its Accessibility (scripts/page-order.mjs);
 * - every `ts` and `html` fence of the pages and the README compiles against the built package (scripts/docs-code.mjs).
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { codeFences, compileFences } from './docs-code.mjs';
import { missingHooks, suffixOf } from './page-hooks.mjs';
import { orderFindings } from './page-order.mjs';
import { ROWS, blankRows, slotFindings } from './page-slots.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const docs = join(root, 'docs');
const library = join(root, 'projects/ui-kit');

/** The places an outside link may go: the primary documentation the pages cite. */
export const PUBLIC_LINKS = [
  'https://angular.dev',
  'https://developer.mozilla.org',
  'https://www.w3.org/WAI',
  'https://daisyui.com',
  'https://tailwindcss.com',
];
const isPublic = (url) =>
  PUBLIC_LINKS.some(
    (prefix) => url === prefix || url.startsWith(`${prefix}/`) || url.startsWith(`${prefix}#`) || url.startsWith(`${prefix}?`),
  );

const PAGE_KEYS = new Set(['title', 'description', 'order', 'nav', 'keywords']);
const COMPONENT_KEYS = new Set([...PAGE_KEYS, 'kind', 'status', 'keywords', 'since', 'changed', 'api', 'classnames', 'card', ...ROWS]);
/** What a page's `card` may hold: the example the list of all components draws for the page, and how far it is scaled down. */
const CARD_KEYS = new Set(['example', 'scale']);
const KINDS = new Set(['part', 'class', 'api']);
/** What a page may say of its part: that its names are likely to change. A page without `status` says nothing. */
const STATUSES = new Set(['experimental']);
const CLASS_KINDS = new Set(['component', 'part', 'style', 'color', 'size', 'placement', 'direction', 'modifier', 'behavior']);

const walk = (dir) =>
  existsSync(dir)
    ? readdirSync(dir).flatMap((name) => {
        const p = join(dir, name);
        return statSync(p).isDirectory() ? walk(p) : [p];
      })
    : [];

const failures = [];
const fail = (file, line, message) => failures.push(`${relative(root, file).split('\\').join('/')}:${line}: ${message}`);

/** The exports of every entry, read from the public API each key of the library's `exports` points at. */
function exportsOf() {
  const names = new Set();
  const entries = Object.values(JSON.parse(readFileSync(join(library, 'package.json'), 'utf8')).exports).filter(
    (target) => typeof target === 'string' && target.endsWith('.ts'),
  );
  for (const file of entries) {
    const text = readFileSync(join(library, file), 'utf8');
    for (const block of text.matchAll(/export (?:type )?\{([^}]*)\}/g)) {
      for (const item of block[1].split(',')) {
        const name = item
          .trim()
          .replace(/^type\s+/, '')
          .split(/\s+as\s+/)
          .pop()
          ?.trim();
        // A name that opens with ɵ is one entry's for another's use, and no reader's.
        if (name && !name.startsWith('ɵ')) names.add(name);
      }
    }
  }
  return names;
}

/** Every example id. */
const exampleIds = () =>
  new Set([...readFileSync(join(library, 'examples/src/examples.ts'), 'utf8').matchAll(/\bid: '([\w-]+)',\s*name:/g)].map((m) => m[1]));

/** Every class daisyUI defines, read from its stylesheets, and every class the kit's list registers. */
function knownClasses() {
  const known = new Set(readFileSync(join(library, 'styles/classes.txt'), 'utf8').split(/\r?\n/).filter(Boolean));
  for (const file of walk(join(root, 'node_modules/daisyui')).filter((p) => p.endsWith('.css'))) {
    for (const m of readFileSync(file, 'utf8').matchAll(/\.([a-z][a-z0-9-]*)/g)) known.add(m[1]);
  }
  return known;
}

function frontmatter(file, text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
  if (!match) {
    fail(file, 1, 'no frontmatter');
    return { data: {}, body: text, offset: 0 };
  }
  try {
    return { data: parse(match[1]) ?? {}, body: text.slice(match[0].length), offset: match[0].split('\n').length - 1 };
  } catch (error) {
    fail(file, 1, `the frontmatter does not parse: ${error.message}`);
    return { data: {}, body: text.slice(match[0].length), offset: 0 };
  }
}

/** What is wrong with a page's `card`: its example is one the page shows in a fence, and its scale is above 0 and at most 1. */
function cardFindings(card, shown) {
  if (card === null || typeof card !== 'object' || Array.isArray(card)) return ['card holds an example and, to draw it smaller, a scale'];
  const findings = Object.keys(card)
    .filter((key) => !CARD_KEYS.has(key))
    .map((key) => `card key ${key} is neither example nor scale`);
  if (typeof card.example !== 'string') findings.push('card needs an example');
  else if (!shown.includes(card.example)) findings.push(`card names the example ${card.example}, which the page does not show`);
  if (card.scale !== undefined && !(typeof card.scale === 'number' && card.scale > 0 && card.scale <= 1))
    findings.push(`card scale is a number above 0 and at most 1, never ${card.scale}`);
  return findings;
}

function checkPages(exports, examples, classes) {
  const named = new Map();
  const pages = walk(docs).filter((p) => p.endsWith('.md'));
  for (const folder of [join(docs, 'guide'), join(docs, 'components')]) {
    if (!existsSync(join(folder, 'groups.yaml'))) fail(folder, 1, 'no groups.yaml');
  }
  for (const file of pages) {
    const text = readFileSync(file, 'utf8');
    const { data, body, offset } = frontmatter(file, text);
    const component = file.includes(`${join('docs', 'components')}`);
    const allowed = component ? COMPONENT_KEYS : PAGE_KEYS;
    for (const key of Object.keys(data)) if (!allowed.has(key)) fail(file, 1, `frontmatter key ${key} is not one of the format's`);
    for (const key of ['title', 'description', 'order', 'keywords']) if (data[key] === undefined) fail(file, 1, `frontmatter needs ${key}`);
    if (typeof data.description === 'string' && data.description.includes('\n')) fail(file, 1, 'description is one line');
    if (typeof data.description === 'string' && /`|\*\*|\]\(/.test(data.description))
      fail(file, 1, 'description is plain words: a page shows its marks as they are written');
    if (component) {
      for (const key of ['kind', 'since']) if (data[key] === undefined) fail(file, 1, `a component page needs ${key}`);
      if (data.kind && !KINDS.has(data.kind)) fail(file, 1, `kind ${data.kind} is not part, class or api`);
      if (data.status !== undefined && !STATUSES.has(data.status))
        fail(file, 1, `status is experimental or left out, never ${data.status}`);
      for (const name of data.api ?? []) {
        if (!exports.has(name)) fail(file, 1, `api names ${name}, which no entry exports`);
        named.set(name, [...(named.get(name) ?? []), file]);
      }
      for (const message of blankRows(data)) fail(file, 1, message);
      for (const { line, message } of orderFindings(data.kind, body)) fail(file, line + offset, message);
      for (const [kind, rows] of Object.entries(data.classnames ?? {})) {
        if (!CLASS_KINDS.has(kind)) fail(file, 1, `classnames group ${kind} is not one of daisyUI's nine`);
        for (const row of rows ?? [])
          if (!classes.has(String(row.class))) fail(file, 1, `classnames names ${row.class}, neither daisyUI's nor in classes.txt`);
      }
    }
    body.split('\n').forEach((line, i) => {
      const at = i + 1 + offset;
      for (const m of line.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)|href="([^"]+)"/g)) {
        const target = m[1] ?? m[2];
        if (/^https?:/.test(target)) {
          if (!target.startsWith('https:') || !isPublic(target)) fail(file, at, `the link ${target} is not on the public list`);
        } else if (!target.startsWith('#')) {
          const path = resolve(dirname(file), target.split('#')[0]);
          if (!path.startsWith(docs) || !existsSync(path)) fail(file, at, `the link ${target} resolves to nothing inside docs/`);
        }
      }
    });
    const shown = [...body.matchAll(/```example\r?\n([\s\S]*?)```/g)].map((m) => m[1].trim());
    for (const id of shown) if (!examples.has(id)) fail(file, 1, `the example ${id} does not exist`);
    if (component && data.card !== undefined) for (const message of cardFindings(data.card, shown)) fail(file, 1, message);
  }
  for (const name of exports) if (!named.has(name)) fail(join(docs, 'components'), 1, `no page names the export ${name} in its api`);
}

/** Every public input, output and model has a doc comment; an optional input's ends @default with its source's value. */
function checkDocComments() {
  const files = walk(library).filter(
    (p) => p.endsWith('.ts') && !p.endsWith('.spec.ts') && !p.includes('test-support') && !p.includes(`${join('examples', 'src')}`),
  );
  for (const file of files) {
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      const m =
        /^\s+readonly (\w+) = (input|output|model)(\.required)?(?:<[^(]*>)?\(([^)]*?)(?:, \{[^}]*\})?\)?;?\s*$/.exec(line) ??
        /^\s+readonly (\w+) = (input|output|model)(\.required)?/.exec(line);
      if (!m) return;
      const [, name, kind, required] = m;
      let j = i - 1;
      while (j >= 0 && lines[j].trim() === '') j--;
      if (!lines[j]?.trim().endsWith('*/')) {
        fail(file, i + 1, `${kind} ${name} has no doc comment`);
        return;
      }
      if (kind !== 'input' || required) return;
      let start = j;
      while (start >= 0 && !lines[start].includes('/**')) start--;
      const comment = lines.slice(start, j + 1).join('\n');
      const value = /\(([^,()]*(?:\([^)]*\))?[^,()]*?)(?:,\s*\{|\)\s*;|\);?\s*$)/.exec(line.slice(line.indexOf(kind)))?.[1]?.trim() ?? '';
      const stated = /@default\s+(.+?)\s*(?:\*\/)?$/m.exec(comment)?.[1]?.trim();
      if (stated === undefined) fail(file, i + 1, `the optional input ${name} has no @default`);
      else if (normalize(stated) !== normalize(value) && !(value === 'textKey' && stated === 'String(value)') && !/^NAS_/.test(value)) {
        fail(file, i + 1, `the optional input ${name} says @default ${stated}, its source holds ${value || '(nothing)'}`);
      }
    });
  }
}

const normalize = (text) =>
  text
    .replace(/"/g, "'")
    .replace(/\s+/g, '')
    .replace(/^\[\]$/, '[]');

/** Every code fence of the pages and the README, compiled against the built package. Answers how many there are. */
function checkCode() {
  const dist = join(root, 'dist/ui-kit');
  if (!existsSync(join(dist, 'package.json'))) {
    console.error('docs check: no built package at dist/ui-kit for the pages to compile against; run npm run build first');
    process.exit(2);
  }
  const manifest = JSON.parse(readFileSync(join(dist, 'package.json'), 'utf8'));
  const entries = Object.fromEntries(
    Object.entries(manifest.exports)
      .filter(([, target]) => target.types)
      .map(([key, target]) => [`${manifest.name}${key.slice(1)}`, join(dist, target.types)]),
  );
  const pages = [...walk(docs).filter((p) => p.endsWith('.md')), join(root, 'README.md')];
  const read = pages.map((path) => codeFences({ path, text: readFileSync(path, 'utf8') }));
  for (const { path, line } of read.flatMap(({ stray }) => stray)) fail(path, line, 'a code comment with no ts or html fence under it');
  const fences = read.flatMap((page) => page.fences);
  for (const { path, line, message } of compileFences(fences, { root, entries, parts: exportedParts(manifest.name) }))
    fail(resolve(root, path), line, `the code does not compile: ${message}`);
  return fences.length;
}

/** Each entry with the parts it exports, as the API record lists them: its classes with a selector, the examples' apart. */
function exportedParts(name) {
  const record = readFileSync(join(root, 'contracts/api.txt'), 'utf8').replace(/\r/g, '');
  return record
    .split(/^# /m)
    .filter((section) => section.startsWith(name) && !section.startsWith(`${name}/examples`))
    .map((section) => [section.split('\n')[0], [...section.matchAll(/^class (\w+).*\n(?: {2}.*\n)*? {2}selector /gm)].map((m) => m[1])])
    .filter(([, parts]) => parts.length > 0);
}

/** Each hook a part writes and each slot it has is on its page, and each hook the golden holds is on some page. */
function checkHooks() {
  const slashed = (file) => relative(root, file).split('\\').join('/');
  const pages = walk(join(docs, 'components'))
    .filter((p) => p.endsWith('.md'))
    .map((path) => {
      const { data } = frontmatter(path, readFileSync(path, 'utf8'));
      const names = (rows) => (rows ?? []).map((row) => row.name);
      return { path: slashed(path), api: data.api ?? [], parts: names(data.parts), testIds: names(data.testIds), slots: names(data.slots) };
    });
  const files = walk(library)
    .map((path) => ({ file: path, path: slashed(path) }))
    .filter(({ path }) => /\.(ts|html)$/.test(path) && !/\/(examples|test-support)\//.test(path))
    .map(({ file, path }) => ({ path, text: readFileSync(file, 'utf8') }));
  for (const { path, message } of slotFindings(pages, files)) fail(join(root, path), 1, message);
  const left = missingHooks(pages, files);
  for (const { path, parts, testIds } of left) {
    if (parts.length) fail(join(root, path), 1, `parts leaves out ${parts.join(', ')}, which its code writes`);
    if (testIds.length)
      fail(join(root, path), 1, `testIds leaves out ${testIds.map((name) => `{id}-${name}`).join(', ')}, which its code writes`);
  }
  const golden = readFileSync(join(root, 'contracts/hooks.txt'), 'utf8').replace(/\r/g, '').split(/^# /m);
  const held = (title) =>
    golden
      .find((section) => section.startsWith(`${title}\n`))
      ?.split('\n')
      .slice(1)
      .filter(Boolean) ?? [];
  const listed = {
    // A hook named above as left out of its page is not said twice.
    'data-part': new Set([...pages, ...left].flatMap((page) => page.parts)),
    'test-id suffixes': new Set([...pages.flatMap((page) => page.testIds.map(suffixOf)), ...left.flatMap((page) => page.testIds)]),
  };
  for (const [title, names] of Object.entries(listed)) {
    if (held(title).length === 0) fail(join(root, 'contracts/hooks.txt'), 1, `no ${title} could be read`);
    for (const name of held(title)) if (!names.has(name)) fail(join(root, 'contracts/hooks.txt'), 1, `the ${title} ${name} is on no page`);
  }
}

const exports = exportsOf();
checkHooks();
checkPages(exports, exampleIds(), knownClasses());
checkDocComments();
const compiled = checkCode();
if (failures.length > 0) {
  console.error(`docs check: ${failures.length} failure(s):\n${failures.join('\n')}`);
  process.exit(1);
}
console.log(
  `docs check: ${walk(docs).filter((p) => p.endsWith('.md')).length} pages clean; ${exports.size} exports each named by a page; every input, output and model documented; ${compiled} code blocks compile`,
);
