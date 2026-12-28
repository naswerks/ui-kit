/**
 * What the publish gate decides from files alone: the packages the built code imports and the manifest does not declare, the source
 * maps a module names and the tarball lacks, the peers' floors, and what a coding agent is sent: a finished page for each page,
 * an index that reaches every one, and a skill that names only what the package holds.
 */
import { builtinModules } from 'node:module';
import { posix } from 'node:path';
import ts from 'typescript';
import { parse } from 'yaml';

/** The package an import names: `@scope/name/entry` is `@scope/name`. */
const packageOf = (specifier) =>
  specifier
    .split('/')
    .slice(0, specifier.startsWith('@') ? 2 : 1)
    .join('/');

/**
 * Each package the files import that the manifest names neither as a peer nor as a dependency, with the files that import it. A
 * strict installer gives a package only what it declares. `files` is a list of `{ path, text }`, the modules and their typings.
 */
export function undeclaredImports(files, manifest) {
  const declared = new Set([manifest.name, ...Object.keys(manifest.peerDependencies ?? {}), ...Object.keys(manifest.dependencies ?? {})]);
  const found = new Map();
  for (const { path, text } of files) {
    for (const { fileName } of ts.preProcessFile(text, true, true).importedFiles) {
      const name = packageOf(fileName);
      if (fileName.startsWith('.') || fileName.startsWith('node:') || builtinModules.includes(name) || declared.has(name)) continue;
      found.set(name, [...(found.get(name) ?? []), path]);
    }
  }
  return [...found].map(([name, paths]) => `${name} is imported by ${[...new Set(paths)].join(', ')} and is no peer and no dependency`);
}

/** Each module that names a source map the package does not ship: a debugger asks for the map and is told it is not there. */
export function missingMaps(files, packed) {
  const shipped = new Set(packed);
  return files.flatMap(({ path, text }) => {
    const map = /\/\/# sourceMappingURL=(\S+)\s*$/.exec(text)?.[1];
    return map && !shipped.has(posix.join(posix.dirname(path), map)) ? [`${path} names ${map}, which is not in the tarball`] : [];
  });
}

const numbers = (version) => version.split('.').map(Number);
const isBelow = (a, b) => {
  const [x, y] = [numbers(a), numbers(b)];
  const at = x.findIndex((n, i) => n !== y[i]);
  return at >= 0 && x[at] < y[at];
};

/** The lowest version a caret range takes (`^1.2.3`), or null for a range written any other way. */
export const floorOf = (range) => /^\^(\d+\.\d+\.\d+)$/.exec(range)?.[1] ?? null;

/**
 * What is wrong with the peers' floors. A floor is the version the kit is built on, or a lower one the consumer smoke passed on
 * (`proved`, the record `node scripts/smoke.mjs --floor` keeps); anything else is a promise nothing holds.
 */
export function floorFindings(peers, built, proved) {
  return Object.entries(peers).flatMap(([name, range]) => {
    const floor = floorOf(range);
    if (!floor) return [`peer ${name} is ${range}; write its floor as ^x.y.z`];
    if (!built[name]) return [`peer ${name} is not among the workspace's own packages, so nothing here is built on it`];
    if (floor === built[name]) return [];
    if (!isBelow(floor, built[name])) return [`peer ${name} starts at ${floor}, above ${built[name]}, the version the kit is built on`];
    if (proved[name] === floor) return [];
    return [
      `peer ${name} starts at ${floor}, below ${built[name]}, and the smoke has not passed on it: run node scripts/smoke.mjs --floor --write`,
    ];
  });
}

const isPage = (path, folder) => path.startsWith(`${folder}/`) && path.endsWith('.md');

/**
 * Each page the tarball holds without its other half: `pages/` is what the documentation website compiles and `docs/` what a
 * coding agent reads, a finished page at the same path. `packed` is the tarball's paths.
 */
export function unpairedPages(packed) {
  const shipped = new Set(packed);
  const half = (from, to, message) =>
    packed.filter((path) => isPage(path, from) && !shipped.has(`${to}${path.slice(from.length)}`)).map((path) => `${path} ${message}`);
  return [...half('pages', 'docs', 'has no finished page in docs/'), ...half('docs', 'pages', 'is the finished page of no page in pages/')];
}

