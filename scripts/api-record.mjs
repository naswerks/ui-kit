/**
 * The public API of a built package as text, read from its compiled declarations (`.d.ts`) with the TypeScript API.
 *
 *   # <entry>
 *   class NasThing<T> extends Base<T>       a class: its generics and what it extends and implements
 *     selector nas-thing                    where its template finds it
 *     exportAs nasThing                     its name in a template
 *     input nasWidth (width): string        an input by its public name, the field that holds it when the two differ, and its type;
 *                                           then "from <type>" for what a binding may write when a transform takes more,
 *                                           "required" and "two-way"
 *     output closed: void                   an output by its public name, the field when it differs, and what it carries
 *     slot [actions]                        a place its template projects content into
 *     readonly open: Signal<boolean>        any other public member, as it is declared
 *   function, interface, type, const        as declared
 *
 * A part's inherited members and the inputs its host directives expose are listed with its own: a host sees one part. Unions are
 * written in sorted order, `null` and `undefined` last, and a class's lines are sorted within their kind, so only a change of the API
 * moves a line.
 */
import { dirname, resolve, sep } from 'node:path';
import ts from 'typescript';

const printer = ts.createPrinter({ removeComments: true, newLine: ts.NewLineKind.LineFeed });
const { factory } = ts;
const oneLine = (text) => text.replace(/\s+/g, ' ').trim();

/** A type's place in a union: `null` and `undefined` last, the rest by their text. */
const isEmpty = (text) => text === 'null' || text === 'undefined';
const inUnionOrder = (a, b) => Number(isEmpty(a)) - Number(isEmpty(b)) || (a < b ? -1 : a > b ? 1 : 0);

/**
 * A declaration or a type as the record writes it: each type parameter named in `given` replaced by its argument, a union in sorted
 * order, every string in single quotes, and `import("…").Name` as `Name`.
 */
function settled(node, source, given = new Map()) {
  const visitor = (context) => {
    const visit = (n) => {
      if (ts.isTypeReferenceNode(n) && ts.isIdentifier(n.typeName) && given.has(n.typeName.text)) return given.get(n.typeName.text);
      const seen = ts.visitEachChild(n, visit, context);
      if (ts.isStringLiteral(seen)) return factory.createStringLiteral(seen.text, true);
      if (ts.isNumericLiteral(seen)) return factory.createNumericLiteral(seen.text);
      if (ts.isImportTypeNode(seen) && seen.qualifier && !seen.isTypeOf) {
        return factory.createTypeReferenceNode(seen.qualifier, seen.typeArguments);
      }
      if (!ts.isUnionTypeNode(seen)) return seen;
      const members = seen.types.map((type) => [written(type, source), type]).sort(([a], [b]) => inUnionOrder(a, b));
      return factory.createUnionTypeNode(members.map(([, type]) => type));
    };
    return (root) => ts.visitNode(root, visit);
  };
  return ts.transform(node, [visitor]).transformed[0];
}
const written = (node, source) => oneLine(printer.printNode(ts.EmitHint.Unspecified, node, source));
const print = (node, source, given) => written(settled(node, source, given), source);

/** A type written as `Name<Args>`, whether through an import type or a plain reference: its last name and its arguments. */
function reference(type) {
  if (!type) return null;
  const name = ts.isImportTypeNode(type) ? type.qualifier : ts.isTypeReferenceNode(type) ? type.typeName : null;
  if (!name) return null;
  return { name: ts.isQualifiedName(name) ? name.right.text : name.text, args: type.typeArguments ?? [] };
}

/** The string literals a type holds: a selector, or a tuple of names. `never` holds none. */
function strings(type) {
  if (!type) return [];
  if (ts.isLiteralTypeNode(type) && ts.isStringLiteral(type.literal)) return [type.literal.text];
  if (ts.isTupleTypeNode(type)) return type.elements.flatMap(strings);
  return [];
}

/** A type literal's properties, each as its name and its type. */
const properties = (type) =>
  type && ts.isTypeLiteralNode(type)
    ? type.members.filter(ts.isPropertySignature).map((member) => ({ name: member.name.text, type: member.type }))
    : [];
const property = (type, name) => properties(type).find((entry) => entry.name === name)?.type;

/** What Angular's compiler wrote about a class (`ɵcmp` or `ɵdir`), or null for a class that is no part. */
function angularOf(declaration) {
  for (const member of declaration.members) {
    if (!ts.isPropertyDeclaration(member) || !/^ɵ(cmp|dir)$/.test(member.name.getText())) continue;
    const { args } = reference(member.type);
    const directives = args[8] && ts.isTupleTypeNode(args[8]) ? args[8].elements : [];
    return {
      selector: strings(args[1])[0] ?? null,
      exportAs: strings(args[2]),
      inputs: properties(args[3]).map(({ name, type }) => ({
        field: name,
        alias: strings(property(type, 'alias'))[0] ?? name,
        required: property(type, 'required')?.getText() === 'true',
      })),
      outputs: properties(args[4]).map(({ name, type }) => ({ field: name, alias: strings(type)[0] ?? name })),
      slots: strings(args[6]),
      hostDirectives: directives.map((type) => ({
        directive: property(type, 'directive'),
        inputs: properties(property(type, 'inputs')).map((entry) => ({ of: entry.name, alias: strings(entry.type)[0] })),
        outputs: properties(property(type, 'outputs')).map((entry) => ({ of: entry.name, alias: strings(entry.type)[0] })),
      })),
    };
  }
  return null;
}

