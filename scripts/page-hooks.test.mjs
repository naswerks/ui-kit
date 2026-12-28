/**
 * The check of the pages' hooks, over planted sources: a hook a part writes and its page leaves out is named, and nothing a page
 * need not say is.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { missingHooks } from './page-hooks.mjs';

const FILES = [
  {
    path: 'lib/ask/ask.ts',
    text: "import { AskBox } from './ask-box';\nimport { NasMark } from '../mark/mark';\nexport class NasAsk {\n  open() { return [AskBox, NasMark]; }\n}",
  },
  {
    path: 'lib/ask/ask-box.ts',
    text: "/** Not a hook: data-part=\"in-a-comment\". */\n@Component({ templateUrl: './ask-box.html', host: { 'data-part': 'ask-box' } })\nexport class AskBox {\n  act = () => this.host.querySelector('[data-part=\"read-only-here\"]');\n}",
  },
  {
    path: 'lib/ask/ask-box.html',
    text: '<!-- data-part="in-a-comment" --><button data-part="ask-act" [nasTestId]="idOf(\'act\')"></button><i [nasTestId]="idOf(\'row-\' + row.key)"></i>',
  },
  { path: 'lib/mark/mark.ts', text: "@Component({ host: { 'data-part': 'mark' } })\nexport class NasMark {}" },
];
const page = (path, api, parts, testIds) => ({ path, api, parts, testIds });

describe("the pages' hooks", () => {
  it('names each hook a page leaves out, those its part draws through a file of its own among them', () => {
    const pages = [page('ask.md', ['NasAsk'], ['ask-box'], []), page('mark.md', ['NasMark'], [], [])];
    assert.deepEqual(missingHooks(pages, FILES), [
      { path: 'ask.md', parts: ['ask-act'], testIds: ['act', 'row-{key}'] },
      { path: 'mark.md', parts: ['mark'], testIds: [] },
    ]);
  });

  it('asks for no hook of a part another page names, none a selector reads, none in a comment, and takes a key by any name', () => {
    const pages = [
      page('ask.md', ['NasAsk'], ['ask-box', 'ask-act'], ['{id}', '{id}-act', '{id}-row-{row id}']),
      page('mark.md', ['NasMark'], ['mark'], []),
    ];
    assert.deepEqual(missingHooks(pages, FILES), []);
  });
});
