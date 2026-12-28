#!/usr/bin/env node
/**
 * The examples' sources and manifest, generated from the examples' own files, never written by hand.
 *
 *   node scripts/examples.mjs --write            write projects/ui-kit/examples/src/sources.generated.ts
 *   node scripts/examples.mjs --check            exit 1 when that file differs from what this writes
 *   node scripts/examples.mjs --manifest <file>  write the manifest: each example's id, part, name, caption, source and
 *                                                rendered markup (goldens/examples/<id>.html, which the examples' spec writes)
 *
 * An example drawn by the part with inputs gets a whole standalone component as its source: the part's element with each input
 * bound to a field holding the value as the examples file writes it, an array or an object `as const`. An example drawn by its own component gets that component,
 * its template written inline.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const library = join(root, 'projects/ui-kit');
const examplesFile = join(library, 'examples/src/examples.ts');
const generatedFile = join(library, 'examples/src/sources.generated.ts');
const goldens = join(root, 'goldens/examples');

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

/** Every exported class of the library's entries: its name, its selector, its entry and whether it is a form control. */
function classes() {
  const found = new Map();
  // A part the main entry names again is shown imported from there; any other, from its own entry.
  const main = readFileSync(join(library, 'src/public-api.ts'), 'utf8');
  const named = new Set([...main.matchAll(/export \* from '([^']+)'/g)].map((m) => m[1]));
  for (const [key, target] of Object.entries(JSON.parse(readFileSync(join(library, 'package.json'), 'utf8')).exports)) {
    if (typeof target !== 'string' || !target.endsWith('/src/public-api.ts') || key === '.' || key === './examples') continue;
    const own = `@naswerks/ui-kit/${key.slice(2)}`;
    const entry = named.has(own) ? '@naswerks/ui-kit' : own;
    for (const file of walk(join(library, dirname(target))).filter((p) => p.endsWith('.ts') && !p.endsWith('.spec.ts'))) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(/selector: '([^']+)'[\s\S]*?export class (Nas\w+)(?:<[^>]*>)?( extends [^{]*)?/g)) {
        found.set(match[2], { selector: match[1], entry, control: /model<|NasPickerInputs|NasControlState/.test(text) });
      }
    }
  }
  return found;
}

const prop = (object, name) => object.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText() === name);
const stringOf = (node) => (node && ts.isStringLiteralLike(node.initializer) ? node.initializer.text : null);

/**
 * The poster an example declares, as the manifest carries it: `{ kind: 'markup' }` (the `MARKUP` constant), `{ kind: 'rest', example }`
 * or `{ kind: 'frame', height }`, so a build that reads no TypeScript draws each preview as the example asks.
 */
function posterOf(example) {
  const poster = prop(example, 'poster')?.initializer;
  if (!poster) throw new Error(`${stringOf(prop(example, 'id'))}: no poster`);
  if (ts.isIdentifier(poster) && poster.text === 'MARKUP') return { kind: 'markup' };
  if (!ts.isObjectLiteralExpression(poster)) throw new Error(`${stringOf(prop(example, 'id'))}: a poster is MARKUP or an object`);
  const kind = stringOf(prop(poster, 'kind'));
  if (kind === 'markup') return { kind };
  if (kind === 'rest') return { kind, example: stringOf(prop(poster, 'example')) };
  if (kind === 'frame') return { kind, height: stringOf(prop(poster, 'height')) };
  throw new Error(`${stringOf(prop(example, 'id'))}: an unknown poster kind ${kind}`);
}

/** The examples as the examples file writes them. */
function readExamples() {
  const source = ts.createSourceFile(examplesFile, readFileSync(examplesFile, 'utf8'), ts.ScriptTarget.Latest, true);
  const imports = new Map();
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !statement.importClause?.namedBindings) continue;
    const from = statement.moduleSpecifier.text;
    for (const element of statement.importClause.namedBindings.elements ?? []) imports.set(element.name.text, from);
  }
  let list = null;
  source.forEachChild(function visit(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText() === 'NAS_EXAMPLES') list = node.initializer;
    node.forEachChild(visit);
  });
  if (!list || !ts.isArrayLiteralExpression(list)) throw new Error('examples.ts holds no NAS_EXAMPLES array');
  return list.elements
    .map((entry) => {
      const part = stringOf(prop(entry, 'id'));
      const component = prop(entry, 'component').initializer.getText();
      const examples = prop(entry, 'examples').initializer.elements.map((example) => ({
        id: stringOf(prop(example, 'id')),
        name: stringOf(prop(example, 'name')),
        caption: stringOf(prop(example, 'caption')),
        inputs: prop(example, 'inputs')?.initializer ?? null,
        component: prop(example, 'component')?.initializer.getText() ?? null,
        poster: posterOf(example),
      }));
      return { part, component, examples };
    })
    .map((entry) => ({ ...entry, imports }));
}

/** A field's name for an input. */
const field = (name) => name;

