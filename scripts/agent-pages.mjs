#!/usr/bin/env node
/**
 * The pages a coding agent reads from the installed package: one finished page for each page of docs/, an index of them, and the
 * skill.
 *
 *   node scripts/agent-pages.mjs [--package <folder>] [--pages <folder>]
 *
 * Run the build first; scripts/build.mjs runs this last. `--package` is the built package (dist/ui-kit) and `--pages` the folder
 * of pages (docs/).
 *
 * A page of docs/ is written for the documentation website: it names each example by its id and holds no API, since the website
 * draws both. A finished page reads whole by itself:
 *
 * - a frontmatter of the title and the description alone, then `# title` and the description;
 * - the import line of each entry that exports a name of the page's `api`;
 * - the body, each `example` fence replaced by the example's caption, its template and its whole source (the examples' manifest);
 * - `## API`: each name of `api` as the built package declares it (scripts/api-record.mjs), with the doc comment and the `@default`
 *   its typings keep; then the page's classes, slots, `data-part` values, CSS variables and test ids, from its frontmatter.
 *
 * It writes into the package folder (dist/ui-kit): `docs/` with a finished page at each page's own path, `docs/llms.txt` with a
 * line for each page under its menu group, and `skills/` as the repository holds it. It reads the package's manifest, its typings
 * and its examples' manifest, so the build comes first.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { parse } from 'yaml';
import { apiRecord } from './api-record.mjs';
import { withoutContexts } from './docs-code.mjs';
import { ROWS } from './page-slots.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const oneLine = (text) => text.replace(/\s+/g, ' ').trim();

// ── Markdown ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** A fence around code, longer than any run of backticks the code holds. */
const fenced = (language, code) => {
  const fence = '`'.repeat(Math.max(2, ...[...code.matchAll(/`+/g)].map((m) => m[0].length)) + 1);
  return `${fence}${language}\n${code.replace(/\s+$/, '')}\n${fence}`;
};

/** Text as a table's cell: on one line, its bars escaped. */
const cell = (text) => oneLine(text ?? '').replace(/\|/g, '\\|');

/** Code as a table's cell. */
const code = (text) => {
  const shown = cell(text);
  if (!shown) return '';
  return shown.includes('`') ? `\`\` ${shown} \`\`` : `\`${shown}\``;
};

const table = (head, rows) =>
  [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((row) => `| ${row.join(' | ')} |`)].join('\n');

/** A page's frontmatter and the body under it. */
export function pageOf(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
  if (!match) throw new Error('no frontmatter');
  return { data: parse(match[1]) ?? {}, body: text.slice(match[0].length) };
}

// ── Examples ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
const EXAMPLE = /^```example[^\n]*\n([\s\S]*?)^```[ \t]*$/gm;

/** A template's lines moved left together, with no empty line around them. */
function dedent(text) {
  const lines = text
    .replace(/^\s*\n/, '')
    .replace(/\s+$/, '')
    .split('\n');
  const least = Math.min(...lines.filter((line) => line.trim()).map((line) => line.length - line.trimStart().length));
  return lines.map((line) => line.slice(Number.isFinite(least) ? least : 0)).join('\n');
}

/**
 * The template of an example's own component. The manifest's source holds every template inline, a `templateUrl` file folded in,
 * and writes the files an example imports before it, so its own component is the last one. Null when the source holds none.
 */
export function templateOf(source) {
  const file = ts.createSourceFile('example.ts', source, ts.ScriptTarget.Latest, true);
  let found = null;
  const visit = (node) => {
    if (ts.isDecorator(node) && ts.isCallExpression(node.expression) && node.expression.expression.getText(file) === 'Component') {
      const [settings] = node.expression.arguments;
      const template =
        settings && ts.isObjectLiteralExpression(settings)
          ? settings.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(file) === 'template')
          : null;
      if (template && ts.isStringLiteralLike(template.initializer)) found = template.initializer.text;
    }
    node.forEachChild(visit);
  };
  visit(file);
  return found === null ? null : dedent(found);
}

/** What a finished page holds in place of an example's fence: its caption as a sentence, its template, then its whole source. */
export function exampleText(example) {
  const caption = (example.caption ?? '').trim();
  const template = templateOf(example.source);
  return [
    ...(caption ? [/[.!?:]$/.test(caption) ? caption : `${caption}.`] : []),
    ...(template ? [fenced('html', template)] : []),
    fenced('ts', example.source),
  ].join('\n\n');
}

/** Each example a page names that the manifest lacks, as `path:line: message`. `examples` maps an id to its example. */
export function unknownExamples({ path, text }, examples) {
  return [...text.matchAll(EXAMPLE)]
    .filter((m) => !examples.has(m[1].trim()))
    .map((m) => `${path}:${lineOf(text, m.index)}: the example ${m[1].trim()} is not in the examples' manifest`);
}

/** A page's text with each `example` fence replaced by what `exampleText` gives. An id the manifest lacks keeps its fence. */
export const withExamples = (text, examples) =>
  text.replace(EXAMPLE, (fence, id) => (examples.has(id.trim()) ? exampleText(examples.get(id.trim())) : fence));

// ── Imports ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Where a host imports each export from: the package's own name when the root entry names it, else the entry that exports it.
 * `entries` is a list of `{ entry, text }`, each entry's specifier (`@scope/kit/forms/select`) and its public API's text, in the
 * order of the package's `exports`. Answers a map from a name to `{ from, type }`, `type` true for a type alone.
 */
export function exportIndex(name, entries) {
  const own = new Map();
  const whole = new Map();
  for (const { entry, text } of entries) {
    const names = new Map();
    const stars = [];
    const source = ts.createSourceFile(`${entry}.ts`, text, ts.ScriptTarget.Latest, true);
    for (const statement of source.statements) {
      if (ts.isExportDeclaration(statement)) {
        if (!statement.exportClause) stars.push(statement.moduleSpecifier?.text);
        else if (ts.isNamedExports(statement.exportClause))
          for (const element of statement.exportClause.elements) names.set(element.name.text, statement.isTypeOnly || element.isTypeOnly);
      } else if (ts.getCombinedModifierFlags(statement) & ts.ModifierFlags.Export) {
        const type = ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement);
        const declared = ts.isVariableStatement(statement) ? statement.declarationList.declarations : [statement];
        for (const declaration of declared)
          if (declaration.name && ts.isIdentifier(declaration.name)) names.set(declaration.name.text, type);
      }
    }
    own.set(entry, names);
    whole.set(entry, stars);
  }
  /** An entry's exports, those of each entry it names whole among them. */
  const all = (entry, seen = new Set()) => {
    if (seen.has(entry) || !own.has(entry)) return new Map();
    seen.add(entry);
    return new Map([...whole.get(entry).flatMap((other) => [...all(other, seen)]), ...own.get(entry)]);
  };
  const index = new Map();
  for (const { entry } of entries)
    for (const [exported, type] of own.get(entry)) if (!index.has(exported)) index.set(exported, { from: entry, type });
  for (const [exported, type] of all(name)) index.set(exported, { from: name, type });
  // A name that opens with ɵ is one entry's for another's use, and no host's.
  for (const exported of [...index.keys()]) if (exported.startsWith('ɵ')) index.delete(exported);
  return index;
}

/** The import statements for a page's names, one for each entry, in the order the page names them. */
export function importLines(names, index) {
  const unknown = names.filter((name) => !index.has(name));
  if (unknown.length) throw new Error(`api names ${unknown.join(', ')}, which no entry exports`);
  const groups = new Map();
  for (const name of names) {
    const { from, type } = index.get(name);
    groups.set(from, [...(groups.get(from) ?? []), type ? `type ${name}` : name]);
  }
  return [...groups].map(([from, list]) => {
    const line = `import { ${list.join(', ')} } from '${from}';`;
    return line.length <= 140 ? line : `import {\n${list.map((item) => `  ${item},`).join('\n')}\n} from '${from}';`;
  });
}

// ── The API ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * The API record's exports by name (scripts/api-record.mjs writes the record): each with its entry, its declarations (a function
 * has one for each overload) and, for a class, the indented lines under it.
 */
export function recordExports(record) {
  const found = new Map();
  let entry = '';
  let current = null;
  for (const line of record.split('\n').filter((l) => l.trim())) {
    if (line.startsWith('# ')) {
      entry = line.slice(2).trim();
      current = null;
    } else if (line.startsWith('  ')) current?.members.push(line.trim());
    else {
      const name = /^(?:abstract )?(?:class|interface|type|function|const|enum) ([\w$]+)/.exec(line)?.[1];
      const held = name ? found.get(name) : null;
      if (!name) current = null;
      else if (held && held.entry === entry && held.members.length === 0) {
        held.declarations.push(line);
        current = held;
      } else if (held) current = { members: [] };
      else {
        current = { entry, declarations: [line], members: [] };
        found.set(name, current);
      }
    }
  }
  return found;
}

const TAG = /(?:^|\n)[ \t]*@(?:default|param|returns?|deprecated|example|see|throws|template|internal|since)\b|[ \t]@default\b/;

/** A declaration's doc comment as its typings write it: its text, and its `@default` (null when it states none). */
function commentOf(node, source) {
  const block = ts
    .getJSDocCommentsAndTags(node)
    .filter((found) => ts.isJSDoc(found))
    .at(-1);
  if (!block) return { doc: '', default: null };
  const text = block
    .getText(source)
    .replace(/\r/g, '')
    .replace(/^\/\*\*/, '')
    .replace(/\*\/$/, '')
    .split('\n')
    .map((line) => line.replace(/^\s*\* ?/, ''))
    .join('\n')
    .trim();
  const cut = text.search(TAG);
  const stated = /@default[ \t]+([^\n]*(?:\n(?![ \t]*@)[^\n]*)*)/.exec(text)?.[1];
  return {
    doc: (cut < 0 ? text : text.slice(0, cut)).replace(/\{@link(?:code|plain)?\s+([^}\s]+)[^}]*\}/g, '`$1`').trim(),
    default: stated === undefined ? null : oneLine(stated),
  };
}

