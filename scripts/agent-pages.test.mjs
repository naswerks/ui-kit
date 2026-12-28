/**
 * The finished pages, on planted pages, examples and typings: what a page holds in place of an example's fence, where each name is
 * imported from, what the API table reads from the built package, and the order of the index.
 *
 *   node --test scripts/agent-pages.test.mjs
 */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import {
  LEGEND,
  apiBlocks,
  exampleText,
  exportIndex,
  finishedPage,
  firstSentence,
  importLines,
  indexNotes,
  indexSections,
  indexText,
  recordExports,
  templateOf,
  typingDocs,
  unknownExamples,
} from './agent-pages.mjs';
import { apiRecord } from './api-record.mjs';

const folder = mkdtempSync(join(tmpdir(), 'agent-pages-'));
after(() => rmSync(folder, { recursive: true, force: true }));

const fence = (language, text) => `\`\`\`${language}\n${text}\n\`\`\``;
const page = (frontmatter, ...parts) => `---\n${frontmatter}\n---\n\n${parts.join('\n\n')}\n`;

// ── Planted examples, as the examples' manifest holds them ────────────────────────────────────────────────────────────────
const INPUTS = {
  id: 'part-rows',
  caption: 'A part with two rows',
  source: [
    "import { Component } from '@angular/core';",
    "import { PlantedPart } from '@planted/kit';",
    '',
    '@Component({',
    "  selector: 'app-example',",
    '  imports: [PlantedPart],',
    '  template: `<planted-part [rows]="rows" />`,',
    '})',
    'export class Example {',
    "  protected readonly rows = ['a', 'b'] as const;",
    '}',
    '',
  ].join('\n'),
};
const OWN = {
  id: 'part-open',
  caption: 'Click the button to open it.',
  source: [
    "import { Component } from '@angular/core';",
    "import { PlantedPart } from '@planted/kit';",
    '',
    "@Component({ selector: 'planted-icon', template: `<svg></svg>` })",
    'export class PlantedIcon {}',
    '',
    '@Component({',
    "  selector: 'planted-example-open',",
    '  imports: [PlantedIcon, PlantedPart],',
    '  template: `',
    '    <button type="button" (click)="part.show()">Open</button>',
    '    <planted-part #part>',
    '      <planted-icon />',
    '    </planted-part>',
    '  `,',
    '})',
    'export class PlantedExampleOpen {}',
    '',
  ].join('\n'),
};
const examples = new Map([INPUTS, OWN].map((example) => [example.id, example]));

// ── Planted public APIs, as the library's entries write them ──────────────────────────────────────────────────────────────
const ENTRIES = [
  { entry: '@planted/kit', text: "export * from '@planted/kit/core';\nexport * from '@planted/kit/part';" },
  { entry: '@planted/kit/core', text: "export { plant, hidden as ɵhidden, type PlantedKind } from './plant';" },
  { entry: '@planted/kit/part', text: "export { PlantedPart } from './part';\nexport type { PlantedOptions } from './options';" },
  { entry: '@planted/kit/base', text: "export { PlantedInputs, PlantedHint } from './base';" },
];

// ── Planted typings, written as Angular's compiler writes them ────────────────────────────────────────────────────────────
const BASE = `import * as i0 from '@angular/core';
/** What every planted control shares. */
export declare abstract class PlantedInputs<T> {
  /**
   * Returns the key of a value.
   * @default String
   */
  readonly key: import("@angular/core").InputSignal<(value: T) => string>;
  /** Emits when focus leaves. */
  readonly left: import("@angular/core").OutputEmitterRef<void>;
  /** Moves focus to the control. */
  focus(options?: FocusOptions): void;
  static ɵdir: i0.ɵɵDirectiveDeclaration<PlantedInputs<any>, never, never, {
    "key": { "alias": "key"; "required": false; "isSignal": true; };
  }, { "left": "left"; }, never, never, true, never>;
}
export declare class PlantedHint {
  /** The hint under the control. @default null */
  readonly text: import("@angular/core").InputSignal<string | null>;
  static ɵdir: i0.ɵɵDirectiveDeclaration<PlantedHint, "[plantedHint]", never, {
    "text": { "alias": "plantedHint"; "required": false; "isSignal": true; };
  }, {}, never, never, true, never>;
}
`;

