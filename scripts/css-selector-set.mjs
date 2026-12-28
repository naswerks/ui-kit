#!/usr/bin/env node
/**
 * The built stylesheet's selector set: every rule's selector, each prefixed by the at-rules it sits inside (@media, @supports,
 * @layer, @container), sorted and deduplicated, one per line; @keyframes steps are no selectors and are left out. A class a
 * stylesheet gains or loses shows as a line added or removed, which is how a stray class (a word a scan read as one) is caught.
 *
 *   node scripts/css-selector-set.mjs --check <golden> <browser dist folder>   exit 1 and print the difference
 *   node scripts/css-selector-set.mjs --write <golden> <browser dist folder>   write the set: an approval
 *   node scripts/css-selector-set.mjs --print <browser dist folder>            print the set
 *
 * The folder is a production build's browser output, holding exactly one styles-*.css.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import postcss from 'postcss';

/** The selector set of the one built stylesheet in a folder. */
export function selectorSet(folder) {
  const sheets = existsSync(folder) ? readdirSync(folder).filter((f) => /^styles-[A-Z0-9]+\.css$/.test(f)) : [];
  if (sheets.length !== 1) throw new Error(`expected one styles-*.css in ${folder}, found ${sheets.length}: build it first`);
  const sheet = join(folder, sheets[0]);
  const set = new Set();
  postcss.parse(readFileSync(sheet, 'utf8')).walkRules((rule) => {
    const chain = [];
    for (let parent = rule.parent; parent && parent.type !== 'root'; parent = parent.parent) {
      if (parent.type === 'atrule') {
        if (/keyframes$/i.test(parent.name)) return;
        chain.unshift(`@${parent.name} ${parent.params}`.trim());
      }
    }
    for (const selector of rule.selectors) set.add([...chain, selector.replace(/\s+/g, ' ').trim()].join(' | '));
  });
  return { sheet, lines: [...set].sort() };
}

/** Compares a folder's set with its golden; answers the lines added and removed. */
export function compareSelectorSet(golden, folder) {
  const { lines } = selectorSet(folder);
  const before = new Set((existsSync(golden) ? readFileSync(golden, 'utf8').replace(/\r\n/g, '\n') : '').split('\n').filter(Boolean));
  const now = new Set(lines);
  return { lines, added: lines.filter((l) => !before.has(l)), removed: [...before].filter((l) => !now.has(l)) };
}

export function writeSelectorSet(golden, folder) {
  const { lines } = selectorSet(folder);
  mkdirSync(dirname(golden), { recursive: true });
  writeFileSync(golden, lines.join('\n') + '\n');
  return lines.length;
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop());
if (isMain) {
  const [mode, a, b] = process.argv.slice(2);
  if (mode === '--print' && a) {
    process.stdout.write(selectorSet(a).lines.join('\n') + '\n');
  } else if (mode === '--write' && a && b) {
    console.log(`selectors: wrote ${writeSelectorSet(a, b)} selectors to ${a}`);
  } else if (mode === '--check' && a && b) {
    const { lines, added, removed } = compareSelectorSet(a, b);
    if (added.length === 0 && removed.length === 0) {
      console.log(`selectors: ${lines.length} selectors, unchanged against ${a}`);
    } else {
      console.log(`selectors: DIFFERS from ${a}: ${added.length} added, ${removed.length} removed`);
      for (const line of added) console.log(`+ ${line}`);
      for (const line of removed) console.log(`- ${line}`);
      process.exit(1);
    }
  } else {
    console.error('usage: css-selector-set.mjs --check <golden> <folder> | --write <golden> <folder> | --print <folder>');
    process.exit(2);
  }
}
