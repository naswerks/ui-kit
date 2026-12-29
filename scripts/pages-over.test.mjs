/**
 * The pages laid over a package, on planted folders: what a package's pages/ holds afterwards, and which packages a checkout's
 * pages describe.
 *
 *   node --test scripts/pages-over.test.mjs
 */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { describes, pagesInto } from './pages-over.mjs';

const folder = mkdtempSync(join(tmpdir(), 'pages-over-'));
after(() => rmSync(folder, { recursive: true, force: true }));

const write = (file, text) => {
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, text);
};

describe('the pages of a package', () => {
  it('are the folder of pages as it stands: a page written without its contexts, any other file as it is, and no page the folder lost', () => {
    const docs = join(folder, 'docs');
    const dist = join(folder, 'dist');
    write(join(docs, 'guide/groups.yaml'), 'groups:\n  - folder: usage\n');
    write(
      join(docs, 'guide/usage/tables.md'),
      '---\ntitle: Tables\n---\n\nText.\n\n<!-- code\nconst rows = [];\n-->\n\n```ts\nrows.length;\n```\n',
    );
    write(join(dist, 'pages/guide/usage/gone.md'), 'A page the folder no longer has.\n');
    write(join(dist, 'package.json'), '{}');

    pagesInto(docs, dist);

    assert.equal(
      readFileSync(join(dist, 'pages/guide/usage/tables.md'), 'utf8'),
      '---\ntitle: Tables\n---\n\nText.\n\n```ts\nrows.length;\n```\n',
    );
    assert.equal(readFileSync(join(dist, 'pages/guide/groups.yaml'), 'utf8'), 'groups:\n  - folder: usage\n');
    assert.equal(existsSync(join(dist, 'pages/guide/usage/gone.md')), false);
    assert.match(readFileSync(join(docs, 'guide/usage/tables.md'), 'utf8'), /<!-- code/, 'the folder of pages keeps its contexts');
    assert.equal(readFileSync(join(dist, 'package.json'), 'utf8'), '{}', 'nothing else of the package is written');
  });
});

describe('the packages a checkout describes', () => {
  const held = { name: '@naswerks/ui-kit', version: '1.4.0' };
  /** Git as a checkout answers it: whether the tag is there, and whether the library differs from it. */
  const git =
    ({ tag = true, changed = false, broken = false } = {}) =>
    (args) => {
      if (args[0] === 'rev-parse') return { status: tag ? 0 : 1, text: '' };
      if (args[0] === 'diff') return { status: broken ? 129 : changed ? 1 : 0, text: '' };
      throw new Error(`a call these tests do not expect: git ${args.join(' ')}`);
    };

  it("a package of the version the checkout holds, whose library is its tag's, takes the pages", () => {
    assert.deepEqual(describes(held, { name: '@naswerks/ui-kit', version: '1.4.0' }, git()), { ok: true });
  });

  it('compares the library alone, with the tag of the version', () => {
    const asked = [];
    describes(held, { ...held }, (args) => (asked.push(args.join(' ')), { status: 0, text: '' }));
    assert.deepEqual(asked, ['rev-parse --quiet --verify refs/tags/v1.4.0^{commit}', 'diff --quiet v1.4.0 -- projects/ui-kit']);
  });

  it('a package of another version keeps its own pages, whichever is the newer', () => {
    for (const version of ['1.3.2', '1.5.0']) {
      const verdict = describes(held, { name: '@naswerks/ui-kit', version }, git());
      assert.equal(verdict.ok, false);
      assert.equal(verdict.reason, `it is version ${version}, and this checkout holds 1.4.0`);
    }
  });

  it('a package keeps its own pages once the library has changed since its tag', () => {
    const verdict = describes(held, { ...held }, git({ changed: true }));
    assert.deepEqual(verdict, { ok: false, reason: 'the library has changed since v1.4.0, and that package is v1.4.0' });
  });

  it('another package keeps its own pages', () => {
    assert.equal(describes(held, { name: 'another', version: '1.4.0' }, git()).ok, false);
  });

  it('a checkout without the tag, or one git cannot compare, is an error and never a package left as it is', () => {
    assert.throws(() => describes(held, { ...held }, git({ tag: false })), /no tag v1\.4\.0/);
    assert.throws(() => describes(held, { ...held }, git({ broken: true })), /could not compare/);
  });
});
