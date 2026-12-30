/**
 * The pages' code, compiled as a reader's application compiles it: each `ts` and `html` fence against the built package, under the
 * strict settings a new Angular application has.
 *
 * - A `ts` fence is a module of its own.
 * - An `html` fence is the template of a component that imports every part of the kit, the router's link, the forms directives and
 *   the CDK's drag and drop.
 * - A fragment leaves out what a reader already has. A comment right above its fence holds it, `<!-- code` on a line of its own,
 *   then TypeScript, then `-->`: for a `ts` fence the lines written before the code, or around it where a line holds `// the code`;
 *   for an `html` fence the component's members, after any `import` lines. A line `// in './themes'` starts the text of a module
 *   the code imports and a reader writes. No reader sees a context: a page draws no comment, and the package's copy of the pages is
 *   written without them (`withoutContexts`).
 *
 * A `templateUrl` whose file is the reader's own is read as an empty template.
 */
import { join, posix, relative } from 'node:path';
import * as ng from '@angular/compiler-cli';
import ts from 'typescript';

const CONTEXT = /^<!-- code\r?\n([\s\S]*?)^-->\r?\n/gm;
const PLACE = '// the code';
const MODULE = /^\/\/ in '([^']+)'$/;

/** A page's text with its fences' contexts taken out, as the package ships it. */
export const withoutContexts = (text) => text.replace(new RegExp(`${CONTEXT.source}(?:\\r?\\n)?`, 'gm'), '');

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

/** Each `ts` and `html` fence of a page: its language, the line its code starts on, its code, and its context with that one's line. */
export function codeFences({ path, text }) {
  const contexts = [...text.matchAll(CONTEXT)].map((m) => ({ code: m[1], line: lineOf(text, m.index) + 1, end: m.index + m[0].length }));
  const fences = [...text.matchAll(/^```(\w+)[^\n]*\n([\s\S]*?)^```/gm)].map((m) => ({
    path,
    language: m[1],
    code: m[2].replace(/\r/g, ''),
    line: lineOf(text, m.index) + 1,
    context: contexts.find(({ end }) => end <= m.index && text.slice(end, m.index).trim() === '') ?? null,
  }));
  const used = new Set(fences.map((fence) => fence.context));
  const stray = contexts.filter((context) => !used.has(context)).map((context) => ({ path, line: context.line - 1 }));
  return { fences: fences.filter(({ language }) => language === 'ts' || language === 'html'), stray };
}

/** Lines of a file to compile, each with the page's line it came from (null for one this check wrote). */
const numbered = (code, line) =>
  code
    .replace(/\r/g, '')
    .replace(/\n$/, '')
    .split('\n')
    .map((text, i) => ({ text, at: line + i }));
const written = (text) => ({ text, at: null });

/** What every template of the pages may use without saying so: the kit's parts, then the platform's own directives. */
function templateImports(parts) {
  const groups = [
    ...parts,
    ['@angular/forms', ['FormsModule', 'ReactiveFormsModule']],
    ['@angular/forms/signals', ['FormField']],
    ['@angular/router', ['RouterLink', 'RouterOutlet']],
    ['@angular/cdk/drag-drop', ['CdkDrag', 'CdkDragHandle', 'CdkDropList']],
  ];
  return {
    lines: groups.map(([entry, names]) => `import { ${names.join(', ')} } from '${entry}';`),
    names: groups.flatMap(([, names]) => names),
  };
}

/** A context's lines in two: the code's own, and each module the code imports, by the path that specifier is looked for at. */
function sections(lines) {
  const own = [];
  const modules = {};
  let into = own;
  for (const line of lines) {
    const specifier = MODULE.exec(line.text)?.[1];
    if (!specifier) into.push(line);
    else into = modules[specifier.startsWith('.') ? `${posix.normalize(specifier)}.ts` : `node_modules/${specifier}/index.d.ts`] = [];
  }
  return { own, modules };
}