const PART = `import * as i0 from '@angular/core';
import * as i1 from '@planted/kit/base';
import { PlantedInputs } from '@planted/kit/base';
/**
 * Shows rows. It imports from @planted/kit and \`@planted/kit/base\`.
 *
 * A second paragraph no heading line holds.
 */
export declare class PlantedPart<T = string> extends PlantedInputs<T> {
  /** The rows to show. */
  readonly rows: import("@angular/core").InputSignal<readonly T[]>;
  /**
   * Makes it as wide as its container.
   * @default false
   */
  readonly wide: import("@angular/core").InputSignalWithTransform<boolean, unknown>;
  /** The selected row, or null. */
  readonly value: import("@angular/core").ModelSignal<T | null>;
  /** Emits when it closes. */
  readonly closed: import("@angular/core").OutputEmitterRef<"b" | "a">;
  /** Whether it is open. */
  readonly open: import("@angular/core").Signal<boolean>;
  /** Opens it. */
  show(at?: T): void;
  ngOnInit(): void;
  constructor();
  private secret;
  static ɵfac: i0.ɵɵFactoryDeclaration<PlantedPart<any>, never>;
  static ɵcmp: i0.ɵɵComponentDeclaration<PlantedPart<any>, "planted-part", never, {
    "rows": { "alias": "rows"; "required": true; "isSignal": true; };
    "wide": { "alias": "wide"; "required": false; "isSignal": true; };
    "value": { "alias": "value"; "required": false; "isSignal": true; };
  }, { "value": "valueChange"; "closed": "closed"; }, never, ["*", "[actions]"], true, [{ directive: typeof i1.PlantedHint; inputs: { "plantedHint": "hint"; }; outputs: {}; }]>;
}
/** What a planted list is given. */
export interface PlantedOptions {
  /** The heading. */
  readonly heading: string;
  /** The text under the heading. @default null */
  readonly body?: string | null;
  /** Returns the key of a row. */
  key(row: string): string;
}
/** How warm it is. */
export type PlantedKind = 'warm' | 'cold';
/** Plants one. */
export declare function plant(kind: PlantedKind): void;
`;

/** The record and the doc comments of the two planted entries, read once. */
let planted = null;
function plantedApi() {
  if (planted) return planted;
  const files = { '@planted/kit': ['kit.d.ts', PART], '@planted/kit/base': ['base.d.ts', BASE] };
  for (const [name, text] of Object.values(files)) writeFileSync(join(folder, name), text);
  const typings = Object.entries(files).map(([entry, [name]]) => [entry, join(folder, name)]);
  planted = {
    record: recordExports(apiRecord(typings)),
    docs: typingDocs(Object.values(files).map(([name, text]) => ({ path: join(folder, name), text }))),
  };
  return planted;
}

const PAGE = page(
  [
    "title: 'Planted part'",
    "description: 'Shows rows in a list.'",
    'order: 1',
    'api:',
    "  - 'PlantedPart'",
    "  - 'PlantedOptions'",
    "  - 'PlantedKind'",
    "  - 'plant'",
    'slots:',
    "  - name: '*'",
    "    desc: 'The rows.'",
    "  - name: '[actions]'",
    "    desc: 'Your own buttons.'",
    'parts:',
    "  - name: 'part-row'",
    "    desc: 'One row.'",
    'tokens:',
    "  - name: '--planted-gap'",
    "    desc: 'The space between rows.'",
    'testIds:',
    "  - name: '{id}-row'",
    "    desc: 'One row.'",
    "kind: 'part'",
    "since: '0.1.0'",
    'card:',
    "  example: 'part-rows'",
  ].join('\n'),
  '> [!NOTE]\n> Set `rows` first. See the [guide](../../guide/usage/planted.md#rows).',
  '## Rows',
  fence('example', 'part-rows'),
  '## Open',
  `<!-- code\nimport { PlantedPart } from '@planted/kit';\n-->\n\n${fence('ts', 'const part: PlantedPart | null = null;')}`,
  fence('example', 'part-open'),
  '## Accessibility',
  'It is a list.',
);

