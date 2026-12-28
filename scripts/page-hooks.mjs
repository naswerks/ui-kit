/**
 * The hooks a part writes, and the hooks its page lists: each `data-part` and each test-id suffix the code of a page's exports
 * writes as a literal stands on that page (its `parts` and `testIds`), so a reader who looks for a hook finds it.
 *
 * An export's code is the file that declares it, with its template, and every file of the kit those import that no other page names:
 * a dialog a service opens, the rows a menu draws. What a page lists beyond that (a hook of a part it is made of) is its own choice.
 */
import { posix } from 'node:path';

/**
 * The hooks a text writes as literals, read alike from a source file and from a built bundle, whose templates are escaped strings:
 * `parts`, each `data-part`, and `testIds`, each suffix written under a part's test id, a key in it as `{key}`.
 */
export function hookLiterals(text) {
  const all = (...patterns) => patterns.flatMap((pattern) => [...text.matchAll(pattern)].map((m) => m[1]));
  const parts = all(
    /["']data-part["'],\s*["']([\w-]+)["']/g,
    // A part's own host attribute, as a `host: { 'data-part': … }` entry.
    /["']data-part["']:\s*["']([\w-]+)["']/g,
    // A template's attribute; in brackets it is a selector, which reads the hook and writes none.
    /(?<!\[)data-part=\\?["']([\w-]+)\\?["']/g,
    /\spart=\\?["']([a-z][a-z0-9-]*)\\?["']/g,
  );
  const whole = all(/idOf\(["']([\w-]+)["']\)/g, /testIdOf\([^,()]+(?:\(\))?,\s*["']([\w-]+)["']\)/g);
  const keyed = all(/idOf\(["']([\w-]+)-["'] \+/g, /testIdOf\([^,()]+(?:\(\))?,\s*`([\w-]+)-\$\{/g);
  return { parts: new Set(parts), testIds: new Set([...whole, ...keyed.map((name) => `${name}-{key}`)]) };
}

/** A test id a page lists, as the suffix the code writes: a page names a key by what it is (`{id}-tab-{tab id}`). */
export const suffixOf = (name) => name.replace(/^\{id\}-/, '').replace(/\{[^}]+\}/g, '{key}');

const isSource = ({ path }) => path.endsWith('.ts') && !path.endsWith('.spec.ts');
const uncommented = (path, text) => text.replace(path.endsWith('.html') ? /<!--[\s\S]*?-->/g : /\/\*[\s\S]*?\*\/|(?<=^|\s)\/\/[^\n]*/g, '');

/**
 * What each page leaves out. `pages` is a list of `{ path, api, parts, testIds }`, the names its frontmatter lists; `files` the
 * library's sources as `{ path, text }`. Answers `{ path, parts, testIds }` for each page that leaves a hook out.
 */
export function missingHooks(pages, files) {
  const byPath = new Map(files.map((file) => [file.path, file.text]));
  const declaredIn = new Map();
  for (const { path, text } of files.filter(isSource))
    for (const m of text.matchAll(/^export (?:abstract )?(?:class|function|const) (\w+)/gm))
      if (!declaredIn.has(m[1])) declaredIn.set(m[1], path);
  const homes = new Map(pages.map((page) => [page.path, new Set(page.api.map((name) => declaredIn.get(name)).filter(Boolean))]));

  const writtenBy = (page) => {
    const elsewhere = new Set([...homes].filter(([path]) => path !== page.path).flatMap(([, own]) => [...own]));
    const found = { parts: new Set(), testIds: new Set() };
    const seen = new Set();
    const read = (path) => {
      if (seen.has(path) || !byPath.has(path)) return;
      seen.add(path);
      const text = uncommented(path, byPath.get(path));
      const { parts, testIds } = hookLiterals(text);
      parts.forEach((name) => found.parts.add(name));
      testIds.forEach((name) => found.testIds.add(name));
      const at = (specifier) => posix.join(posix.dirname(path), specifier);
      for (const m of text.matchAll(/templateUrl:\s*['"](\.[^'"]+)['"]/g)) read(at(m[1]));
      for (const m of text.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g))
        if (!elsewhere.has(`${at(m[1])}.ts`)) read(`${at(m[1])}.ts`);
    };
    homes.get(page.path).forEach(read);
    return found;
  };

  return pages.flatMap((page) => {
    const wanted = writtenBy(page);
    const listed = new Set(page.testIds.map(suffixOf));
    const parts = [...wanted.parts].filter((name) => !page.parts.includes(name)).sort();
    const testIds = [...wanted.testIds].filter((name) => !listed.has(name)).sort();
    return parts.length || testIds.length ? [{ path: page.path, parts, testIds }] : [];
  });
}
