/**
 * The engine's stylesheet as data: a parser for a flat sheet (rules, one level of `@media`, every other at-rule skipped, a
 * statement like `@import` or a block), a matcher for the selectors the engine writes, measured on one element, and its specificity.
 */

/** One rule: its media condition (null for none), its selectors, and its custom-property declarations in order. */
export interface NasCssRule {
  readonly media: string | null;
  readonly selectors: readonly string[];
  readonly decls: ReadonlyMap<string, string>;
  /** Its place in the sheet, for the cascade's order. */
  readonly order: number;
}

/** Splits a list on a separator at nesting depth zero (parentheses and brackets). */
export function splitTop(text: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (depth === 0 && ch === separator) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map((p) => p.trim()).filter((p) => p.length > 0);
}

/** The index of the brace that closes the one opening at `open`. */
function closing(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return i;
  }
  throw new Error('the stylesheet has a brace that never closes');
}

function declarationsOf(body: string): Map<string, string> {
  const decls = new Map<string, string>();
  for (const part of splitTop(body, ';')) {
    const at = part.indexOf(':');
    if (at > 0) decls.set(part.slice(0, at).trim(), part.slice(at + 1).trim());
  }
  return decls;
}

/** The rules of a stylesheet, comments removed, in order. */
export function parseRules(css: string): NasCssRule[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: NasCssRule[] = [];
  const read = (body: string, media: string | null) => {
    let i = 0;
    while (i < body.length) {
      const open = body.indexOf('{', i);
      if (open < 0) break;
      // A statement (an `@import`, a `@plugin` with no block) ends at its semicolon, and is no part of the rule after it.
      const prelude = splitTop(body.slice(i, open), ';').at(-1) ?? '';
      const close = closing(body, open);
      const inner = body.slice(open + 1, close);
      if (prelude.startsWith('@media')) read(inner, prelude.slice('@media'.length).trim());
      else if (!prelude.startsWith('@')) {
        // One spelling of a selector, however a formatter quoted and spaced it: double quotes, single spaces.
        const selectors = splitTop(prelude, ',').map((s) => s.replace(/\s+/g, ' ').replace(/'/g, '"'));
        rules.push({ media, selectors, decls: declarationsOf(inner), order: rules.length });
      }
      i = close + 1;
    }
  };
  read(text, null);
  return rules;
}

/** The element a selector is matched on: the page's root, with its attributes. */
export interface NasCssElement {
  readonly root: boolean;
  readonly attributes: Readonly<Record<string, string>>;
}

/** The specificity of one compound selector, as `[ids, classes and attributes, elements]`. */
export type NasSpecificity = readonly [number, number, number];

const ZERO: NasSpecificity = [0, 0, 0];
const add = (a: NasSpecificity, b: NasSpecificity): NasSpecificity => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Whether a compound selector (no combinator) matches the element, and its specificity; null when it does not match. */
export function matchCompound(selector: string, element: NasCssElement): NasSpecificity | null {
  let rest = selector.trim();
  let spec: NasSpecificity = ZERO;
  if (rest === '' || /[\s>+~]/.test(rest.replace(/\([^()]*\)|\[[^\]]*\]/g, (m) => m.replace(/[\s>+~]/g, '_')))) return null;
  while (rest.length > 0) {
    if (rest.startsWith(':root')) {
      if (!element.root) return null;
      spec = add(spec, [0, 1, 0]);
      rest = rest.slice(':root'.length);
    } else if (rest.startsWith('[')) {
      const end = rest.indexOf(']');
      const m = /^\[\s*([\w-]+)\s*(?:(\^=|=)\s*"([^"]*)")?\s*\]$/.exec(rest.slice(0, end + 1));
      if (!m) throw new Error(`an attribute selector the engine does not write: ${rest.slice(0, end + 1)}`);
      const value = element.attributes[m[1]!];
      if (value === undefined) return null;
      if (m[2] === '=' && value !== m[3]) return null;
      if (m[2] === '^=' && !value.startsWith(m[3]!)) return null;
      spec = add(spec, [0, 1, 0]);
      rest = rest.slice(end + 1);
    } else if (rest.startsWith(':not(') || rest.startsWith(':where(') || rest.startsWith(':is(')) {
      const name = rest.slice(1, rest.indexOf('('));
      let depth = 0;
      let end = -1;
      for (let i = rest.indexOf('('); i < rest.length; i++) {
        if (rest[i] === '(') depth++;
        else if (rest[i] === ')' && --depth === 0) {
          end = i;
          break;
        }
      }
      const args = splitTop(rest.slice(rest.indexOf('(') + 1, end), ',');
      const matched = args.map((a) => matchCompound(a, element));
      const best = matched.filter((m): m is NasSpecificity => m !== null).sort((a, b) => compareSpecificity(b, a))[0] ?? null;
      if (name === 'not') {
        if (best !== null) return null;
        const own = args.map((a) => matchCompound(a, { root: true, attributes: { ...element.attributes, ...attributesNamedIn(a) } }));
        spec = add(spec, own.filter((m): m is NasSpecificity => m !== null).sort((a, b) => compareSpecificity(b, a))[0] ?? ZERO);
      } else {
        if (best === null) return null;
        if (name === 'is') spec = add(spec, best);
      }
      rest = rest.slice(end + 1);
    } else {
      throw new Error(`a selector the engine does not write: ${selector}`);
    }
  }
  return spec;
}

/** The attributes a selector names, each set so the selector could match: what `:not()` counts toward specificity. */
function attributesNamedIn(selector: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of selector.matchAll(/\[\s*([\w-]+)\s*(?:(?:\^=|=)\s*"([^"]*)")?\s*\]/g)) out[m[1]!] = m[2] ?? '';
  return out;
}

/** Orders two specificities: negative when `a` is lower. */
export function compareSpecificity(a: NasSpecificity, b: NasSpecificity): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

/** Whether a media condition holds for a page whose system prefers `os`: only the color-scheme query is read. */
export function mediaHolds(media: string | null, os: 'light' | 'dark'): boolean {
  if (media === null) return true;
  const m = /^\(\s*prefers-color-scheme\s*:\s*(light|dark)\s*\)$/.exec(media);
  return m !== null && m[1] === os;
}
