/**
 * The kit's laws as predicates over files, each a function from a list of `{ path, text }` to the violations it finds. The tests
 * beside this module run each over the tree, and over a planted violation, which must be found.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

export const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const SKIP =
  /(^|\/)(node_modules|dist|\.angular|coverage|test-results|playwright-report|out-tsc|\.git)(\/|$)|package-lock\.json$|\.tgz$|\.png$/;

/** Every file the repository holds, read as text, its path relative to the root with forward slashes. */
export function repositoryFiles(from = root) {
  const walk = (dir) =>
    readdirSync(dir).flatMap((name) => {
      const p = join(dir, name);
      const rel = relative(root, p).split('\\').join('/');
      if (SKIP.test(rel)) return [];
      return statSync(p).isDirectory() ? walk(p) : [rel];
    });
  return walk(from).map((path) => ({ path, text: readFileSync(join(root, path), 'utf8') }));
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const inLibrary = (f) => f.path.startsWith('projects/ui-kit/');
const isSpec = (f) => /\.spec\.ts$|test-support\//.test(f.path);
const source = (f) => inLibrary(f) && !isSpec(f) && /\.(ts|html|css)$/.test(f.path);

// ── No tracking id, no emoji, no history ────────────────────────────────────────────────────────────────────────────────────
const TRACKING_ID = /\b[A-Z]{1,4}-[0-9]+\b/g;
const ALLOWED_IDS = new Set(['UTF-8', 'ISO-8601', 'SHA-256']);

export function strayMarks(files) {
  const found = [];
  for (const f of files) {
    for (const m of f.text.matchAll(TRACKING_ID))
      if (!ALLOWED_IDS.has(m[0])) found.push(`${f.path}:${lineOf(f.text, m.index)}: tracking id ${m[0]}`);
    for (const m of f.text.matchAll(/\p{Extended_Pictographic}/gu)) found.push(`${f.path}:${lineOf(f.text, m.index)}: emoji ${m[0]}`);
  }
  return found;
}

/**
 * History in a comment, a test's name or a page: a date, a pull request's number, or words about how the code used to be. The
 * CHANGELOG is the one place history is written.
 */
export function historyInComments(files) {
  const found = [];
  const HISTORY = /\b20\d\d-\d\d-\d\d\b|(?:^|\s)#\d{2,}\b|\b(previously|formerly|was renamed|renamed from|the old name|used to be)\b/i;
  const check = (f, text, index, where) => {
    const hit = HISTORY.exec(text);
    if (hit) found.push(`${f.path}:${lineOf(f.text, index)}: history in ${where}: "${hit[0]}"`);
  };
  for (const f of files.filter((f) => !f.path.startsWith('scripts/pins/') && f.path !== 'CHANGELOG.md')) {
    if (/\.(ts|mjs|js|css|html)$/.test(f.path)) {
      for (const m of f.text.matchAll(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|<!--[\s\S]*?-->/g)) check(f, m[0], m.index, 'a comment');
    }
    if (/\.(spec|test)\.(ts|mjs)$/.test(f.path)) {
      for (const m of f.text.matchAll(/\b(?:it|test|describe)\(\s*(['"`])(.*?)\1/g)) check(f, m[2], m.index, "a test's name");
    }
    if (f.path.endsWith('.md')) {
      const prose = f.text.replace(/```[\s\S]*?```/g, (c) => c.replace(/[^\n]/g, ' '));
      for (const m of prose.matchAll(/[^\n]+/g)) check(f, m[0], m.index, 'a page');
    }
  }
  return found;
}

// ── Color and CSS ────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * A color written as a value instead of a theme's variable: in a sheet, any hex, rgb(), hsl(), oklch(), oklab(), lab() or lch()
 * in a declaration; in a template or a TypeScript string, a color function anywhere, and a hex inside a class's arbitrary
 * value (`bg-[#…]`) or a style.
 */
export function literalColors(files) {
  const found = [];
  const FUNCTION = /\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(\s*[\d.]/g;
  const HEX = /#[0-9a-fA-F]{3,8}(?![\w-])/g;
  for (const f of files.filter(source)) {
    const text = f.text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, (c) => ' '.repeat(c.length));
    const report = (m) => found.push(`${f.path}:${lineOf(f.text, m.index)}: literal color ${m[0]}`);
    if (f.path.endsWith('.css')) {
      for (const d of text.matchAll(/[\w-]+\s*:\s*([^;{}]+)/g)) {
        const at = d.index + d[0].indexOf(d[1]);
        for (const m of d[1].matchAll(FUNCTION)) report({ 0: m[0], index: at + m.index });
        for (const m of d[1].matchAll(HEX)) report({ 0: m[0], index: at + m.index });
      }
      continue;
    }
    for (const m of text.matchAll(FUNCTION)) report(m);
    for (const m of text.matchAll(/-\[#[0-9a-fA-F]{3,8}\]|style(?:\.[\w-]+)?\]?\s*[=:]\s*["'`][^"'`]*#[0-9a-fA-F]{3,8}/g)) report(m);
  }
  return found;
}

export function componentCss(files) {
  return files
    .filter((f) => source(f) && f.path.endsWith('.ts'))
    .flatMap((f) =>
      [...f.text.matchAll(/\bstyleUrls?\s*:|\bstyles\s*:\s*[[`'"]/g)].map((m) => `${f.path}:${lineOf(f.text, m.index)}: component CSS`),
    );
}

// ── Imports ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * The entries that may import the CDK or @angular/aria, by their folders. The table's entries are not among them: none needs
 * either, and none imports a picker, so a page with a table and no picker loads no picker.
 */
export const ENGINE_ENTRIES = ['projects/ui-kit/forms/', 'projects/ui-kit/lists/'];
/** The entries that may import those entries in turn: their own, and the two that show and drive every part. */
export const ENGINE_USERS = [...ENGINE_ENTRIES, 'projects/ui-kit/examples/', 'projects/ui-kit/testing/'];

export function engineImports(files) {
  const found = [];
  for (const f of files.filter((f) => inLibrary(f) && f.path.endsWith('.ts') && !isSpec(f))) {
    for (const m of f.text.matchAll(
      /(?:from|import)\s*\(?\s*['"](@angular\/(?:cdk|aria)[^'"]*|@naswerks\/ui-kit\/(?:forms|lists)(?:\/[\w-]+)?)['"]/g,
    )) {
      const may = m[1].startsWith('@angular/') ? ENGINE_ENTRIES : ENGINE_USERS;
      if (!may.some((folder) => f.path.startsWith(folder)))
        found.push(`${f.path}:${lineOf(f.text, m.index)}: ${m[1]} imported outside the entries that may`);
    }
  }
  return found;
}

/**
 * The tree is drawn by the kit alone: nothing under `lists/tree/` imports the CDK or @angular/aria, so a page with a tree and no
 * picker or drag loads neither. (Its form contract comes from `./forms/common`, whose other pieces a bundler leaves out.)
 */
export function treeImports(files) {
  return files
    .filter((f) => f.path.startsWith('projects/ui-kit/lists/tree/') && f.path.endsWith('.ts') && !isSpec(f))
    .flatMap((f) =>
      [...f.text.matchAll(/(?:from|import)\s*\(?\s*['"](@angular\/(?:cdk|aria)[^'"]*)['"]/g)].map(
        (m) => `${f.path}:${lineOf(f.text, m.index)}: the tree imports ${m[1]}`,
      ),
    );
}

export function engineEntryImportsAngular(files) {
  return files
    .filter((f) => f.path.startsWith('projects/ui-kit/engine/') && f.path.endsWith('.ts') && !isSpec(f))
    .flatMap((f) =>
      [...f.text.matchAll(/from\s+['"](@angular\/[^'"]+)['"]/g)].map(
        (m) => `${f.path}:${lineOf(f.text, m.index)}: ./engine imports ${m[1]}`,
      ),
    );
}

// ── A part never imports the main entry ──────────────────────────────────────────────────────────────────────────────────
/**
 * The main entry names every general part again, so a part that imported from it would import itself, in a circle. The examples are
 * a page's own code and import from it as a page does.
 */
export function mainEntryImports(files) {
  return files
    .filter((f) => inLibrary(f) && f.path.endsWith('.ts') && !f.path.startsWith('projects/ui-kit/examples/'))
    .flatMap((f) =>
      [...f.text.matchAll(/(?:from|import)\s*\(?\s*['"]@naswerks\/ui-kit['"]/g)].map(
        (m) => `${f.path}:${lineOf(f.text, m.index)}: the main entry imported inside the library`,
      ),
    );
}

// ── Every part has its own behavior spec ─────────────────────────────────────────────────────────────────────────────────
/**
 * The spec census: every component and directive an entry exports (its `public-api.ts`, followed through the files it names) is
 * named by at least one spec in the library. A part no spec names is one whose behavior nothing holds.
 */
export function specCensus(files) {
  const library = files.filter((f) => f.path.startsWith('projects/ui-kit/') && f.path.endsWith('.ts'));
  const specs = library.filter((f) => f.path.endsWith('.spec.ts')).map((f) => f.text);
  const byPath = new Map(library.map((f) => [f.path, f]));
  const found = [];
  for (const api of library.filter((f) => f.path.endsWith('/public-api.ts') && !f.path.includes('/examples/'))) {
    const folder = api.path.slice(0, api.path.lastIndexOf('/'));
    for (const m of api.text.matchAll(/export\s*\{([^}]*)\}\s*from\s*'(\.[^']+)'/g)) {
      const names = m[1]
        .split(',')
        .map((n) => n.trim())
        .filter((n) => n && !n.startsWith('type '));
      const source = byPath.get(`${folder}/${m[2].replace(/^\.\//, '')}.ts`.replace(/\/\.\//g, '/'));
      if (!source) continue;
      for (const name of names) {
        const declared = new RegExp(String.raw`@(Component|Directive)\(\{[\s\S]*?\}\)\s*export (?:abstract )?class ${name}\b`).test(
          source.text,
        );
        if (declared && !specs.some((spec) => new RegExp(String.raw`\b${name}\b`).test(spec)))
          found.push(`${source.path}: ${name} is exported, and no spec names it`);
      }
    }
  }
  return found;
}

// ── A spec leaves a fake clock through test-support/leave-fake-clock.ts ───────────────────────────────────────────────────
/**
 * The unit tests share one page, whose animation frames stop for good when a spec goes back to real time with one pending. A spec
 * that fakes the whole clock therefore calls `leaveFakeClock` or `tearDownFakeClock`, never `vi.useRealTimers()`. One that fakes
 * the date alone leaves no timer behind.
 */
export function fakeClocks(files) {
  return files
    .filter((f) => inLibrary(f) && f.path.endsWith('.spec.ts') && /useFakeTimers\(\s*\)/.test(f.text))
    .flatMap((f) => [...f.text.matchAll(/vi\.useRealTimers\(/g)].map((m) => `${f.path}:${lineOf(f.text, m.index)}: ${m[0]})`));
}

// ── A script runs a tool as Node with the tool's own entry (scripts/cli.mjs), never through a shell ─────────────────────────
export function shellSpawns(files) {
  const found = [];
  for (const f of files.filter((f) => f.path.startsWith('scripts/') && /\.m?js$/.test(f.path) && /child_process/.test(f.text))) {
    for (const m of f.text.matchAll(/\bshell\s*:/g)) found.push(`${f.path}:${lineOf(f.text, m.index)}: a spawn through a shell`);
    for (const m of f.text.matchAll(/\b(?:spawn|spawnSync|exec|execSync|execFile|execFileSync)\(\s*['"](npx|npm)['"]/g))
      found.push(`${f.path}:${lineOf(f.text, m.index)}: ${m[1]} spawned by name, which needs a shell on Windows; use cli.mjs`);
  }
  return found;
}

/** The one entry that may import NGXS, an optional peer: an application without it never loads it. */
export const NGXS_ENTRY = 'projects/ui-kit/ngxs/';

export function ngxsImports(files) {
  return files
    .filter((f) => inLibrary(f) && f.path.endsWith('.ts') && !f.path.startsWith(NGXS_ENTRY))
    .flatMap((f) =>
      [...f.text.matchAll(/(?:from|import)\s*\(?\s*['"](@ngxs\/[^'"]+)['"]/g)].map(
        (m) => `${f.path}:${lineOf(f.text, m.index)}: ${m[1]} imported outside ./ngxs`,
      ),
    );
}

// ── Safe on a server: no bare browser global outside ./testing ───────────────────────────────────────────────────────────
export const BROWSER_GLOBALS = [
  'window',
  'document',
  'navigator',
  'localStorage',
  'sessionStorage',
  'globalThis',
  'matchMedia',
  'requestAnimationFrame',
  'ResizeObserver',
  'IntersectionObserver',
  'MutationObserver',
];

export function bareGlobals(files) {
  const found = [];
  for (const f of files.filter((f) => source(f) && f.path.endsWith('.ts') && !f.path.startsWith('projects/ui-kit/testing/'))) {
    const sf = ts.createSourceFile(f.path, f.text, ts.ScriptTarget.Latest, true);
    const visit = (node) => {
      if (ts.isIdentifier(node) && BROWSER_GLOBALS.includes(node.text)) {
        const parent = node.parent;
        const property =
          (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
          ts.isPropertyAssignment(parent) ||
          ts.isPropertySignature(parent) ||
          ts.isPropertyDeclaration(parent) ||
          ts.isQualifiedName(parent);
        let typed = false;
        for (let at = parent; at; at = at.parent) if (ts.isTypeNode(at)) typed = true;
        const declared =
          ts.isVariableDeclaration(parent) || ts.isParameter(parent) || ts.isBindingElement(parent) || ts.isImportSpecifier(parent);
        if (!property && !typed && !declared) found.push(`${f.path}:${lineOf(f.text, node.getStart())}: bare ${node.text}`);
      }
      node.forEachChild(visit);
    };
    visit(sf);
  }
  return found;
}

// ── Outputs never share a DOM event's name ───────────────────────────────────────────────────────────────────────────────
export function domEventNames() {
  const lib = readFileSync(join(dirname(fileURLToPath(import.meta.resolve('typescript'))), 'lib.dom.d.ts'), 'utf8');
  const names = new Set();
  for (const block of lib.matchAll(/interface (?:\w*EventMap) (?:extends [^{]+)?\{([^}]*)\}/g)) {
    for (const m of block[1].matchAll(/"([\w-]+)":/g)) names.add(m[1]);
  }
  return names;
}

export function outputNames(files, events = domEventNames()) {
  const found = [];
  for (const f of files.filter((f) => source(f) && f.path.endsWith('.ts'))) {
    for (const m of f.text.matchAll(/readonly (\w+) = (output|model)(?:<[^(]*>)?\(([^)]*)\)/g)) {
      const alias = /alias:\s*'([\w-]+)'/.exec(m[3])?.[1];
      const names = m[2] === 'model' ? [`${m[1]}Change`] : [alias ?? m[1]];
      for (const name of names)
        if (events.has(name)) found.push(`${f.path}:${lineOf(f.text, m.index)}: the output ${name} shares a DOM event's name`);
    }
  }
  return found;
}

// ── Motion stops under reduced motion ────────────────────────────────────────────────────────────────────────────────────
// In a sheet, a transition or an animation; in a template or a class string, a transition or an animation class; in script, a
// smooth scroll, which a file may ask for only where it reads prefers-reduced-motion and moves at once under it.
export function motion(files) {
  const found = [];
  for (const f of files.filter(source)) {
    if (f.path.endsWith('.ts')) {
      const code = f.text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (c) => ' '.repeat(c.length));
      if (!/prefers-reduced-motion:\s*reduce/.test(code))
        for (const m of code.matchAll(/(["'`])smooth\1/g))
          found.push(`${f.path}:${lineOf(f.text, m.index)}: a smooth scroll with no prefers-reduced-motion: reduce read`);
    }
    if (f.path.endsWith('.css')) {
      const text = f.text.replace(/\/\*[\s\S]*?\*\//g, '');
      if (/\btransition\s*:|@keyframes|\banimation\s*:/.test(text) && !/prefers-reduced-motion:\s*reduce/.test(text))
        found.push(`${f.path}: motion with no prefers-reduced-motion: reduce rule`);
      continue;
    }
    for (const m of f.text.matchAll(/(["'`])([^"'`\n]*?\b(?:transition|transition-\w+|animate-[\w-]+)\b[^"'`\n]*?)\1/g)) {
      const classes = m[2];
      if (/\btransition/.test(classes) && !/motion-reduce:transition-none/.test(classes))
        found.push(`${f.path}:${lineOf(f.text, m.index)}: a transition with no motion-reduce:transition-none`);
      if (/\banimate-(?!none)/.test(classes) && !/motion-reduce:animate-none/.test(classes))
        found.push(`${f.path}:${lineOf(f.text, m.index)}: an animation with no motion-reduce:animate-none`);
    }
  }
  return found;
}

// ── ARIA id lists are added to, never written whole ──────────────────────────────────────────────────────────────────────
export function ariaIdLists(files) {
  const found = [];
  const WHOLE =
    /\[attr\.aria-(?:describedby|labelledby|controls)\]|'\[attr\.aria-(?:describedby|labelledby|controls)\]'|setAttribute\(\s*['"]aria-(?:describedby|labelledby|controls)['"]|removeAttribute\(\s*['"]aria-(?:describedby|labelledby|controls)['"]/g;
  for (const f of files.filter((f) => source(f) && !f.path.endsWith('aria-ids/aria-ids.ts'))) {
    for (const m of f.text.matchAll(WHOLE)) found.push(`${f.path}:${lineOf(f.text, m.index)}: an ARIA id list written whole`);
  }
  return found;
}

// ── Direction is logical ─────────────────────────────────────────────────────────────────────────────────────────────────
export const PHYSICAL =
  /(?<![\w-])(?:[a-z0-9-]+:)*-?(?:m[lr]|p[lr]|left|right|text-left|text-right|rounded-[lr]|rounded-[tb][lr]|border-[lr]|scroll-m[lr]|scroll-p[lr])(?:-[\w.[\]/%()-]+)?(?![\w-])/g;

export function physicalDirection(files) {
  const found = [];
  for (const f of files.filter((f) => (source(f) || f.path.startsWith('projects/ui-kit/styles/')) && /\.(ts|html|txt)$/.test(f.path))) {
    const text = f.text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|\/\/[^\n]*/g, (c) => ' '.repeat(c.length));
    const strings = f.path.endsWith('.txt')
      ? [[text, 0]]
      : [...text.matchAll(/class="([^"]*)"|(["'`])([^"'`\n]*)\2/g)].map((m) => [m[1] ?? m[3], m.index]);
    for (const [value, at] of strings) {
      for (const m of value.matchAll(PHYSICAL)) {
        if (/^(left|right)$/.test(m[0])) continue;
        found.push(`${f.path}:${lineOf(f.text, at)}: a physical direction class ${m[0]}`);
      }
    }
  }
  return found;
}

// ── Templates: a button's type, no heading role off a heading ────────────────────────────────────────────────────────────
export function buttonTypes(files) {
  return files
    .filter((f) => source(f) && f.path.endsWith('.html'))
    .flatMap((f) =>
      [...f.text.matchAll(/<button\b[^>]*>/g)]
        .filter((m) => !/\stype=/.test(m[0]))
        .map((m) => `${f.path}:${lineOf(f.text, m.index)}: a button with no type`),
    );
}

export function headingRoles(files) {
  return files
    .filter(source)
    .flatMap((f) =>
      [...f.text.matchAll(/role=["']heading["']|'role',\s*'heading'/g)].map((m) => `${f.path}:${lineOf(f.text, m.index)}: role="heading"`),
    );
}

// ── A part sets no outer margin, and a part that is a block has a block host ─────────────────────────────────────────────
const MARGIN = /(?<![\w-])-?m[trblxyse]?-(?!0(?![\w.]))[\w.[\]/%()-]+/;
const BLOCK_TAGS = /^(div|header|nav|section|dl|ul|ol|form|article|aside|footer|main|table|fieldset|label)$/;

export function partBoxes(files) {
  const found = [];
  for (const f of files.filter((f) => source(f) && f.path.endsWith('.ts') && !f.path.includes('/examples/'))) {
    const component = /@Component\(\{([\s\S]*?)\}\)\s*export class (\w+)/.exec(f.text);
    if (!component) continue;
    const templateUrl = /templateUrl:\s*'\.\/([^']+)'/.exec(component[1])?.[1];
    if (!templateUrl) continue;
    const htmlPath = join(dirname(f.path), templateUrl).split('\\').join('/');
    const html =
      files.find((g) => g.path === htmlPath)?.text ?? (existsSync(join(root, htmlPath)) ? readFileSync(join(root, htmlPath), 'utf8') : '');
    const top = html
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/@\w+[^{]*\{|\}/g, '')
      .trim();
    const first = /^<([a-z][\w-]*)([^>]*)>/.exec(top);
    if (!first) continue;
    const staticClass = /\sclass="([^"]*)"/.exec(first[2])?.[1] ?? '';
    if (MARGIN.test(staticClass)) found.push(`${f.path}: the part's root element sets an outer margin (${MARGIN.exec(staticClass)[0]})`);
    const hostClass = /host:\s*\{[\s\S]*?\bclass:\s*['"`]([^'"`]*)['"`]|'\[class\]':/.exec(component[1]);
    if (BLOCK_TAGS.test(first[1]) && !hostClass && !/'\[class\.(block|flex|grid)\]'/.test(component[1]))
      found.push(`${f.path}: ${component[2]} draws a block (${first[1]}) on an inline host`);
  }
  return found;
}

// ── Members: no public writable signal; every public member documented ───────────────────────────────────────────────────
export function members(files) {
  const found = [];
  for (const f of files.filter((f) => source(f) && f.path.endsWith('.ts'))) {
    const sf = ts.createSourceFile(f.path, f.text, ts.ScriptTarget.Latest, true);
    sf.forEachChild(function visit(node) {
      if (ts.isClassDeclaration(node)) {
        for (const member of node.members) {
          if (!ts.isPropertyDeclaration(member) || !member.initializer) continue;
          const flags = ts.getCombinedModifierFlags(member);
          const hidden = flags & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected) || member.name.getText().startsWith('#');
          const init = member.initializer.getText();
          if (!hidden && /^signal\s*[<(]/.test(init))
            found.push(`${f.path}:${lineOf(f.text, member.getStart())}: a public writable signal ${member.name.getText()}`);
        }
      }
      node.forEachChild(visit);
    });
  }
  return found;
}

/**
 * A member only the template reads is protected; a public member of a part is its API and carries a doc comment. Lifecycle hooks
 * and the interfaces' own members (`focus`, `reset`, `value` on a value control) are public by contract.
 */
export function templateMembers(files) {
  const found = [];
  const HOOKS =
    /^ng(OnInit|OnChanges|OnDestroy|DoCheck|AfterContentInit|AfterContentChecked|AfterViewInit|AfterViewChecked|TemplateContextGuard)$/;
  for (const f of files.filter(
    (f) => source(f) && f.path.endsWith('.ts') && !f.path.includes('/examples/') && !f.path.includes('/testing/'),
  )) {
    const sf = ts.createSourceFile(f.path, f.text, ts.ScriptTarget.Latest, true);
    sf.forEachChild(function visit(node) {
      if (ts.isClassDeclaration(node) && ts.getDecorators(node)?.some((d) => /^(Component|Directive)\b/.test(d.expression.getText()))) {
        for (const member of node.members) {
          if (ts.isConstructorDeclaration(member) || ts.isClassStaticBlockDeclaration(member) || !member.name) continue;
          const name = member.name.getText();
          const flags = ts.getCombinedModifierFlags(member);
          if (flags & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected) || name.startsWith('#') || HOOKS.test(name)) continue;
          if (!ts.getJSDocCommentsAndTags(member).length)
            found.push(
              `${f.path}:${lineOf(f.text, member.getStart())}: the public member ${name} has no doc comment; a member the template reads is protected`,
            );
        }
      }
      node.forEachChild(visit);
    });
  }
  return found;
}

/**
 * Small text in a role's color reads the role's ink (`nas-text-{role}`), never Tailwind's own `text-{role}`, whose fill color a
 * stock theme does not make legible as text. Templates and TypeScript strings, the examples' own components included.
 */
export function roleText(files) {
  const ROLE_TEXT = /(?<![\w-])(?:[a-z-]+:)*text-(?:primary|secondary|accent|info|success|warning|error)(?:\/\d+)?(?![\w-])/g;
  return files
    .filter((f) => source(f) && /\.(ts|html)$/.test(f.path) && !f.path.endsWith('sources.generated.ts'))
    .flatMap((f) => {
      const text = f.text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|\/\/[^\n]*/g, (c) => ' '.repeat(c.length));
      return [...text.matchAll(ROLE_TEXT)].map((m) => `${f.path}:${lineOf(f.text, m.index)}: ${m[0]} (a role's text is nas-text-{role})`);
    });
}

// ── An example's signal form is named: an unnamed one's fields take name attributes counting the forms made before it ─────────
export function namedForms(files) {
  const found = [];
  const examples = files.filter((f) => f.path.startsWith('projects/ui-kit/examples/') && f.path.endsWith('.ts') && !isSpec(f));
  for (const f of examples.filter((f) => /from\s+['"]@angular\/forms\/signals['"]/.test(f.text))) {
    const sf = ts.createSourceFile(f.path, f.text, ts.ScriptTarget.Latest, true);
    const visit = (node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'form') {
        const named = node.arguments.some(
          (arg) => ts.isObjectLiteralExpression(arg) && arg.properties.some((p) => p.name?.getText(sf) === 'name'),
        );
        if (!named) found.push(`${f.path}:${lineOf(f.text, node.getStart(sf))}: form() without { name }`);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return found;
}

// ── A poster drawn from an example's markup is what a page may draw with script off ──────────────────────────────────────
export const EXAMPLES_FILE = 'projects/ui-kit/examples/src/examples.ts';
const EXAMPLE_GOLDENS = 'goldens/examples/';

/**
 * Each example's id and the poster it declares, as the examples file writes them: `markup` (the `MARKUP` constant or
 * `{ kind: 'markup' }`), `rest` with the example it names, or `frame` with its height.
 */
export function declaredPosters(text) {
  const sf = ts.createSourceFile(EXAMPLES_FILE, text, ts.ScriptTarget.Latest, true);
  const posters = [];
  const fieldOf = (object, name) => object.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(sf) === name);
  const stringOf = (node) => (node && ts.isStringLiteralLike(node.initializer) ? node.initializer.text : null);
  const visit = (node) => {
    if (ts.isObjectLiteralExpression(node)) {
      const id = stringOf(fieldOf(node, 'id'));
      const poster = fieldOf(node, 'poster')?.initializer;
      if (id && poster) {
        if (ts.isIdentifier(poster) && poster.text === 'MARKUP') posters.push({ id, kind: 'markup' });
        else if (ts.isObjectLiteralExpression(poster)) {
          const kind = stringOf(fieldOf(poster, 'kind'));
          posters.push({ id, kind, example: stringOf(fieldOf(poster, 'example')), height: stringOf(fieldOf(poster, 'height')) });
        } else posters.push({ id, kind: null });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return posters;
}

const TAG = /<([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*\/?>/g;
const ATTRIBUTE = /\s+([^\s=>/]+)(?:="([^"]*)")?/g;

/** What a poster's markup holds that a page drawing it with script off may not: a script, a handler, a style, a link out, an id of another. */
export function posterProblems(id, markup) {
  const problems = [];
  for (const tag of markup.matchAll(TAG)) {
    const name = tag[1].toLowerCase();
    if (name === 'script') problems.push(`a <script>`);
    for (const [, attribute, value = ''] of tag[2].matchAll(ATTRIBUTE)) {
      const lower = attribute.toLowerCase();
      if (lower === 'style') problems.push(`<${name}> has a style attribute (${value.slice(0, 40)})`);
      else if (/^on/.test(lower)) problems.push(`<${name}> has a handler (${attribute})`);
      else if (lower === 'href' && !value.startsWith('#')) problems.push(`<${name}> links to ${value} (a poster links only to a fragment)`);
      else if (lower === 'id' && !value.startsWith(`${id}-`)) problems.push(`<${name}> has the id ${value}, not prefixed by ${id}-`);
    }
  }
  return problems;
}

/**
 * Every poster an example declares as its markup (or another example's, `rest`) is markup a documentation page can draw whole with
 * script off: no script, no handler, no style attribute (an example that needs one declares a sized frame), no link but a fragment,
 * and every id prefixed by the example's id. Read from the examples file and the rendered markup the examples' spec writes.
 */
export function posterMarkup(files) {
  const registry = files.find((f) => f.path === EXAMPLES_FILE);
  if (!registry) return [];
  const goldens = new Map(
    files
      .filter((f) => f.path.startsWith(EXAMPLE_GOLDENS) && f.path.endsWith('.html') && !f.path.endsWith('.received.html'))
      .map((f) => [f.path.slice(EXAMPLE_GOLDENS.length, -'.html'.length), f.text]),
  );
  const found = [];
  for (const { id, kind, example, height } of declaredPosters(registry.text)) {
    if (kind === 'frame') {
      if (!/^\d+(\.\d+)?rem$/.test(height ?? '')) found.push(`${EXAMPLES_FILE}: ${id}'s frame has no height in rem`);
      continue;
    }
    if (kind !== 'markup' && kind !== 'rest') {
      found.push(`${EXAMPLES_FILE}: ${id}'s poster is neither markup, rest nor frame`);
      continue;
    }
    const shown = kind === 'rest' ? example : id;
    const markup = goldens.get(shown);
    if (markup === undefined) {
      found.push(`${EXAMPLES_FILE}: ${id}'s poster has no rendered markup (${EXAMPLE_GOLDENS}${shown}.html)`);
      continue;
    }
    for (const problem of posterProblems(shown, markup)) found.push(`${EXAMPLE_GOLDENS}${shown}.html: ${problem}`);
  }
  return found;
}

export function valueAccessors(files) {
  return files
    .filter(source)
    .flatMap((f) =>
      [...f.text.matchAll(/NG_VALUE_ACCESSOR|ControlValueAccessor/g)].map((m) => `${f.path}:${lineOf(f.text, m.index)}: ${m[0]}`),
    );
}

// ── Every var() is daisyUI's, the kit's with a fallback, defined by the required sheet, or the engine's ────────────────────
export function daisyVariables() {
  const names = new Set();
  const walk = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
  for (const file of walk(join(root, 'node_modules/daisyui')).filter((p) => p.endsWith('.css'))) {
    for (const m of readFileSync(file, 'utf8').matchAll(/(--[\w-]+)\s*:/g)) names.add(m[1]);
  }
  return names;
}

export function variables(files, daisy = daisyVariables()) {
  const found = [];
  const required = files.find((f) => f.path === 'projects/ui-kit/styles/ui-kit.css')?.text ?? '';
  const defined = new Set([...required.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
  for (const f of files.filter((f) => source(f) && !f.path.endsWith('engine.css'))) {
    const text = f.text.replace(/\/\*[\s\S]*?\*\//g, (c) => ' '.repeat(c.length));
    for (const m of text.matchAll(/var\(\s*(--[\w-]+)\s*(,)?|[a-z-]+-\((--[\w-]+)\)/g)) {
      const name = m[1] ?? m[3];
      const fallback = !!m[2];
      if (daisy.has(name) || defined.has(name) || fallback) continue;
      found.push(`${f.path}:${lineOf(f.text, m.index)}: var(${name}) is not daisyUI's, has no fallback and no sheet defines it`);
    }
  }
  return found;
}