/** Each finished page that still names an example by its id: a reader of the package cannot draw one. `files` is `{ path, text }`. */
export const exampleFences = (files) =>
  files
    .filter(({ text }) => /^```example\b/m.test(text))
    .map(({ path }) => `${path} holds an example fence in place of the example's code`);

/**
 * What is wrong with the index a coding agent starts from (`docs/llms.txt`): it opens with no title or holds no summary, a link
 * of it leads to no file of the tarball, or a finished page is on no line of it. A link is read from where the index stands.
 */
export function indexFindings(index, packed, path = 'docs/llms.txt') {
  const shipped = new Set(packed);
  const found = [];
  if (!/^# \S/.test(index)) found.push(`${path} does not open with a title`);
  if (!/^> \S/m.test(index)) found.push(`${path} has no summary line`);
  const linked = new Set();
  for (const [, target] of index.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
    const file = posix.join(posix.dirname(path), target.split('#')[0]);
    linked.add(file);
    if (!shipped.has(file)) found.push(`${path} links ${target}, which is not in the tarball`);
  }
  for (const page of packed.filter((p) => isPage(p, posix.dirname(path)) && !linked.has(p))) found.push(`${path} has no line for ${page}`);
  return found;
}

/**
 * What is wrong with a skill (`skills/<name>/SKILL.md`), by the Agent Skills format and by the package it is sent in: its `name`
 * is not its folder's, its `description` is missing or past 1,024 characters, it runs past 500 lines, or it names a page, an
 * import path or a `Nas` name the package does not hold. It is given the tarball's paths, the manifest, and the typings as
 * `{ path, text }`.
 */
export function skillFindings(path, skill, { packed, manifest, typings }) {
  const found = [];
  const head = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(skill)?.[1];
  let data = {};
  try {
    data = (head && parse(head)) || {};
  } catch (error) {
    found.push(`${path} has frontmatter that does not parse: ${error.message}`);
  }
  const folder = posix.basename(posix.dirname(path));
  const description = typeof data.description === 'string' ? data.description.trim() : '';
  if (data.name !== folder) found.push(`${path} is named ${data.name ?? '(nothing)'}, and its folder ${folder}`);
  if (!description) found.push(`${path} has no description`);
  if (description.length > 1024) found.push(`${path} has a description of ${description.length} characters, past 1,024`);
  const lines = skill.split('\n').length;
  if (lines > 500) found.push(`${path} has ${lines} lines, past 500`);

  const shipped = new Set(packed);
  const holds = (file) => shipped.has(file) || packed.some((other) => other.startsWith(`${file}/`));
  const escaped = manifest.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const entries = new Set(Object.keys(manifest.exports ?? {}));
  // A path under the installed package is a file or a folder of the tarball; any other path after the package's name is an import.
  for (const [whole, installed, rest] of skill.matchAll(new RegExp(`(node_modules/)?${escaped}/([\\w./-]*\\w)`, 'g'))) {
    if (installed ? !holds(rest) : !entries.has(`./${rest}`)) {
      found.push(`${path} names ${whole}, which is ${installed ? 'not in the tarball' : 'no entry of the package'}`);
    }
  }
  // A page named from the docs folder (`components/forms/select.md`) is a finished page.
  for (const [, page] of skill.matchAll(/`([\w.-]+(?:\/[\w.-]+)+\.md)(?:#[\w-]+)?`/g)) {
    if (!page.startsWith('node_modules/') && !shipped.has(page) && !shipped.has(`docs/${page}`)) {
      found.push(`${path} names the page ${page}, which is not in docs/`);
    }
  }
  for (const name of new Set([...skill.matchAll(/\bNas[A-Z]\w*\b/g)].map((m) => m[0]))) {
    const declared = new RegExp(`\\b${name}\\b`);
    if (!typings.some(({ text }) => declared.test(text))) found.push(`${path} names ${name}, which the package does not declare`);
  }
  // A page named on several lines is said once.
  return [...new Set(found)];
}