const named = (alias, field) => (alias === field ? alias : `${alias} (${field})`);

/** What a class's lines open with, in the order they are written; every other member follows. */
const KINDS = ['selector', 'exportAs', 'input', 'output', 'slot'];

/** The lines a class's declaration gives, its base classes' and its host directives' among them. */
function classLines(declaration, checker, isOwn) {
  const lines = [];
  const seen = new Set();
  const angular = angularOf(declaration);
  if (angular?.selector) lines.push(`selector ${angular.selector}`);
  for (const name of angular?.exportAs ?? []) lines.push(`exportAs ${name}`);
  for (const slot of angular?.slots ?? []) lines.push(`slot ${slot}`);

  /** A class symbol's declaration, read through the import that names it, when the package declares it. */
  const classAt = (node) => {
    const symbol = checker.getSymbolAtLocation(node);
    const target = symbol && symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    const found = target?.declarations?.find(ts.isClassDeclaration);
    return found && isOwn(found.getSourceFile()) ? found : null;
  };

  /** Reads one class: `given` holds what the class that extends it passes for its type parameters. */
  const read = (node, given, exposed) => {
    const source = node.getSourceFile();
    const facts = angularOf(node);
    const members = new Map(node.members.filter((m) => m.name).map((m) => [m.name.getText(source), m]));
    const typed = (type) => (type ? print(type, source, given) : 'unknown');
    const twoWay = new Set();
    for (const { field, alias, required } of facts?.inputs ?? []) {
      const shown = exposed ? exposed.inputs.find((entry) => entry.of === alias)?.alias : alias;
      if (!shown || seen.has(field)) continue;
      const type = members.get(field)?.type;
      const holder = reference(type);
      const pair = holder?.name === 'ModelSignal' || facts.outputs.some((output) => output.alias === `${alias}Change`);
      if (pair) twoWay.add(`${alias}Change`);
      const [read, write] = /^(InputSignal|InputSignalWithTransform|ModelSignal)$/.test(holder?.name ?? '') ? holder.args : [type];
      const from = write && typed(write) !== typed(read) ? ` from ${typed(write)}` : '';
      lines.push(`input ${named(shown, field)}: ${typed(read)}${from}${required ? ', required' : ''}${pair ? ', two-way' : ''}`);
    }
    for (const { field, alias } of facts?.outputs ?? []) {
      const shown = exposed ? exposed.outputs.find((entry) => entry.of === alias)?.alias : alias;
      if (!shown || twoWay.has(alias) || seen.has(field)) continue;
      const type = members.get(field)?.type;
      lines.push(`output ${named(shown, field)}: ${typed(reference(type)?.args[0] ?? type)}`);
    }
    if (exposed) return;
    const bound = new Set([...(facts?.inputs ?? []), ...(facts?.outputs ?? [])].map(({ field }) => field));
    for (const member of node.members) {
      const name = member.name?.getText(source) ?? 'constructor';
      const hidden = ts.getCombinedModifierFlags(member) & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected);
      // Angular makes a part, so its constructor is nobody's to call.
      if (hidden || name.startsWith('ɵ') || name.startsWith('#') || (name === 'constructor' && (facts || node !== declaration))) continue;
      if (!seen.has(name) && !bound.has(name)) lines.push(print(member, source, given).replace(/;$/, ''));
    }
    for (const name of members.keys()) seen.add(name);
    for (const { directive, inputs, outputs } of facts?.hostDirectives ?? []) {
      const target = directive && ts.isTypeQueryNode(directive) ? classAt(directive.exprName) : null;
      if (target) read(target, new Map(), { inputs, outputs });
    }
    const base = node.heritageClauses?.find((clause) => clause.token === ts.SyntaxKind.ExtendsKeyword)?.types[0];
    const parent = base && classAt(base.expression);
    if (!parent) return;
    const passed = (parent.typeParameters ?? []).map((parameter, i) => {
      const argument = base.typeArguments?.[i] ?? parameter.default;
      return [parameter.name.text, argument && settled(argument, argument.getSourceFile(), given)];
    });
    read(parent, new Map(passed.filter(([, argument]) => argument)), null);
  };
  read(declaration, new Map(), null);
  const rank = (line) => (KINDS.indexOf(/^\w+/.exec(line)?.[0]) + 1 || KINDS.length + 1) - 1;
  return [...new Set(lines)].sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1));
}