const lastName = (node, source) => node.getText(source).split('.').pop();

/** What Angular's compiler wrote on a class, by the static member that holds it. */
const ANGULAR = { ɵcmp: 'component', ɵdir: 'directive', ɵpipe: 'pipe', ɵprov: 'service' };

/**
 * What the typings say of each declaration beyond its type: its doc comment, each member's doc comment and `@default`, what a
 * class is (a component, a directive, a pipe, a service), whether Angular makes it, and where an inherited member is declared:
 * its host directives, the class it extends, the interfaces it implements. `files` is a list of `{ path, text }`.
 */
export function typingDocs(files) {
  const index = new Map();
  const add = (name, facts) => {
    const held = index.get(name);
    if (!held) index.set(name, facts);
    else if (!held.doc && facts.doc) held.doc = facts.doc;
  };
  for (const { path, text } of files) {
    const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
    const membersOf = (members) => {
      const found = new Map();
      for (const member of members) {
        const name = member.name?.getText(source);
        if (!name || name.startsWith('ɵ')) continue;
        const comment = commentOf(member, source);
        if (!found.has(name) || (!found.get(name).doc && comment.doc)) found.set(name, comment);
      }
      return found;
    };
    const heritage = (node) =>
      (node.heritageClauses ?? []).flatMap((clause) => clause.types.map((type) => lastName(type.expression, source)));
    for (const statement of source.statements) {
      const { doc } = commentOf(statement, source);
      if (ts.isClassDeclaration(statement) && statement.name) {
        const facts = { kind: 'class', made: false, doc, members: membersOf(statement.members), parents: [] };
        for (const member of statement.members) {
          const name = member.name?.getText(source);
          if (name === 'ɵfac') facts.made = true;
          if (!ANGULAR[name]) continue;
          facts.made = true;
          if (facts.kind === 'class' || ANGULAR[name] !== 'service') facts.kind = ANGULAR[name];
          const hosts = member.type?.typeArguments?.[8];
          for (const host of hosts && ts.isTupleTypeNode(hosts) ? hosts.elements : []) {
            const directive = ts.isTypeLiteralNode(host)
              ? host.members.find((m) => ts.isPropertySignature(m) && m.name.getText(source) === 'directive')?.type
              : null;
            if (directive && ts.isTypeQueryNode(directive)) facts.parents.push(lastName(directive.exprName, source));
          }
        }
        facts.parents.push(...heritage(statement));
        add(statement.name.text, facts);
      } else if (ts.isInterfaceDeclaration(statement)) {
        add(statement.name.text, {
          kind: 'interface',
          made: false,
          doc,
          members: membersOf(statement.members),
          parents: heritage(statement),
        });
      } else if (ts.isTypeAliasDeclaration(statement)) {
        const members = ts.isTypeLiteralNode(statement.type) ? membersOf(statement.type.members) : new Map();
        add(statement.name.text, { kind: 'type', made: false, doc, members, parents: [] });
      } else if ((ts.isFunctionDeclaration(statement) || ts.isEnumDeclaration(statement)) && statement.name) {
        add(statement.name.text, {
          kind: ts.isEnumDeclaration(statement) ? 'enum' : 'function',
          made: false,
          doc,
          members: new Map(),
          parents: [],
        });
      } else if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations)
          if (ts.isIdentifier(declaration.name))
            add(declaration.name.text, { kind: 'const', made: false, doc, members: new Map(), parents: [] });
      }
    }
    // A declaration exported under another name is found under both.
    for (const statement of source.statements) {
      if (!ts.isExportDeclaration(statement) || !statement.exportClause || !ts.isNamedExports(statement.exportClause)) continue;
      for (const element of statement.exportClause.elements) {
        const declared = element.propertyName?.text;
        if (declared && index.has(declared) && !index.has(element.name.text)) index.set(element.name.text, index.get(declared));
      }
    }
  }
  return index;
}