/** The files one fence compiles as, by name: a module, or a component and its template, and the modules its context gives. */
function filesOf(fence, parts) {
  const { own: context, modules } = sections(fence.context ? numbered(fence.context.code, fence.context.line) : []);
  const code = numbered(fence.code, fence.line);
  if (fence.language === 'ts') {
    const place = context.findIndex(({ text }) => text.trim() === PLACE);
    const around = place < 0 ? [...context, ...code] : [...context.slice(0, place), ...code, ...context.slice(place + 1)];
    return { ...modules, 'code.ts': [...around, written('export {};')] };
  }
  const isImport = ({ text }) => /^import\b/.test(text);
  const all = templateImports(parts);
  return {
    ...modules,
    'code.html': code,
    'code.ts': [
      written("import { Component } from '@angular/core';"),
      ...all.lines.map(written),
      ...context.filter(isImport),
      written(`@Component({ selector: 'docs-code', imports: [${all.names.join(', ')}], templateUrl: './code.html' })`),
      written('export class DocsCode {'),
      ...context.filter((line) => !isImport(line)),
      written('}'),
    ],
  };
}

/** The settings of a new Angular application. */
const SETTINGS = {
  noEmit: true,
  strict: true,
  noImplicitOverride: true,
  noPropertyAccessFromIndexSignature: true,
  noImplicitReturns: true,
  noFallthroughCasesInSwitch: true,
  skipLibCheck: true,
  isolatedModules: true,
  experimentalDecorators: true,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.Preserve,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  lib: ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
  types: ['node', 'vitest/globals'],
  strictTemplates: true,
  strictInjectionParameters: true,
  strictInputAccessModifiers: true,
};

/**
 * Compiles the fences and answers what does not compile, as `{ path, line, message }`. `entries` maps each entry of the package to
 * its typings' file, `parts` lists the parts each entry exports, and `root` is a folder whose `node_modules` holds Angular. Nothing
 * is written to the disk.
 */
export function compileFences(fences, { root, entries, parts }) {
  const folder = join(root, 'docs-code').split('\\').join('/');
  const files = new Map();
  fences.forEach((fence, i) => {
    for (const [name, lines] of Object.entries(filesOf(fence, parts)))
      files.set(posix.join(folder, `${i}`, 'page', name), { fence, lines });
  });
  const folders = new Set([...files.keys()].flatMap((file) => file.split('/').map((_, i, all) => all.slice(0, i).join('/'))));
  const textOf = (file) =>
    files
      .get(file.split('\\').join('/'))
      ?.lines.map(({ text }) => text)
      .join('\n');
  const options = { ...SETTINGS, paths: Object.fromEntries(Object.entries(entries).map(([entry, file]) => [entry, [file]])) };
  const host = ng.createCompilerHost({ options });
  const { directoryExists, fileExists, readFile, getSourceFile } = host;
  Object.assign(host, {
    getCurrentDirectory: () => root,
    // A module is looked for only in a folder that is there.
    directoryExists: (name) => folders.has(name.split('\\').join('/')) || directoryExists.call(host, name),
    fileExists: (file) => textOf(file) !== undefined || fileExists.call(host, file),
    readFile: (file) => textOf(file) ?? readFile.call(host, file),
    getSourceFile: (file, target, ...rest) => {
      const text = textOf(file);
      return text === undefined ? getSourceFile.call(host, file, target, ...rest) : ts.createSourceFile(file, text, target, true);
    },
    resourceNameToFileName: (name, from) => posix.join(posix.dirname(from.split('\\').join('/')), name),
    readResource: (file) => textOf(file) ?? '',
  });
  const rootNames = [...files.keys()].filter((file) => file.endsWith('/code.ts'));
  const program = ng.createProgram({ rootNames, options, host });
  const found = [
    ...program.getTsOptionDiagnostics(),
    ...program.getNgOptionDiagnostics(),
    ...program.getTsSyntacticDiagnostics(),
    ...program.getTsSemanticDiagnostics(),
    ...program.getNgStructuralDiagnostics(),
    ...program.getNgSemanticDiagnostics(),
  ].filter(({ category }) => category === ts.DiagnosticCategory.Error);
  const findings = found.map((diagnostic) => {
    const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ').replace(/\s+/g, ' ');
    const file = diagnostic.file?.fileName.split('\\').join('/');
    const known = file && files.get(file);
    if (!known) return { path: file ? relative(root, file).split('\\').join('/') : 'the compiler', line: 1, message };
    const { line } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start ?? 0);
    return { path: known.fence.path, line: known.lines[line]?.at ?? known.fence.line, message };
  });
  // A template names one wrong thing once for each check it fails: a reader needs it once.
  return [...new Map(findings.map((finding) => [JSON.stringify(finding), finding])).values()];
}
