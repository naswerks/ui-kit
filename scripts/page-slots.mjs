/**
 * The slots a part has, and the words its page gives each: every `<ng-content>` in the templates of a page's exports stands in the
 * page's `slots`, by its selector (`*` for the one that takes all the rest), and every row a page lists says what it is.
 */
import { posix } from 'node:path';

const isSource = ({ path }) => path.endsWith('.ts') && !path.endsWith('.spec.ts');

/** The selectors of a template's slots, `*` for one that names none. */
export const slotsIn = (html) => [
  ...new Set(
    [...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<ng-content\b([^>]*)>/g)].map((m) => /\bselect="([^"]+)"/.exec(m[1])?.[1] ?? '*'),
  ),
];

/** The template of each class a file declares, by the class's name. */
function templatesOf({ path, text }) {
  return [...text.matchAll(/@Component\(\{([\s\S]*?)\n\}\)\s*export (?:abstract )?class (\w+)/g)].flatMap(([, settings, name]) => {
    const url = /templateUrl:\s*['"](\.[^'"]+)['"]/.exec(settings)?.[1];
    return url ? [[name, posix.join(posix.dirname(path), url)]] : [];
  });
}

/**
 * What is wrong with the pages' slots, as `{ path, message }`: a slot a part has and its page leaves out, one the page lists and no part
 * has. `pages` is a list of `{ path, api, slots }`, `slots` the names the frontmatter lists; `files` the library's sources as
 * `{ path, text }`.
 */
export function slotFindings(pages, files) {
  const byPath = new Map(files.map((file) => [file.path, file.text]));
  const templates = new Map(files.filter(isSource).flatMap(templatesOf));
  return pages.flatMap(({ path, api, slots }) => {
    const own = new Set(api.flatMap((name) => slotsIn(byPath.get(templates.get(name)) ?? '')));
    const left = [...own].filter((name) => !slots.includes(name));
    const gone = slots.filter((name) => !own.has(name));
    return [
      ...(left.length ? [{ path, message: `slots leaves out ${left.join(', ')}, which its part has` }] : []),
      ...(gone.length ? [{ path, message: `slots lists ${gone.join(', ')}, which no part of the page has` }] : []),
    ];
  });
}

/** The keys of a page's frontmatter whose rows each name something and say what it is. */
export const ROWS = ['slots', 'parts', 'tokens', 'testIds'];

/** Each row of a page's frontmatter that says nothing, as a message. */
export const blankRows = (data) =>
  ROWS.flatMap((key) =>
    (data[key] ?? [])
      .filter((row) => typeof row?.desc !== 'string' || row.desc.trim() === '')
      .map((row) => `${key}: ${row?.name ?? 'a row'} has no words`),
  );