function inputsSource(component, info, inputs) {
  const names = inputs.properties.map((p) => p.name.getText());
  const bindings = names.map((name) => (name === 'value' && info.control ? `[(value)]="value"` : `[${name}]="${field(name)}"`));
  const element = `<${info.selector} ${bindings.join(' ')} />`;
  const fields = inputs.properties.map((p) => {
    const name = p.name.getText();
    // The value's lines after its first move left together: its closing bracket under the field, its items one step in.
    const [first, ...rest] = p.initializer.getText().split('\n');
    const least = Math.min(...rest.filter((line) => line.trim()).map((line) => line.length - line.trimStart().length));
    const text = [first, ...rest.map((line) => (line.trim() ? `  ${line.slice(least)}` : line))].join('\n');
    if (name === 'value' && info.control) return `  value = ${text};`;
    // An array or an object keeps its literal types (`as const`), so a word a part's input takes from a union, a tone or a state,
    // reaches it as that word and the copied code builds under strict templates.
    const literal = ts.isArrayLiteralExpression(p.initializer) || ts.isObjectLiteralExpression(p.initializer);
    return `  protected readonly ${field(name)} = ${text}${literal ? ' as const' : ''};`;
  });
  return [
    "import { Component } from '@angular/core';",
    `import { ${component} } from '${info.entry}';`,
    '',
    '@Component({',
    "  selector: 'app-example',",
    `  imports: [${component}],`,
    `  template: \`${element}\`,`,
    '})',
    'export class Example {',
    ...fields,
    '}',
    '',
  ].join('\n');
}

/** An example component's file with its template written inline. */
function inlined(file) {
  let text = readFileSync(file, 'utf8');
  const html = text.match(/templateUrl: '\.\/([^']+)'/);
  if (html) {
    const template = readFileSync(join(dirname(file), html[1]), 'utf8')
      .trimEnd()
      .replace(/`/g, '\\`')
      .replace(/\$\{/g, '\\${');
    const indented = template
      .split('\n')
      .map((line, i) => (i === 0 ? line : `    ${line}`))
      .join('\n');
    text = text.replace(html[0], `template: \`\n    ${indented}\n  \``);
  }
  return text;
}

/**
 * An example component's source, whole: its template inline, and any other example file it imports (`./letter-icon`) written into
 * the same source before it, with the two files' imports merged, so the code a reader copies builds alone.
 */
function componentSource(name, from) {
  const file = join(dirname(examplesFile), `${from.replace(/^\.\//, '')}.ts`);
  const text = inlined(file);
  const parsed = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const declarations = parsed.statements.filter(ts.isImportDeclaration);
  const siblings = declarations.filter((d) => d.moduleSpecifier.text.startsWith('./'));
  if (siblings.length === 0) return text;
  const imports = new Map();
  const bodies = [];
  const take = (source, own) => {
    for (const declaration of source.statements.filter(ts.isImportDeclaration)) {
      const module = declaration.moduleSpecifier.text;
      if (module.startsWith('./')) continue;
      const names = imports.get(module) ?? new Set();
      for (const element of declaration.importClause?.namedBindings?.elements ?? []) names.add(element.getText());
      imports.set(module, names);
    }
    const last = source.statements.filter(ts.isImportDeclaration).at(-1);
    bodies.push(own.slice(last ? last.end : 0).trim());
  };
  for (const sibling of siblings) {
    const siblingFile = join(dirname(file), `${sibling.moduleSpecifier.text.replace(/^\.\//, '')}.ts`);
    const siblingText = inlined(siblingFile);
    take(ts.createSourceFile(siblingFile, siblingText, ts.ScriptTarget.Latest, true), siblingText);
  }
  take(parsed, text);
  const lines = [...imports].map(([module, names]) => `import { ${[...names].join(', ')} } from '${module}';`);
  return `${lines.join('\n')}\n\n${bodies.join('\n\n')}\n`;
}

function sources() {
  const known = classes();
  const out = {};
  for (const entry of readExamples()) {
    for (const example of entry.examples) {
      if (example.component) {
        out[example.id] = componentSource(example.component, entry.imports.get(example.component));
      } else {
        const info = known.get(entry.component);
        if (!info) throw new Error(`${example.id}: no selector found for ${entry.component}`);
        out[example.id] = inputsSource(entry.component, info, example.inputs);
      }
    }
  }
  return out;
}

function generated() {
  const body = Object.entries(sources())
    .map(([id, text]) => `  ${JSON.stringify(id)}: ${JSON.stringify(text)},`)
    .join('\n');
  return [
    "// Generated by scripts/examples.mjs from each example's own files: run `npm run examples`, never edit it.",
    'export const SOURCES: Readonly<Record<string, string>> = {',
    body,
    '};',
    '',
  ].join('\n');
}

function manifest() {
  const all = sources();
  const examples = [];
  for (const entry of readExamples()) {
    for (const example of entry.examples) {
      const golden = join(goldens, `${example.id}.html`);
      if (!existsSync(golden)) throw new Error(`no rendered markup for ${example.id} (${relative(root, golden)}): run the examples' spec`);
      examples.push({
        id: example.id,
        part: entry.part,
        name: example.name,
        caption: example.caption,
        source: all[example.id],
        poster: example.poster,
        markup: readFileSync(golden, 'utf8').replace(/\r\n/g, '\n').trimEnd(),
      });
    }
  }
  return JSON.stringify({ version: 1, examples }, null, 2) + '\n';
}

const [mode, target] = process.argv.slice(2);
if (mode === '--write') {
  writeFileSync(generatedFile, generated());
  console.log(`examples: wrote ${relative(root, generatedFile)}`);
} else if (mode === '--check') {
  const now = existsSync(generatedFile) ? readFileSync(generatedFile, 'utf8').replace(/\r\n/g, '\n') : '';
  if (now !== generated()) {
    console.error(`examples: ${relative(root, generatedFile)} differs from what the examples' files give; run npm run examples`);
    process.exit(1);
  }
  console.log('examples: the generated sources match the examples');
} else if (mode === '--manifest' && target) {
  writeFileSync(target, manifest());
  console.log(`examples: wrote the manifest to ${target}`);
} else {
  console.error('usage: examples.mjs --write | --check | --manifest <file>');
  process.exit(2);
}