/** A member's doc comment, looked for on its class, then on each place the class takes members from. */
function memberDoc(docs, owner, member, seen = new Set()) {
  const facts = docs.get(owner);
  if (!facts || seen.has(owner)) return null;
  seen.add(owner);
  const own = facts.members.get(member);
  if (own && (own.doc || own.default !== null)) return own;
  for (const parent of facts.parents) {
    const found = memberDoc(docs, parent, member, seen);
    if (found) return found;
  }
  return own ?? null;
}

/** A doc comment's first sentence, on one line. */
export function firstSentence(doc) {
  const paragraph = oneLine(doc.split(/\n\s*\n/)[0] ?? '');
  return /^.*?[.!?](?=\s+[A-Z`"'(*[]|$)/.exec(paragraph)?.[0] ?? paragraph;
}

/** An input's type as the record writes it, apart from what a binding may write when a transform takes more. */
function splitFrom(text) {
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    if (quote) {
      if (text[i] === quote && text[i - 1] !== '\\') quote = null;
    } else if (text[i] === "'" || text[i] === '"' || text[i] === '`') quote = text[i];
    else if (text.startsWith(' from ', i)) return [text.slice(0, i), text.slice(i + 6)];
  }
  return [text, null];
}

/** A class's or an interface's member as a row's first two cells: its name as code writes it, and its type. */
function memberCells(member, source) {
  const text = (node) => oneLine(node.getText(source));
  const lead = ts.getCombinedModifierFlags(member) & ts.ModifierFlags.Static ? 'static ' : '';
  const optional = member.questionToken ? '?' : '';
  const parameters = () => `(${member.parameters.map(text).join(', ')})`;
  const generics = () => (member.typeParameters ? `<${member.typeParameters.map(text).join(', ')}>` : '');
  if (ts.isConstructorDeclaration(member)) return { name: 'constructor', shown: 'constructor()', type: parameters() };
  const name = member.name ? member.name.getText(source) : '';
  if (ts.isMethodDeclaration(member) || ts.isMethodSignature(member))
    return {
      name,
      shown: `${lead}${name}${optional}()`,
      type: `${generics()}${parameters()} => ${member.type ? text(member.type) : 'void'}`,
    };
  if (ts.isGetAccessorDeclaration(member)) return { name, shown: `${lead}${name}`, type: member.type ? text(member.type) : 'unknown' };
  if (ts.isSetAccessorDeclaration(member))
    return { name, shown: `${lead}${name}`, type: member.parameters[0]?.type ? text(member.parameters[0].type) : 'unknown' };
  if (ts.isPropertyDeclaration(member) || ts.isPropertySignature(member)) {
    const type = member.type ? text(member.type) : member.initializer ? text(member.initializer) : 'unknown';
    return { name, shown: `${lead}${name}${optional}`, type };
  }
  return { name, shown: text(member).replace(/;$/, ''), type: '' };
}

const HEAD = ['Name', 'Type', 'Default', 'Description'];

/** How the tables write what a template binds. */
export const LEGEND =
  'In the tables, `[name]` is an input, `[(name)]` is a two-way input and `(name)` is an output. A `slot` row is content you project, by its selector (`*` is the content no other slot takes). Any other row is a public property or method.';

/** The rows of a class: its selector, its inputs, its outputs, its slots, then each other public member. */
function classRows(name, members, docs, slots) {
  const facts = docs.get(name);
  const said = (field) => memberDoc(docs, name, field) ?? { doc: '', default: null };
  return members.flatMap((line) => {
    const [, word, rest = ''] = /^(\S+)(?: (.*))?$/.exec(line);
    if (word === 'selector' || word === 'exportAs') return [[code(word), '', '', code(rest)]];
    if (word === 'slot') return [[`slot ${code(rest)}`, '', '', cell(slots.get(rest))]];
    const bound = /^(input|output) (\S+?)(?: \(([\w$]+)\))?: (.*)$/.exec(line);
    if (bound) {
      const [, kind, alias, field = alias] = bound;
      let type = bound[4];
      const twoWay = type.endsWith(', two-way');
      if (twoWay) type = type.slice(0, -', two-way'.length);
      const required = type.endsWith(', required');
      if (required) type = type.slice(0, -', required'.length);
      const [read, write] = splitFrom(type);
      const comment = said(field);
      const shown = kind === 'output' ? `(${alias})` : twoWay ? `[(${alias})]` : `[${alias}]`;
      const takes = write && write !== 'unknown' ? `${code(read)}, set from ${code(write)}` : code(read);
      return [[code(shown), takes, required ? 'Required' : code(comment.default ?? ''), cell(comment.doc)]];
    }
    const source = ts.createSourceFile('member.ts', `declare class Owner {\n${line}\n}`, ts.ScriptTarget.Latest, true);
    const member = source.statements[0]?.members?.[0];
    if (!member) return [];
    const cells = memberCells(member, source);
    // Angular calls a class's hooks and makes a part, so neither is a host's to call.
    if (/^ng[A-Z]/.test(cells.name) || (cells.name === 'constructor' && (facts?.made || member.parameters.length === 0))) return [];
    const comment = said(cells.name);
    return [[code(cells.shown), code(cells.type), code(comment.default ?? ''), cell(comment.doc)]];
  });
}

const KINDS = {
  component: 'Component',
  directive: 'Directive',
  pipe: 'Pipe',
  service: 'Service',
  class: 'Class',
  'abstract class': 'Abstract class',
  interface: 'Interface',
  type: 'Type',
  function: 'Function',
  const: 'Constant',
  enum: 'Enum',
};

/**
 * The API of a page's names, a block for each: a `###` heading, one line that says what it is, its declaration where that says
 * more than its name, and a table of what a host can name on it. `api` is `{ record, docs }` (`recordExports` and `typingDocs`),
 * `slots` what the page says of each slot, by its selector.
 */
export function apiBlocks(names, { record, docs }, slots = new Map()) {
  const unknown = names.filter((name) => !record.has(name));
  if (unknown.length) throw new Error(`api names ${unknown.join(', ')}, which the built package does not declare`);
  return names.map((name) => {
    const { declarations, members } = record.get(name);
    const facts = docs.get(name);
    const declared = /^(abstract class|class|interface|type|function|const|enum)\b/.exec(declarations[0])[1];
    const kind = declared === 'class' && facts && facts.kind !== 'class' ? facts.kind : declared;
    const sentence = firstSentence(facts?.doc ?? '');
    const block = [`### ${name}`, sentence ? `${KINDS[kind]}. ${sentence}` : `${KINDS[kind]}.`];
    let rows = [];
    if (declared.endsWith('class')) {
      if (declarations[0] !== `class ${name}`) block.push(fenced('ts', declarations[0]));
      rows = classRows(name, members, docs, slots);
    } else if (declared === 'interface') {
      const source = ts.createSourceFile('declared.ts', declarations[0], ts.ScriptTarget.Latest, true);
      const node = source.statements.find(ts.isInterfaceDeclaration);
      const head = oneLine(declarations[0].slice(node.getStart(source), node.members.pos - 1));
      if (head !== `interface ${name}`) block.push(fenced('ts', head));
      rows = node.members.map((member) => {
        const cells = memberCells(member, source);
        const comment = memberDoc(docs, name, cells.name) ?? { doc: '', default: null };
        return [code(cells.shown), code(cells.type), code(comment.default ?? ''), cell(comment.doc)];
      });
    } else block.push(fenced('ts', declarations.join('\n')));
    if (rows.length) block.push(table(HEAD, rows));
    return block.join('\n\n');
  });
}

// ── The frontmatter's rows ─────────────────────────────────────────────────────────────────────────────────────────────────
/** A page's classes as a table, from its `classnames`: each class, its kind and what it is. Empty when the page lists none. */
export function classTable(classnames) {
  const rows = Object.entries(classnames ?? {}).flatMap(([kind, list]) =>
    (list ?? []).map((row) => [code(String(row.class)), kind, cell(row.desc)]),
  );
  return rows.length ? table(['Class', 'Kind', 'Description'], rows) : '';
}

/** What each kind of row is, and its table's first heading. */
const HOOKS = {
  slots: ['Slot', 'Slots take your content where its selector matches. `*` takes the content no other slot matches.'],
  parts: ['Part', 'Each piece of a component has a `data-part` attribute with one of these values.'],
  tokens: ['Variable', 'CSS variables you can set.'],
  testIds: ['Test ID', '`{id}` is the test ID you give the component.'],
};

/** A page's slots, `data-part` values, CSS variables and test ids, a table for each kind it lists. Empty when it lists none. */
export function hooksText(data) {
  return ROWS.filter((key) => (data[key] ?? []).length > 0)
    .map((key) => {
      const [head, lead] = HOOKS[key];
      return `${lead}\n\n${table(
        [head, 'Description'],
        data[key].map((row) => [code(String(row.name)), cell(row.desc)]),
      )}`;
    })
    .join('\n\n');
}

// ── A finished page ────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * A page as a coding agent reads it. `page` is `{ path, text }`, the page as docs/ holds it; `examples` maps each example's id to
 * its manifest entry; `exports` is `exportIndex`'s answer; `api` is `{ record, docs }`. Whatever stands in the way (an example
 * the manifest lacks, a name no entry exports) is one error that names the file and the line of each.
 */
