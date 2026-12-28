#!/usr/bin/env node
/**
 * The class lists a host's Tailwind registers through the kit's stylesheets, generated from the kit's templates and the class
 * strings its TypeScript holds, never from a scan of its comments: a word in a comment must never mint CSS in a host.
 *
 *   node scripts/classes.mjs --write   write projects/ui-kit/styles/classes.txt and examples-classes.txt
 *   node scripts/classes.mjs --check   exit 1 when either differs from what this writes
 *
 * classes.txt holds every class the parts use; examples-classes.txt every class the examples use that no part does.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const library = join(root, 'projects/ui-kit');
const styles = join(library, 'styles');

const walk = (dir) =>
  existsSync(dir)
    ? readdirSync(dir).flatMap((name) => {
        const p = join(dir, name);
        return statSync(p).isDirectory() ? walk(p) : [p];
      })
    : [];

/** A token that can be a class: no spaces, no quotes, no braces. */
const CLASS_TOKEN = /^[!-]?[a-z0-9@*[][^\s"'`{}]*$/;
const tokens = (text) => text.split(/\s+/).filter((t) => t && CLASS_TOKEN.test(t));

/** The names a TypeScript string holds classes under: a class list, a look (`look`, `pageLook`, `LOOKS`), a trigger's or a field's class map. */
const HOLDS_CLASSES =
  /class|Class|CLASS|[a-z]Look|LOOK|^(look|box|figure|unit|color|listPanel|pillTrigger|floating|TRIGGER|FIELD|PILL|SECOND|md|sm|xs|field|pill|icon|surface)$/;

/** Files that hold no class strings: drawings and media queries. */
const NO_CLASSES = /(glyphs|screen|examples|sources.generated).ts$/;

/** The string literals of an Angular expression (a `[class]` binding's ternary, an `[ngClass]` key). */
const literalsOf = (expression) => [...expression.matchAll(/'([^']*)'|"([^"]*)"/g)].map((m) => m[1] ?? m[2]);

function fromTemplate(html) {
  const found = [];
  // Comments never mint.
  const text = html.replace(/<!--[\s\S]*?-->/g, '');
  for (const m of text.matchAll(/\sclass="([^"]*)"/g)) if (!m[1].includes('{{')) found.push(...tokens(m[1]));
  for (const m of text.matchAll(/\[class\.([^\]]+)\]=/g)) found.push(m[1]);
  for (const m of text.matchAll(/\[(?:class|attr\.class|ngClass)\]="([^"]*)"/g)) for (const s of literalsOf(m[1])) found.push(...tokens(s));
  return found;
}

/** The class strings a TypeScript file holds: a host's class and class bindings, and every string under a class-holding name. */
export function fromScript(file, text = readFileSync(file, 'utf8')) {
  const found = [];
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const nameOf = (node) => (node.name && (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) ? node.name.text : null);
  const holds = (node) => {
    // A literal in a type, or one compared with a value, is a value, never a class.
    for (let at = node.parent; at; at = at.parent) if (ts.isTypeNode(at)) return false;
    const parent = node.parent;
    // A literal that names a property (a look map's key) is a name, never a class.
    if ((ts.isPropertyAssignment(parent) || ts.isPropertyDeclaration(parent)) && parent.name === node) return false;
    // A literal handed to a call (a view query's name, a media key) is an argument, never a class.
    if (ts.isCallExpression(parent) && parent.arguments.includes(node)) return false;
    if (
      ts.isBinaryExpression(parent) &&
      [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(parent.operatorToken.kind)
    )
      return false;
    for (let at = node.parent; at; at = at.parent) {
      if (ts.isPropertyAssignment(at) || ts.isVariableDeclaration(at) || ts.isPropertyDeclaration(at)) {
        const name = nameOf(at);
        if (name === null) continue;
        if (name.startsWith('[')) return false;
        // An input's or an output's public name, whatever the field that holds it is called.
        if (name === 'alias') return false;
        // The tooltip's look is a class string; its behavior is a word.
        if (name === 'tooltip')
          return !!at.parent?.parent && ts.isPropertyAssignment(at.parent.parent) && nameOf(at.parent.parent) === 'looks';
        if (HOLDS_CLASSES.test(name) || name === 'class') return true;
      }
      if (ts.isFunctionLike(at) && !ts.isArrowFunction(at)) return false;
    }
    return false;
  };
  source.forEachChild(function visit(node) {
    if (ts.isPropertyAssignment(node)) {
      const name = nameOf(node);
      const host = name?.match(/^\[class\.([^\]]+)\]$/);
      if (host) found.push(host[1]);
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (holds(node)) found.push(...tokens(node.text));
    } else if (ts.isTemplateExpression(node)) {
      if (holds(node)) {
        found.push(...tokens(node.head.text));
        for (const span of node.templateSpans) found.push(...tokens(span.literal.text));
      }
    }
    node.forEachChild(visit);
  });
  return found;
}

function collect(folders) {
  const found = new Set();
  for (const folder of folders) {
    for (const file of walk(join(library, folder))) {
      if (file.endsWith('.spec.ts') || NO_CLASSES.test(file)) continue;
      const got = file.endsWith('.html')
        ? fromTemplate(readFileSync(file, 'utf8'))
        : file.endsWith('.ts') && !file.includes('examples')
          ? fromScript(file)
          : [];
      if (process.env.WHY) for (const c of got) if (c === process.env.WHY) console.error(`${c} <- ${relative(root, file)}`);
      got.forEach((c) => found.add(c));
    }
  }
  return found;
}

/** The folder of every entry but the examples, read from the library's `exports`: a new entry's classes are listed with no edit here. */
function entryFolders() {
  const exports = JSON.parse(readFileSync(join(library, 'package.json'), 'utf8')).exports;
  return Object.values(exports)
    .filter((target) => typeof target === 'string' && target.endsWith('/public-api.ts') && !target.startsWith('./examples/'))
    .map((target) => target.replace(/^\.\//, '').replace(/\/public-api\.ts$/, ''));
}

function lists() {
  const parts = collect(entryFolders());
  const examples = [...collect(['examples/src'])].filter((c) => !parts.has(c));
  const text = (set) => [...set].sort().join('\n') + '\n';
  return { 'classes.txt': text(parts), 'examples-classes.txt': text(new Set(examples)) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2];
  const wanted = lists();
  if (mode === '--write') {
    for (const [name, text] of Object.entries(wanted)) writeFileSync(join(styles, name), text);
    console.log(
      `classes: wrote ${Object.keys(wanted)
        .map((n) => relative(root, join(styles, n)))
        .join(' and ')}`,
    );
  } else if (mode === '--check') {
    const stale = Object.entries(wanted).filter(([name, text]) => {
      const path = join(styles, name);
      return !existsSync(path) || readFileSync(path, 'utf8').replace(/\r\n/g, '\n') !== text;
    });
    if (stale.length > 0) {
      for (const [name, text] of stale) {
        const now = existsSync(join(styles, name))
          ? new Set(readFileSync(join(styles, name), 'utf8').split(/\r?\n/).filter(Boolean))
          : new Set();
        const next = new Set(text.split('\n').filter(Boolean));
        const added = [...next].filter((c) => !now.has(c));
        const removed = [...now].filter((c) => !next.has(c));
        console.error(`classes: ${name} differs from the templates and class strings: +${added.join(' +')} -${removed.join(' -')}`);
      }
      console.error('classes: run npm run classes and review the difference');
      process.exit(1);
    }
    console.log(
      `classes: both lists match (${wanted['classes.txt'].trim().split('\n').length} and ${wanted['examples-classes.txt'].trim().split('\n').length} classes)`,
    );
  } else {
    console.error('usage: classes.mjs --write | --check');
    process.exit(2);
  }
}
