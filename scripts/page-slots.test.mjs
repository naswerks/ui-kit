/** The slots a page lists against the ones its part has, and the rows that say nothing. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blankRows, slotFindings, slotsIn } from './page-slots.mjs';

const CARD = {
  path: 'kit/card/src/card.ts',
  text: "@Component({\n  selector: 'nas-card',\n  templateUrl: './card.html',\n})\nexport class NasCard {}\n",
};
const TEMPLATE = {
  path: 'kit/card/src/card.html',
  text: '<!-- <ng-content select="[old]" /> -->\n<h2><ng-content select="[card-icon]" /></h2>\n<ng-content />\n',
};
const page = (slots) => [{ path: 'docs/card.md', api: ['NasCard', 'NasCardSize'], slots }];

test('a template gives each of its slots once, the default one as *, none from a comment', () => {
  assert.deepEqual(slotsIn(TEMPLATE.text), ['[card-icon]', '*']);
  assert.deepEqual(slotsIn('<ng-content></ng-content><ng-content select="*" />'), ['*']);
});

test('a page that lists every slot of its part has no finding', () => {
  assert.deepEqual(slotFindings(page(['*', '[card-icon]']), [CARD, TEMPLATE]), []);
});

test('a slot left out and a slot no part has are each found', () => {
  const [left, gone] = slotFindings(page(['[card-icon]', '[card-foot]']), [CARD, TEMPLATE]);
  assert.match(left.message, /leaves out \*/);
  assert.match(gone.message, /lists \[card-foot\]/);
});

test('a row with no words, or blank ones, is found in any of the lists', () => {
  assert.deepEqual(blankRows({ slots: [{ name: '*', desc: 'The body.' }], parts: [{ name: 'card-body', desc: 'The box.' }] }), []);
  assert.deepEqual(blankRows({ slots: [{ name: '*', desc: ' ' }], testIds: [{ name: '{id}' }] }), [
    'slots: * has no words',
    'testIds: {id} has no words',
  ]);
});