/** One export's lines: its declaration, and for a class each thing a host can name on it, indented. */
function exportLines(declaration, name, checker, isOwn) {
  const source = declaration.getSourceFile();
  if (ts.isClassDeclaration(declaration)) {
    const generics = declaration.typeParameters?.map((parameter) => print(parameter, source)).join(', ');
    const heritage = declaration.heritageClauses?.map((clause) => print(clause, source)).join(' ');
    const abstract = ts.getCombinedModifierFlags(declaration) & ts.ModifierFlags.Abstract ? 'abstract ' : '';
    return [
      `${abstract}class ${name}${generics ? `<${generics}>` : ''}${heritage ? ` ${heritage}` : ''}`,
      ...classLines(declaration, checker, isOwn).map((line) => `  ${line}`),
    ];
  }
  if (ts.isVariableDeclaration(declaration)) {
    // A typing writes a constant as its type, or as its value where the value is a literal (`declare const NAS_FLASH_MS = 1000`).
    if (declaration.type) return [`const ${name}: ${print(declaration.type, source)}`];
    return [`const ${name} = ${declaration.initializer ? print(declaration.initializer, source) : 'unknown'}`];
  }
  return [print(declaration, source).replace(/^(export )?(declare )?/, '')];
}

/**
 * The record of a package's entries: `entries` is a list of `[name, typings file]`. One entry's typings import another's by the
 * package's name, so each name is resolved to its file and a re-export reads through. An entry that names all of another
 * (`export * from '@scope/package/tabs'`) says so in one line, since the other's own section holds what it exports. A name that
 * opens with `ɵ` is the package's own, as in Angular: it is in no record.
 */
export function apiRecord(entries) {
  const program = ts.createProgram(
    entries.map(([, file]) => file),
    {
      noEmit: true,
      strict: true,
      skipLibCheck: true,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      module: ts.ModuleKind.Preserve,
      paths: Object.fromEntries(entries.map(([entry, file]) => [entry, [file]])),
    },
  );
  const checker = program.getTypeChecker();
  const folders = new Set(entries.map(([, file]) => resolve(dirname(file)) + sep));
  const isOwn = (source) => [...folders].some((folder) => resolve(source.fileName).startsWith(folder));
  const out = [];
  for (const [entry, file] of entries) {
    out.push(`# ${entry}`);
    const source = program.getSourceFile(file);
    const names = new Set(entries.map(([name]) => name));
    const whole = source.statements
      .filter((s) => ts.isExportDeclaration(s) && !s.exportClause && s.moduleSpecifier && names.has(s.moduleSpecifier.text))
      .map((s) => s.moduleSpecifier);
    for (const from of whole) out.push(`export * from '${from.text}'`);
    const passed = new Set(whole.flatMap((from) => checker.getExportsOfModule(checker.getSymbolAtLocation(from)).map((s) => s.name)));
    const exports = checker
      .getExportsOfModule(checker.getSymbolAtLocation(source))
      .filter((s) => !passed.has(s.name) && !s.name.startsWith('ɵ'));
    for (const symbol of [...exports].sort((a, b) => a.name.localeCompare(b.name))) {
      const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
      for (const declaration of target.declarations ?? []) out.push(...exportLines(declaration, symbol.name, checker, isOwn));
    }
    out.push('');
  }
  return out.join('\n');
}

/**
 * A record's lines, each led by the headings it stands under, so one line two parts share is two lines, and a part that loses it
 * has changed. An indented line stands under the export above it (by its name alone: a class's generics have a line of their own).
 */
export function recordLines(text) {
  const lines = new Set();
  let section = '';
  let owner = '';
  for (const line of text.split('\n').filter((l) => l.trim())) {
    if (line.startsWith('# ')) {
      section = line.slice(2);
      owner = '';
      lines.add(line);
    } else if (line.startsWith('  ')) lines.add(`${section} ${owner}: ${line.trim()}`);
    else {
      owner = /^(?:abstract )?class ([\w$]+)/.exec(line)?.[1] ?? '';
      lines.add(section ? `${section}: ${line}` : line);
    }
  }
  return lines;
}

/**
 * What separates two records: the lines removed or changed, and the lines added. A required input added to a part that was there
 * breaks every template that uses the part, so it counts as a change too: the part no longer works without it.
 */
export function recordDifference(before, now) {
  const [a, b] = [recordLines(before), recordLines(now)];
  const removed = [...a].filter((line) => !b.has(line));
  const added = [...b].filter((line) => !a.has(line));
  for (const line of added) {
    const [, part, name] = /^(.*?): input ([\w$]+).*, required\b/.exec(line) ?? [];
    const was = [...a].filter((other) => other.startsWith(`${part}: `));
    if (part && was.length && !was.some((other) => other.startsWith(`${part}: input ${name}`)))
      removed.push(`${part}: works without ${name}`);
  }
  return { removed, added };
}