describe('the finished pages', () => {
  it("an example's fence becomes its caption as a sentence, its template, then its whole source", () => {
    assert.equal(
      exampleText(INPUTS),
      ['A part with two rows.', fence('html', '<planted-part [rows]="rows" />'), fence('ts', INPUTS.source.trimEnd())].join('\n\n'),
    );
  });

  it("the template is the example's own component's, the last of its source, moved left; a source with none gives none", () => {
    assert.equal(
      templateOf(OWN.source),
      ['<button type="button" (click)="part.show()">Open</button>', '<planted-part #part>', '  <planted-icon />', '</planted-part>'].join(
        '\n',
      ),
    );
    assert.equal(templateOf("@Component({ selector: 'a', templateUrl: './a.html' })\nexport class A {}"), null);
    assert.equal(exampleText({ source: 'export const a = 1;\n' }), fence('ts', 'export const a = 1;'));
  });

  it('an example the manifest lacks is named with its file and its line; one it holds is not', () => {
    const text = page("title: 'A'\ndescription: 'B.'", '## One', fence('example', 'part-rows'), fence('example', 'part-gone'));
    assert.deepEqual(unknownExamples({ path: 'docs/a.md', text }, examples), [
      "docs/a.md:12: the example part-gone is not in the examples' manifest",
    ]);
    assert.throws(() => finishedPage({ path: 'docs/a.md', text }, { examples, exports: new Map(), api: plantedApi() }), /docs\/a\.md:12: /);
    assert.deepEqual(unknownExamples({ path: 'docs/a.md', text: text.replace('part-gone', 'part-open') }, examples), []);
  });

  it('a name imports from the package when the root entry names it, else from its own entry, a type marked as one', () => {
    const index = exportIndex('@planted/kit', ENTRIES);
    assert.deepEqual(importLines(['PlantedPart', 'PlantedOptions', 'PlantedInputs', 'plant', 'PlantedKind', 'PlantedHint'], index), [
      "import { PlantedPart, type PlantedOptions, plant, type PlantedKind } from '@planted/kit';",
      "import { PlantedInputs, PlantedHint } from '@planted/kit/base';",
    ]);
    assert.equal(index.has('ɵhidden'), false);
    assert.throws(() => importLines(['PlantedGone'], index), /api names PlantedGone, which no entry exports/);
  });

  it('an import too long for one line is written with a name on each', () => {
    const names = Array.from({ length: 12 }, (_, i) => `PlantedNumber${i}`);
    const index = new Map(names.map((name) => [name, { from: '@planted/kit/numbers', type: false }]));
    const [line] = importLines(names, index);
    assert.equal(line.split('\n').length, names.length + 2);
    assert.match(line, /^import \{\n {2}PlantedNumber0,\n/);
  });

  it("the API table holds a part's selector, inputs, outputs, slots and members, each with its doc comment and its default", () => {
    const slots = new Map([
      ['*', 'The rows.'],
      ['[actions]', 'Your own buttons.'],
    ]);
    const [part] = apiBlocks(['PlantedPart'], plantedApi(), slots);
    assert.deepEqual(part.split('\n'), [
      '### PlantedPart',
      '',
      'Component. Shows rows.',
      '',
      '```ts',
      'class PlantedPart<T = string> extends PlantedInputs<T>',
      '```',
      '',
      '| Name | Type | Default | Description |',
      '| --- | --- | --- | --- |',
      '| `selector` |  |  | `planted-part` |',
      '| `[hint]` | `string \\| null` | `null` | The hint under the control. |',
      '| `[key]` | `(value: T) => string` | `String` | Returns the key of a value. |',
      '| `[rows]` | `readonly T[]` | Required | The rows to show. |',
      '| `[(value)]` | `T \\| null` |  | The selected row, or null. |',
      '| `[wide]` | `boolean` | `false` | Makes it as wide as its container. |',
      "| `(closed)` | `'a' \\| 'b'` |  | Emits when it closes. |",
      '| `(left)` | `void` |  | Emits when focus leaves. |',
      '| slot `*` |  |  | The rows. |',
      '| slot `[actions]` |  |  | Your own buttons. |',
      '| `focus()` | `(options?: FocusOptions) => void` |  | Moves focus to the control. |',
      '| `open` | `Signal<boolean>` |  | Whether it is open. |',
      '| `show()` | `(at?: T) => void` |  | Opens it. |',
    ]);
  });

  it('an interface is a table of its members, and a type and a function are written as declared', () => {
    const [options, kind, plant] = apiBlocks(['PlantedOptions', 'PlantedKind', 'plant'], plantedApi());
    assert.deepEqual(options.split('\n'), [
      '### PlantedOptions',
      '',
      'Interface. What a planted list is given.',
      '',
      '| Name | Type | Default | Description |',
      '| --- | --- | --- | --- |',
      '| `heading` | `string` |  | The heading. |',
      '| `body?` | `string \\| null` | `null` | The text under the heading. |',
      '| `key()` | `(row: string) => string` |  | Returns the key of a row. |',
    ]);
    assert.equal(kind, ['### PlantedKind', 'Type. How warm it is.', fence('ts', "type PlantedKind = 'cold' | 'warm';")].join('\n\n'));
    assert.equal(plant, ['### plant', 'Function. Plants one.', fence('ts', 'function plant(kind: PlantedKind): void;')].join('\n\n'));
    assert.throws(() => apiBlocks(['PlantedGone'], plantedApi()), /api names PlantedGone, which the built package does not declare/);
  });

  it("a doc comment's first sentence is its line, whatever follows it", () => {
    assert.equal(firstSentence('Shows rows. It imports from `@planted/kit`.\n\nMore.'), 'Shows rows.');
    assert.equal(firstSentence('One line with no stop'), 'One line with no stop');
    assert.equal(firstSentence(''), '');
  });

  it('a finished page reads whole: its title, its import, its body with the code, its API and its hooks, in that order', () => {
    const text = finishedPage(
      { path: 'docs/components/lists/part.md', text: PAGE },
      { examples, exports: exportIndex('@planted/kit', ENTRIES), api: plantedApi() },
    );
    const at = (needle) => {
      assert.ok(text.includes(needle), `the page holds ${needle}`);
      return text.indexOf(needle);
    };
    assert.ok(
      text.startsWith(
        '---\ntitle: "Planted part"\ndescription: "Shows rows in a list."\n---\n\n# Planted part\n\nShows rows in a list.\n\n```ts\nimport { PlantedPart, type PlantedOptions, type PlantedKind, plant }',
      ),
    );
    const order = [
      "from '@planted/kit';\n```",
      '> [!NOTE]',
      '## Rows\n\nA part with two rows.\n\n```html\n<planted-part [rows]="rows" />\n```\n\n```ts\nimport { Component }',
      '## Open\n\n```ts\nconst part: PlantedPart | null = null;\n```\n\nClick the button to open it.\n\n```html\n<button',
      '## Accessibility\n\nIt is a list.',
      `## API\n\n${LEGEND}\n\n### PlantedPart`,
      '### PlantedOptions',
      '### PlantedKind',
      '### plant',
      '### Hooks for styles and tests',
      '| Slot | Description |\n| --- | --- |\n| `*` | The rows. |\n| `[actions]` | Your own buttons. |',
      '| Part | Description |\n| --- | --- |\n| `part-row` | One row. |',
      '| Variable | Description |\n| --- | --- |\n| `--planted-gap` | The space between rows. |',
      '| Test ID | Description |\n| --- | --- |\n| `{id}-row` | One row. |',
    ].map(at);
    assert.deepEqual(
      order,
      [...order].sort((a, b) => a - b),
    );
    assert.ok(text.endsWith('| `{id}-row` | One row. |\n'));
  });

  it('a finished page keeps no example fence and no code context, its frontmatter is its title and description alone, and its links stay as written', () => {
    const text = finishedPage(
      { path: 'docs/components/lists/part.md', text: PAGE },
      { examples, exports: exportIndex('@planted/kit', ENTRIES), api: plantedApi() },
    );
    assert.doesNotMatch(text, /^```example/m);
    assert.equal(text.match(/^---$/gm)?.length, 2);
    assert.match(text, /^---\ntitle: "Planted part"\ndescription: "Shows rows in a list\."\n---\n\n# Planted part\n/);
    assert.doesNotMatch(text, /<!-- code/);
    assert.doesNotMatch(text, /^(since|card|kind):/m);
    assert.match(text, /See the \[guide\]\(\.\.\/\.\.\/guide\/usage\/planted\.md#rows\)\./);
  });

  it("a page with classes lists each with its kind, and a guide's page is its title, its description and its body", () => {
    const classes = page(
      "title: 'Button'\ndescription: 'A button.'\nstatus: 'experimental'\nclassnames:\n  component:\n    - class: 'btn'\n      desc: 'A button.'\n  size:\n    - class: 'btn-sm'\n      desc: 'A small one | a dense one.'",
      '## Button',
      fence('html', '<button type="button" class="btn">Save</button>'),
    );
    const given = { examples, exports: new Map(), api: { record: new Map(), docs: new Map() } };
    assert.equal(
      finishedPage({ path: 'docs/components/actions/button.md', text: classes }, given),
      [
        '---\ntitle: "Button"\ndescription: "A button."\n---',
        '# Button',
        'A button.',
        'Status: experimental. Its names are more likely to change than the others.',
        '## Button',
        fence('html', '<button type="button" class="btn">Save</button>'),
        '## API',
        '### Classes',
        '| Class | Kind | Description |\n| --- | --- | --- |\n| `btn` | component | A button. |\n| `btn-sm` | size | A small one \\| a dense one. |',
      ].join('\n\n') + '\n',
    );
    const guide = page("title: 'Install'\ndescription: 'Add the kit.'\norder: 2", 'Run the command.');
    assert.equal(
      finishedPage({ path: 'docs/guide/start/install.md', text: guide }, given),
      '---\ntitle: "Install"\ndescription: "Add the kit."\n---\n\n# Install\n\nAdd the kit.\n\nRun the command.\n',
    );
  });
});

describe('the index', () => {
  const entry = (path, title, order) => ({ path, data: { title, description: `${title} in one line.`, order } });
  const PAGES = [
    entry('components/forms/select.md', 'Select', 2),
    entry('components/forms/input.md', 'Input', 1),
    entry('components/actions/button.md', 'Button', 1),
    entry('guide/usage/forms.md', 'Forms', 1),
    entry('guide/start/install.md', 'Installation', 2),
    entry('guide/start/introduction.md', 'Introduction', 1),
  ];
  const TOPS = [
    {
      folder: 'guide',
      groups: [
        { folder: 'usage', label: 'Guides', order: 2 },
        { folder: 'start', label: 'Get started', order: 1 },
        { folder: 'customize', label: 'Customize', order: 3 },
      ],
    },
    {
      folder: 'components',
      groups: [
        { folder: 'actions', label: 'Actions', order: 1 },
        { folder: 'forms', label: 'Forms', order: 2 },
      ],
    },
  ];

  it("has a section for each group with a page: the guide's first, each in its order, its pages in theirs", () => {
    const sections = indexSections(PAGES, TOPS);
    assert.deepEqual(
      sections.map(({ label, pages }) => [label, ...pages.map(({ data }) => data.title)]),
      [
        ['Get started', 'Introduction', 'Installation'],
        ['Guides', 'Forms'],
        ['Actions', 'Button'],
        ['Forms', 'Input', 'Select'],
      ],
    );
  });

  it('a page in a folder no group names is refused; in a group, it is listed', () => {
    const stray = [...PAGES, entry('components/lists/tree.md', 'Tree', 1)];
    assert.throws(() => indexSections(stray, TOPS), /components\/lists\/tree\.md: its folder is in no group of a groups\.yaml/);
    const tops = [TOPS[0], { ...TOPS[1], groups: [...TOPS[1].groups, { folder: 'lists', label: 'Lists', order: 3 }] }];
    assert.deepEqual(indexSections(stray, tops).at(-1).pages[0].data.title, 'Tree');
  });

  it('is written as the llms.txt convention asks: a title, a summary, notes, then each section as a list of links', () => {
    const text = indexText({
      title: 'UI kit',
      summary: 'Planted components.',
      notes: indexNotes('@planted/kit'),
      sections: indexSections(PAGES, TOPS),
    });
    const lines = text.split('\n');
    assert.deepEqual(lines.slice(0, 3), ['# UI kit', '', '> Planted components.']);
    assert.match(text, /the HTML element first, then a Tailwind CSS class, then a daisyUI class/);
    assert.match(text, /@import 'tailwindcss';\n@plugin "daisyui";\n@import '@planted\/kit\/styles\/ui-kit\.css';/);
    assert.deepEqual(
      lines.filter((line) => line.startsWith('#')),
      ['# UI kit', '## Get started', '## Guides', '## Actions', '## Forms'],
    );
    assert.ok(
      text.includes(
        '## Forms\n\n- [Input](components/forms/input.md): Input in one line.\n- [Select](components/forms/select.md): Select in one line.\n',
      ),
    );
    assert.ok(text.indexOf('## Get started') > text.indexOf('```css'));
  });
});
