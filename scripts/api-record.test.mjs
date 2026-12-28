/**
 * The API record, over planted typings written as Angular's compiler writes them: what it reads of a part, and that each change a
 * host's code would break on is a changed line, never silence.
 */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { apiRecord, recordDifference } from './api-record.mjs';

const folder = mkdtempSync(join(tmpdir(), 'api-record-'));
after(() => rmSync(folder, { recursive: true, force: true }));

const BASE = `import * as i0 from '@angular/core';
export declare abstract class PlantedInputs<T> {
  readonly key: import("@angular/core").InputSignal<(value: T) => string>;
  readonly left: import("@angular/core").OutputEmitterRef<void>;
  focus(options?: FocusOptions): void;
  protected readonly hidden: boolean;
  static ɵdir: i0.ɵɵDirectiveDeclaration<PlantedInputs<any>, never, never, {
    "key": { "alias": "key"; "required": false; "isSignal": true; };
  }, { "left": "left"; }, never, never, true, never>;
}
export declare class PlantedHint {
  readonly text: import("@angular/core").InputSignal<string | null>;
  static ɵdir: i0.ɵɵDirectiveDeclaration<PlantedHint, "[plantedHint]", never, {
    "text": { "alias": "plantedHint"; "required": false; "isSignal": true; };
  }, {}, never, never, true, never>;
}
`;

const PART = `import * as i0 from '@angular/core';
import * as i1 from '@planted/kit/base';
import { PlantedInputs } from '@planted/kit/base';
export declare class PlantedPart<T = string, K = unknown> extends PlantedInputs<T> {
  readonly rows: import("@angular/core").InputSignal<readonly T[]>;
  readonly width: import("@angular/core").InputSignal<string | null>;
  readonly wide: import("@angular/core").InputSignalWithTransform<boolean, unknown>;
  readonly value: import("@angular/core").ModelSignal<T | null>;
  readonly closed: import("@angular/core").OutputEmitterRef<"b" | "a">;
  readonly open: import("@angular/core").Signal<boolean>;
  show(at?: K): void;
  constructor();
  private secret;
  static ɵfac: i0.ɵɵFactoryDeclaration<PlantedPart<any, any>, never>;
  static ɵcmp: i0.ɵɵComponentDeclaration<PlantedPart<any, any>, "table[plantedPart]", ["plantedPart"], {
    "rows": { "alias": "rows"; "required": false; "isSignal": true; };
    "width": { "alias": "plantedWidth"; "required": false; "isSignal": true; };
    "wide": { "alias": "wide"; "required": false; "isSignal": true; };
    "value": { "alias": "value"; "required": false; "isSignal": true; };
  }, { "value": "valueChange"; "closed": "closed"; }, never, ["[actions]"], true, [{ directive: typeof i1.PlantedHint; inputs: { "plantedHint": "hint"; }; outputs: {}; }]>;
}
export declare class PlantedOther {
  readonly closed: import("@angular/core").OutputEmitterRef<"b" | "a">;
  static ɵcmp: i0.ɵɵComponentDeclaration<PlantedOther, "planted-other", never, {}, { "closed": "closed"; }, never, never, true, never>;
}
export type PlantedKind = 'warm' | 'cold';
`;

/** The record of the two planted entries, the second changed by `edits`: pairs of what it says and what it says instead. */
function record(...edits) {
  let part = PART;
  for (const [from, to] of edits) {
    assert.ok(part.includes(from), `the planted typings hold ${from}`);
    part = part.replace(from, to);
  }
  const files = { '@planted/kit': ['kit.d.ts', part], '@planted/kit/base': ['base.d.ts', BASE] };
  for (const [name, text] of Object.values(files)) writeFileSync(join(folder, name), text);
  return apiRecord(Object.entries(files).map(([entry, [name]]) => [entry, join(folder, name)]));
}

