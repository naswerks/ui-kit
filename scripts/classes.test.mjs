/**
 * What the class lists read in a TypeScript file: the strings that are classes, and none that only stand near one.
 */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { fromScript } from './classes.mjs';

it('reads the strings a class-holding name holds', () => {
  const text = "const BOX_CLASS = 'rounded-box p-2';\nexport class NasA {\n  readonly panelClass = input<string>('shadow-xl');\n}";
  assert.deepEqual(fromScript('a.ts', text).sort(), ['p-2', 'rounded-box']);
});

it("reads no class in an input's public name, whatever the field that holds it is called", () => {
  const text =
    "export class NasA {\n  readonly panelClass = input<string>('', { alias: 'nasPanelClass' });\n  readonly boxClass = 'p-4';\n}";
  assert.deepEqual(fromScript('a.ts', text), ['p-4']);
});
