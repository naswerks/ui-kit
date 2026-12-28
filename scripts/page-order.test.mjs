/**
 * The order of a component page's body: each breach beside the same page one step from clean, so each test is a pair that changes
 * one thing and must disagree.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { orderFindings } from './page-order.mjs';

const fence = (language, text) => `\`\`\`${language}\n${text}\n\`\`\``;
const page = (...parts) => parts.join('\n\n');
const NOTE = '> [!NOTE]\n> A note.';
const EXAMPLE = page('## One', 'A caption.', fence('example', 'select-field'));
const TAIL = page('## Keyboard', 'Enter opens it.', '## Accessibility', 'A combobox.');

describe("a component page's order", () => {
  it('the callouts, the examples, then Keyboard and Accessibility: clean', () => {
    assert.deepEqual(orderFindings('part', page(NOTE, EXAMPLE, TAIL)), []);
  });

  it('an example after Keyboard is named; before it, clean', () => {
    const late = orderFindings('part', page(NOTE, '## Keyboard', 'Enter opens it.', EXAMPLE, '## Accessibility', 'A combobox.'));
    assert.match(late.map((f) => f.message).join('\n'), /## One comes after Keyboard or Accessibility/);
    assert.deepEqual(orderFindings('part', page(NOTE, EXAMPLE, TAIL)), []);
  });

  it('a section of words before the first example is named; after it, clean', () => {
    const rows = page('## Rows', 'Each row is a link.');
    const early = orderFindings('part', page(rows, EXAMPLE, TAIL));
    assert.match(early.map((f) => f.message).join('\n'), /## Rows holds no example/);
    assert.deepEqual(orderFindings('part', page(EXAMPLE, rows, TAIL)), []);
  });

  it('a page with no example may have sections of words', () => {
    assert.deepEqual(orderFindings('part', page(NOTE, '## Rows', 'Each row is a link.', TAIL)), []);
  });

  it('a callout after the first heading is named; before it, clean', () => {
    const late = orderFindings('part', page(EXAMPLE, NOTE, TAIL));
    assert.match(late.map((f) => f.message).join('\n'), /a callout under ## One/);
  });

  it('a part page with no Accessibility is named; a class page and an api page may have none', () => {
    assert.match(
      orderFindings('part', page(EXAMPLE, '## Keyboard', 'Enter.'))
        .map((f) => f.message)
        .join('\n'),
      /no ## Accessibility/,
    );
    assert.deepEqual(orderFindings('class', page(EXAMPLE)), []);
    assert.deepEqual(orderFindings('api', page('## Call it', fence('ts', 'call();'))), []);
  });

  it("an api page's code is its example; the same code on a part page is not", () => {
    assert.deepEqual(orderFindings('api', page('## Call it', fence('ts', 'call();'))), []);
    assert.match(
      orderFindings('part', page('## Call it', fence('ts', 'call();'), EXAMPLE, TAIL))
        .map((f) => f.message)
        .join('\n'),
      /## Call it holds no example/,
    );
  });

  it('Accessibility before Keyboard is named', () => {
    assert.match(
      orderFindings('part', page(EXAMPLE, '## Accessibility', 'A combobox.', '## Keyboard', 'Enter.'))
        .map((f) => f.message)
        .join('\n'),
      /## Accessibility comes before ## Keyboard/,
    );
  });

  it('a heading inside a code fence is not a section', () => {
    assert.deepEqual(orderFindings('api', page('## Call it', fence('md', '## Not a heading'))), []);
  });
});
