/**
 * The Words page's reader, on planted parts: a word is read from a call and from a constant, with the constant it reads; two parts
 * that say one word apart are a finding; the tree's own page is what the parts say.
 *
 *   node --test scripts/words.test.mjs
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import ts from 'typescript';
import { wordsBlock, wordsFindings, wordsOf } from './words.mjs';

const part = (name, text) => ts.createSourceFile(`${name}.ts`, text, ts.ScriptTarget.Latest, true);

test('a word is read where a part gives it: in the call, in a constant, and with the constant its text reads', async () => {
  const read = wordsOf([
    part(
      'pager',
      "class A { words = injectWords('pager', { next: 'Next page', of: (n) => plural(n, 'page') }); }\nconst plural = (n, one) => one;",
    ),
    part('shell', "export const SHELL = { skip: 'Skip' };"),
    part('bar', "class B { words = injectWords('shell', SHELL); }"),
  ]);
  assert.deepEqual(read.findings, []);
  assert.deepEqual(
    [...read.groups].map(([group, words]) => [group, ...words.keys()]),
    [
      ['pager', 'next', 'of'],
      ['shell', 'skip'],
    ],
  );
  assert.match(await wordsBlock(read), /const plural = [\s\S]*pager: \{[\s\S]*shell: \{ skip: 'Skip' \}|const plural = [\s\S]*shell: \{/);
});

test('two parts that say one word apart are a finding', () => {
  const { findings } = wordsOf([
    part('dialog', "class A { words = injectWords('dialog', { close: 'Close' }); }"),
    part('panel', "class B { words = injectWords('dialog', { close: 'Shut' }); }"),
  ]);
  assert.equal(findings.length, 1);
  assert.match(findings[0], /dialog\.close is 'Shut' here and 'Close'/);
});

test('words given some other way are a finding', () => {
  assert.equal(wordsOf([part('a', "class A { words = injectWords('dialog', wordsFrom()); }")]).findings.length, 1);
});

test('the page is what the parts say', async () => assert.deepEqual(await wordsFindings(), []));