export function finishedPage(page, { examples, exports, api }) {
  const text = page.text.replace(/\r\n/g, '\n');
  const problems = unknownExamples({ path: page.path, text }, examples);
  const attempt = (work) => {
    try {
      return work();
    } catch (error) {
      problems.push(`${page.path}:1: ${error.message}`);
      return null;
    }
  };
  const read = attempt(() => pageOf(withoutContexts(text)));
  if (!read) throw new Error(problems.join('\n'));
  const { data, body } = read;
  for (const key of ['title', 'description']) if (typeof data[key] !== 'string') problems.push(`${page.path}:1: frontmatter needs ${key}`);
  const names = data.api ?? [];
  const imports = attempt(() => importLines(names, exports)) ?? [];
  const blocks = attempt(() => apiBlocks(names, api, new Map((data.slots ?? []).map((row) => [row.name, row.desc])))) ?? [];
  if (problems.length) throw new Error(problems.join('\n'));
  const classes = classTable(data.classnames);
  const hooks = hooksText(data);
  return (
    [
      // The title and the description again as frontmatter, for a reader that takes a page's name from it.
      `---\ntitle: ${JSON.stringify(data.title)}\ndescription: ${JSON.stringify(data.description)}\n---`,
      `# ${data.title}`,
      data.description,
      ...(data.status === 'experimental' ? ['Status: experimental. Its names are more likely to change than the others.'] : []),
      ...(imports.length ? [fenced('ts', imports.join('\n'))] : []),
      withExamples(body, examples).trim(),
      ...(blocks.length || classes || hooks ? ['## API'] : []),
      ...(blocks.some((block) => /^\| (?:`[[(]|slot )/m.test(block)) ? [LEGEND] : []),
      ...blocks,
      ...(classes ? ['### Classes', classes] : []),
      ...(hooks ? ['### Hooks for styles and tests', hooks] : []),
    ]
      .filter(Boolean)
      .join('\n\n') + '\n'
  );
}

// ── The index ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * The index's sections: one for each menu group that has a page, the groups of each top folder in their `order`, the pages of a
 * group in theirs. `pages` is a list of `{ path, data }`, the path from docs/ with forward slashes; `tops` is a list of
 * `{ folder, groups }`, a top folder and the groups of its `groups.yaml`, in the order the sections are written.
 */
export function indexSections(pages, tops) {
  const sections = [];
  const placed = new Set();
  for (const { folder, groups } of tops) {
    for (const group of [...groups].sort((a, b) => a.order - b.order)) {
      const inside = pages
        .filter(({ path }) => path.startsWith(`${folder}/${group.folder}/`))
        .sort((a, b) => (a.data.order ?? 0) - (b.data.order ?? 0) || String(a.data.title).localeCompare(String(b.data.title)));
      for (const { path } of inside) placed.add(path);
      if (inside.length) sections.push({ label: group.label, pages: inside });
    }
  }
  const left = pages.filter(({ path }) => !placed.has(path)).map(({ path }) => `${path}: its folder is in no group of a groups.yaml`);
  if (left.length) throw new Error(left.join('\n'));
  return sections;
}

/** The rules that hold on every page, as the index says them. `name` is the package's name. */
export const indexNotes = (name) =>
  [
    'Each line below is one page of the documentation of the installed version. Read the page you need before you write code with it.',
    "A component's page has its import, its examples with their code, and its API.",
    '',
    '- Use the HTML element first, then a Tailwind CSS class, then a daisyUI class. Use a component of the kit when those run out.',
    `- Import general components from \`${name}\`. Form controls, tables, layouts and themes have their own import paths, such as`,
    `  \`${name}/forms/select\`. Each page states its import.`,
    '- A daisyUI class is documented by daisyUI itself, at https://daisyui.com/components/.',
    '- [What to use for each common need](../skills/ui-kit/SKILL.md) is a table: a button, a select, a table, a dialog and the rest.',
    '- The main stylesheet needs these three lines, in this order:',
    '',
    '```css',
    "@import 'tailwindcss';",
    '@plugin "daisyui";',
    `@import '${name}/styles/ui-kit.css';`,
    '```',
  ].join('\n');

/** The index as the llms.txt convention writes one: a title, a summary, notes, then a section of links for each group. */
export function indexText({ title, summary, notes, sections }) {
  const lines = ({ label, pages }) =>
    [`## ${label}`, '', ...pages.map(({ path, data }) => `- [${data.title}](${path}): ${oneLine(String(data.description ?? ''))}`)].join(
      '\n',
    );
  return [`# ${title}`, `> ${oneLine(summary)}`, notes, ...sections.map(lines)].join('\n\n') + '\n';
}

// ── The command line ───────────────────────────────────────────────────────────────────────────────────────────────────────
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const option = (name, otherwise) => {
    const at = process.argv.indexOf(name);
    return at > 0 && process.argv[at + 1] ? resolve(process.argv[at + 1]) : join(root, otherwise);
  };
  const dist = option('--package', 'dist/ui-kit');
  const docs = option('--pages', 'docs');
  const library = join(root, 'projects/ui-kit');
  const skill = join(root, 'skills/ui-kit/SKILL.md');
  for (const needed of ['package.json', 'examples-manifest.json']) {
    if (!existsSync(join(dist, needed))) {
      console.error(`agent-pages: no ${needed} in ${dist}; run npm run build first`);
      process.exit(2);
    }
  }
  if (!existsSync(skill)) {
    console.error('agent-pages: no skills/ui-kit/SKILL.md to ship');
    process.exit(1);
  }
  const manifest = JSON.parse(readFileSync(join(dist, 'package.json'), 'utf8'));
  const examples = new Map(
    JSON.parse(readFileSync(join(dist, 'examples-manifest.json'), 'utf8')).examples.map((example) => [example.id, example]),
  );
  const specifier = (key) => (key === '.' ? manifest.name : `${manifest.name}/${key.slice(2)}`);

  // Where each name is imported from: the source's public APIs, by the library's `exports`.
  const sources = Object.entries(JSON.parse(readFileSync(join(library, 'package.json'), 'utf8')).exports)
    .filter(([, target]) => typeof target === 'string' && target.endsWith('.ts'))
    .map(([key, target]) => ({ entry: specifier(key), text: readFileSync(join(library, target), 'utf8') }));
  // What each name is: the built typings, by the built package's `exports`, as scripts/api-golden.mjs reads them.
  const typings = Object.entries(manifest.exports)
    .filter(([, target]) => typeof target === 'object' && target.types)
    .map(([key, target]) => [specifier(key), join(dist, target.types)])
    .sort(([a], [b]) => a.localeCompare(b));
  const api = {
    record: recordExports(apiRecord(typings)),
    docs: typingDocs(typings.map(([, path]) => ({ path, text: readFileSync(path, 'utf8') }))),
  };
  const given = { examples, exports: exportIndex(manifest.name, sources), api };

  const slashed = (name) => name.split('\\').join('/');
  const pages = readdirSync(docs, { recursive: true })
    .map(slashed)
    .filter((name) => name.endsWith('.md'))
    .sort()
    .map((name) => ({ name, text: readFileSync(join(docs, name), 'utf8') }));
  const failures = [];
  const written = [];
  for (const { name, text } of pages) {
    try {
      written.push({ name, text: finishedPage({ path: `docs/${name}`, text }, given), data: pageOf(text).data });
    } catch (error) {
      failures.push(error.message);
    }
  }
  // The guide's groups come first, then the components', then any other folder's by its name.
  const place = (folder) => (['guide', 'components'].indexOf(folder) + 1 || 3) - 1;
  const tops = readdirSync(docs, { withFileTypes: true })
    .filter((found) => found.isDirectory() && existsSync(join(docs, found.name, 'groups.yaml')))
    .map((found) => found.name)
    .sort((a, b) => place(a) - place(b) || a.localeCompare(b))
    .map((folder) => ({ folder, groups: parse(readFileSync(join(docs, folder, 'groups.yaml'), 'utf8'))?.groups ?? [] }));
  let sections = [];
  try {
    sections = indexSections(
      written.map(({ name, data }) => ({ path: name, data })),
      tops,
    );
  } catch (error) {
    failures.push(...error.message.split('\n').map((line) => `docs/${line}`));
  }
  const index = indexText({ title: 'UI kit', summary: manifest.description, notes: indexNotes(manifest.name), sections });
  if (failures.length > 0) {
    console.error(`agent-pages: ${failures.join('\n').split('\n').length} failure(s):\n${failures.join('\n')}`);
    process.exit(1);
  }

  for (const folder of ['docs', 'skills']) rmSync(join(dist, folder), { recursive: true, force: true });
  for (const { name, text } of written) {
    mkdirSync(dirname(join(dist, 'docs', name)), { recursive: true });
    writeFileSync(join(dist, 'docs', name), text);
  }
  writeFileSync(join(dist, 'docs/llms.txt'), index);
  cpSync(join(root, 'skills'), join(dist, 'skills'), { recursive: true });
  console.log(`agent-pages: wrote ${written.length} finished pages, docs/llms.txt and skills/ui-kit/SKILL.md into ${slashed(dist)}`);
}
