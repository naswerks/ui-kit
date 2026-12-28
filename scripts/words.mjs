#!/usr/bin/env node
/**
 * The guide's Words page holds every word the parts say, in English, as one object to copy and translate. It is read from the parts,
 * never written by hand: each part gives its own words to `injectWords`.
 *
 *   node scripts/words.mjs --write    write the object on docs/guide/customize/translate.md
 *
 * The docs check compares the page with the parts (`wordsFindings`) and compiles it as a `NasWords`, so a word no part says, a word
 * the type lacks and a page left behind are each red.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import prettier from 'prettier';
import ts from 'typescript';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const library = join(root, 'projects/ui-kit');
const PAGE = join(root, 'docs/guide/customize/translate.md');
const FROM = '<!-- words:start -->';
const TO = '<!-- words:end -->';

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

/** The library's own TypeScript, parsed. */
export function librarySources() {
  return walk(library)
    .filter((p) => p.endsWith('.ts') && !p.endsWith('.spec.ts') && !p.endsWith('.generated.ts'))
    .map((p) => ts.createSourceFile(relative(root, p), readFileSync(p, 'utf8'), ts.ScriptTarget.Latest, true));
}

const constsOf = (source) =>
  new Map(
    source.statements
      .filter(ts.isVariableStatement)
      .flatMap((s) => s.declarationList.declarations.map((d) => [d.name.getText(), { statement: s, value: d.initializer }])),
  );

/**
 * Every group of words the parts give, in the order of the type's groups: each word's text as its part writes it, and the constants
 * those texts read. Two parts that say one word must say it alike.
 */
export function wordsOf(sources) {
  const everywhere = new Map(sources.flatMap((source) => [...constsOf(source)]));
  const groups = new Map();
  const helpers = new Map();
  const findings = [];
  for (const source of sources) {
    const own = constsOf(source);
    const visit = (node) => {
      if (ts.isCallExpression(node) && node.expression.getText() === 'injectWords' && node.arguments.length === 2) {
        const [name, given] = node.arguments;
        const object = ts.isIdentifier(given) ? everywhere.get(given.text)?.value : given;
        if (!ts.isStringLiteral(name) || !object || !ts.isObjectLiteralExpression(object)) {
          findings.push(`${source.fileName}: injectWords takes a group's name and its words, written out or in a constant`);
        } else {
          const group = groups.get(name.text) ?? new Map();
          groups.set(name.text, group);
          for (const property of object.properties) {
            const word = property.name.getText();
            const text = property.initializer.getText();
            const said = group.get(word);
            if (said !== undefined && said !== text)
              findings.push(`${source.fileName}: ${name.text}.${word} is ${text} here and ${said} in another part`);
            group.set(word, text);
            for (const [, id] of text.matchAll(/\b([A-Za-z_]\w*)\b/g))
              if (own.has(id))
                helpers.set(
                  id,
                  own
                    .get(id)
                    .statement.getText()
                    .replace(/^export /, ''),
                );
          }
        }
      }
      node.forEachChild(visit);
    };
    visit(source);
  }
  return { groups, helpers, findings };
}

/** The page's code block: the constants, then every group. */
export async function wordsBlock({ groups, helpers }) {
  const body = [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([group, words]) => `${group}: {\n${[...words].map(([word, text]) => `${word}: ${text},`).join('\n')}\n},`)
    .join('\n');
  const code = `import { provideUiKit, type NasWords } from '@naswerks/ui-kit';\n\n${[...helpers.values()].join('\n\n')}\n\nexport const words: NasWords = {\n${body}\n};\n\nexport const appConfig = { providers: [provideUiKit({ words })] };\n`;
  const config = await prettier.resolveConfig(join(root, 'docs/words.ts'));
  return `\`\`\`ts\n${(await prettier.format(code, { ...config, parser: 'typescript' })).trimEnd()}\n\`\`\``;
}

const between = (page) => page.slice(page.indexOf(FROM) + FROM.length, page.indexOf(TO)).trim();

/** What is wrong with the page: a word two parts say apart, and a block that is not what the parts say. */
export async function wordsFindings() {
  const words = wordsOf(librarySources());
  if (words.findings.length > 0) return words.findings;
  const page = existsSync(PAGE) ? readFileSync(PAGE, 'utf8').replace(/\r\n/g, '\n') : '';
  if (!page.includes(FROM) || !page.includes(TO)) return [`${relative(root, PAGE)}: no ${FROM} and ${TO} to write between`];
  return between(page) === (await wordsBlock(words)) ? [] : [`${relative(root, PAGE)}: not what the parts say; run npm run words`];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] !== '--write') {
    console.error('usage: words.mjs --write');
    process.exit(2);
  }
  const words = wordsOf(librarySources());
  if (words.findings.length > 0) {
    console.error(words.findings.join('\n'));
    process.exit(1);
  }
  const page = readFileSync(PAGE, 'utf8').replace(/\r\n/g, '\n');
  const block = await wordsBlock(words);
  writeFileSync(PAGE, `${page.slice(0, page.indexOf(FROM) + FROM.length)}\n\n${block}\n\n${page.slice(page.indexOf(TO))}`);
  console.log(`words: wrote ${[...words.groups.values()].reduce((n, g) => n + g.size, 0)} words in ${words.groups.size} groups`);
}