describe('the API record', () => {
  it("reads a generic part whole: its selector, its names, its inputs, outputs and slots, its base's and its host directives' too", () => {
    const lines = record().split('\n');
    const from = lines.findIndex((line) => line.startsWith('class PlantedPart'));
    const upTo = lines.findIndex((line, i) => i > from && !line.startsWith('  '));
    assert.deepEqual(lines.slice(from, upTo), [
      'class PlantedPart<T = string, K = unknown> extends PlantedInputs<T>',
      '  selector table[plantedPart]',
      '  exportAs plantedPart',
      '  input hint (text): string | null',
      '  input key: (value: T) => string',
      '  input plantedWidth (width): string | null',
      '  input rows: readonly T[]',
      '  input value: T | null, two-way',
      '  input wide: boolean from unknown',
      "  output closed: 'a' | 'b'",
      '  output left: void',
      '  slot [actions]',
      '  focus(options?: FocusOptions): void',
      '  readonly open: Signal<boolean>',
      '  show(at?: K): void',
    ]);
  });

  it('writes what a base class is given in place of its type parameter', () => {
    assert.match(
      record(['extends PlantedInputs<T>', 'extends PlantedInputs<readonly T[]>']),
      /input key: \(value: readonly T\[\]\) => string/,
    );
  });

  for (const [what, ...edits] of [
    ['an input made required', ['"alias": "rows"; "required": false', '"alias": "rows"; "required": true']],
    ["an input's public name changed", ['"alias": "plantedWidth"', '"alias": "plantedSize"']],
    ["an input's type changed", ['InputSignal<readonly T[]>', 'InputSignal<T[]>']],
    ['a two-way input made one-way', ['ModelSignal<T | null>', 'InputSignal<T | null>'], ['"value": "valueChange"; ', '']],
    ["a generic part's selector changed", ['"table[plantedPart]"', '"[plantedPart]"']],
    ["a part's name in a template changed", ['["plantedPart"]', '["planted"]']],
    ['an output removed that another part still has', ['"closed": "closed"; }, never, ["[actions]"]', '}, never, ["[actions]"]']],
    ['an output renamed', ['"closed": "closed"; }, never, ["[actions]"]', '"closed": "shut"; }, never, ["[actions]"]']],
    ['a slot renamed', ['["[actions]"]', '["[acts]"]']],
    ["a host directive's input withdrawn", ['"plantedHint": "hint"; ', '']],
    ["a method's parameter made required", ['show(at?: K)', 'show(at: K)']],
    ['a member made protected', ['  show(', '  protected show(']],
    ['a type narrowed', ["'warm' | 'cold'", "'warm'"]],
  ]) {
    it(`${what} is a changed line`, () => {
      const { removed } = recordDifference(record(), record(...edits));
      assert.ok(removed.length > 0, 'no line changed');
    });
  }

  it('a required input added to a part that was there is a change; an optional one is an addition', () => {
    const added = (required) => [
      ['  readonly rows:', '  readonly unit: import("@angular/core").InputSignal<string>;\n  readonly rows:'],
      ['    "rows": {', `    "unit": { "alias": "unit"; "required": ${required}; "isSignal": true; };\n    "rows": {`],
    ];
    assert.deepEqual(recordDifference(record(), record(...added(true))), {
      removed: ['@planted/kit PlantedPart: works without unit'],
      added: ['@planted/kit PlantedPart: input unit: string, required'],
    });
    assert.deepEqual(recordDifference(record(), record(...added(false))), {
      removed: [],
      added: ['@planted/kit PlantedPart: input unit: string'],
    });
  });

  it('a union written in another order, and members declared in another, move no line', () => {
    const moved = record(
      ["'warm' | 'cold'", "'cold' | 'warm'"],
      ['  show(at?: K): void;\n', ''],
      ['  readonly rows:', '  show(at?: K): void;\n  readonly rows:'],
    );
    assert.equal(moved, record());
  });
});
