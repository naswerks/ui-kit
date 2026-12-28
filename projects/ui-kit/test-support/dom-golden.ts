import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/**
 * The DOM golden: "no visual change" as a byte-for-byte comparison of rendered markup.
 *
 * `serializeForGolden` returns the markup inside `root` (a fixture's element) and strips only what Angular mints per build or per
 * run: the `_ngcontent-*` and `_nghost-*` encapsulation attributes, the development-mode `ng-reflect-*` attributes and comment
 * nodes (the control-flow anchors). Whitespace is kept.
 *
 * `serializeExample` is the same serializer for an example's markup in the examples' manifest: every id the markup holds is
 * prefixed with the example's id (and every reference to one: `for`, `aria-*` id lists, `list`, `form`), so two examples on one
 * page never share an id; and each form control's state is written as attributes (`value`, `checked`, `selected`, and
 * `indeterminate` as `data-indeterminate`), so a poster shows what the live part shows.
 *
 * `expectGolden` behaves like a snapshot test. A missing or different golden fails and writes `<name>.received.<ext>` beside it
 * for review; the golden itself is never written here. Approving a received file is a rename.
 */

const MINTED_ATTRIBUTE = /^(_ngcontent-|_nghost-|ng-reflect-)/;
const COMMENT_NODE = 8;
const ELEMENT_NODE = 1;
const ID_REFERENCES = [
  'for',
  'aria-describedby',
  'aria-labelledby',
  'aria-controls',
  'aria-activedescendant',
  'aria-owns',
  'list',
  'form',
  'popovertarget',
];

export function serializeForGolden(root: Element): string {
  const clone = root.cloneNode(true) as Element;
  strip(clone);
  return clone.innerHTML;
}

/** An example's markup for the manifest: the golden's markup, its ids prefixed with the example's id and its form state written. */
export function serializeExample(root: Element, exampleId: string): string {
  const clone = root.cloneNode(true) as Element;
  writeFormState(root, clone);
  strip(clone);
  prefixIds(clone, exampleId);
  return clone.innerHTML;
}

function strip(node: Node): void {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === COMMENT_NODE) {
      node.removeChild(child);
    } else if (child.nodeType === ELEMENT_NODE) {
      strip(child);
    }
  }
  if (node.nodeType === ELEMENT_NODE) {
    const element = node as Element;
    for (const attribute of Array.from(element.attributes)) {
      if (MINTED_ATTRIBUTE.test(attribute.name)) element.removeAttribute(attribute.name);
    }
  }
}

/** Each live control's state, read from the rendered element and written on its clone as attributes. */
function writeFormState(live: Element, clone: Element): void {
  const lives = [live, ...Array.from(live.querySelectorAll('*'))];
  const clones = [clone, ...Array.from(clone.querySelectorAll('*'))];
  lives.forEach((element, i) => {
    const copy = clones[i];
    if (!copy) return;
    const tag = element.tagName.toLowerCase();
    if (tag === 'input') {
      const input = element as HTMLInputElement;
      if (input.type === 'checkbox' || input.type === 'radio') {
        if (input.checked) copy.setAttribute('checked', '');
        else copy.removeAttribute('checked');
        if (input.indeterminate) copy.setAttribute('data-indeterminate', '');
      } else if (input.value !== '') {
        copy.setAttribute('value', input.value);
      }
    } else if (tag === 'textarea') {
      copy.textContent = (element as HTMLTextAreaElement).value;
    } else if (tag === 'option') {
      if ((element as HTMLOptionElement).selected) copy.setAttribute('selected', '');
    }
  });
}

/** Every id under `root` prefixed with the example's id, and every reference to one with it. */
function prefixIds(root: Element, prefix: string): void {
  const elements = Array.from(root.querySelectorAll('*'));
  const ids = new Set(elements.map((e) => e.getAttribute('id')).filter((id): id is string => !!id));
  const mapped = (id: string) => (ids.has(id) ? `${prefix}-${id}` : id);
  for (const element of elements) {
    const id = element.getAttribute('id');
    if (id) element.setAttribute('id', mapped(id));
    for (const name of ID_REFERENCES) {
      const value = element.getAttribute(name);
      if (value) element.setAttribute(name, value.split(/\s+/).map(mapped).join(' '));
    }
  }
}

/** The received file a failed comparison leaves beside its golden: `x.html` is `x.received.html`. */
export function receivedPathFor(goldenPath: string): string {
  return goldenPath.replace(/(\.[^./\\]+)$/, '.received$1');
}

export function expectGolden(goldenPath: string, actual: string): void {
  const received = receivedPathFor(goldenPath);
  const expected = existsSync(goldenPath) ? readFileSync(goldenPath, 'utf8').replace(/\r\n/g, '\n') : undefined;
  const content = actual.replace(/\r\n/g, '\n') + '\n';
  if (expected === content) {
    if (existsSync(received)) rmSync(received);
    return;
  }
  mkdirSync(dirname(received), { recursive: true });
  writeFileSync(received, content, 'utf8');
  if (expected === undefined) {
    throw new Error(`no golden at ${goldenPath}; the render was written to ${received} for review`);
  }
  // Angular collapses template whitespace, so a render is usually one long line: report the first differing character with
  // context, not a line number.
  let at = 0;
  while (at < expected.length && at < content.length && expected[at] === content[at]) at++;
  const around = (text: string) => JSON.stringify(text.slice(Math.max(0, at - 80), at + 80));
  throw new Error(
    `the render differs from ${goldenPath} at character ${at}\n` +
      `  golden:   …${around(expected)}…\n` +
      `  rendered: …${around(content)}…\n` +
      `the whole render was written to ${received}`,
  );
}

/** A golden's path: `goldens/<segments>` at the workspace's root, outside every folder Tailwind scans. */
export function goldenPath(...segments: string[]): string {
  return join(workspaceRoot(), 'goldens', ...segments);
}

/** The nearest folder at or above `from` holding `angular.json`: the workspace a spec runs in. */
export function workspaceRoot(from: string = process.cwd()): string {
  let dir = resolve(from);
  for (;;) {
    if (existsSync(join(dir, 'angular.json'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) throw new Error(`no folder at or above ${from} holds angular.json`);
    dir = parent;
  }
}
