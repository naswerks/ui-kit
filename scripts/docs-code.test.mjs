/**
 * The check of the pages' code, over planted pages and a planted package: a block that compiles passes, and each way a block fails a
 * reader is found on its own line.
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { codeFences, compileFences, withoutContexts } from './docs-code.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// Under the repository, where the planted typings find Angular's.
mkdirSync(join(root, 'test-results'), { recursive: true });
const folder = mkdtempSync(join(root, 'test-results', 'docs-code-'));
after(() => rmSync(folder, { recursive: true, force: true }));

const typings = join(folder, 'kit.d.ts');
writeFileSync(
  typings,
  `import * as i0 from '@angular/core';
export interface PlantedTab { readonly id: string; readonly label: string; }
export declare class PlantedTabs {
  readonly tabs: i0.InputSignal<readonly PlantedTab[]>;
  static ɵfac: i0.ɵɵFactoryDeclaration<PlantedTabs, never>;
  static ɵcmp: i0.ɵɵComponentDeclaration<PlantedTabs, "planted-tabs", never, {
    "tabs": { "alias": "tabs"; "required": true; "isSignal": true; };
  }, {}, never, never, true, never>;
}
`,
);

const FENCE = '```';
const page = (path, ...lines) => ({ path, text: lines.join('\n') });
const PAGES = [
  page(
    'whole.md',
    `${FENCE}ts title="src/app/page.ts"`,
    "import { Component } from '@angular/core';",
    "import { PlantedTabs, type PlantedTab } from '@planted/kit';",
    '',
    "@Component({ selector: 'app-page', imports: [PlantedTabs], template: '<planted-tabs [tabs]=\"tabs\" />' })",
    'export class Page {',
    "  protected readonly tabs: PlantedTab[] = [{ id: 'one', label: 'One' }];",
    '}',
    FENCE,
  ),
  page('undeclared.md', 'Words.', `${FENCE}ts`, 'const first = 1;', 'save(first);', FENCE),
  page(
    'around.md',
    '<!-- code',
    'class Page {',
    '  private readonly kept: number[] = [];',
    '  // the code',
    '}',
    '-->',
    '',
    `${FENCE}ts`,
    'keep(n: number) {',
    '  this.kept.push(n);',
    '}',
    FENCE,
  ),
  page('wrong-type.md', '<!-- code', 'declare const label: string;', '-->', `${FENCE}ts`, 'const n: number = label;', FENCE),
  page('itself.md', `${FENCE}html`, '<p>Tabs</p>', '<planted-tabs #tabs [tabs]="tabs" />', FENCE),
  page('missing-input.md', `${FENCE}html`, '<planted-tabs />', FENCE),
  page('misspelled.md', `${FENCE}html`, '<planted-tab />', FENCE),
  page(
    'member.md',
    '<!-- code',
    "import type { PlantedTab } from '@planted/kit';",
    'readonly rows: PlantedTab[] = [];',
    '-->',
    `${FENCE}html`,
    '<planted-tabs [tabs]="rows" />',
    FENCE,
  ),
  page(
    'module.md',
    '<!-- code',
    "// in './tabs'",
    "import type { PlantedTab } from '@planted/kit';",
    'export declare const TABS: PlantedTab[];',
    "// in 'late-package'",
    'export declare const late: string;',
    '-->',
    `${FENCE}ts`,
    "import { late } from 'late-package';",
    "import { TABS } from './tabs';",
    'const words: string = TABS[0].label + late;',
    'const wrong: number = TABS[0].label;',
    FENCE,
  ),
  page(
    'folder-above.md',
    '<!-- code',
    "// in '../src/menu'",
    'export declare const MENU: string[];',
    '-->',
    `${FENCE}ts`,
    "import { MENU } from '../src/menu';",
    'const first: string = MENU[0];',
    'const wrong: number = MENU[0];',
    FENCE,
  ),
  page('no-member.md', `${FENCE}html`, '<planted-tabs [tabs]="rows" />', FENCE),
  page('other.md', `${FENCE}sh`, 'npm install', FENCE),
];

describe("the pages' code", () => {
  it('refuses each block that does not compile, on its line of its page, and passes the rest', () => {
    const fences = PAGES.flatMap((each) => codeFences(each).fences);
    assert.equal(fences.length, 11, 'every ts and html fence, and no other');
    const found = compileFences(fences, { root, entries: { '@planted/kit': typings }, parts: [['@planted/kit', ['PlantedTabs']]] });
    const at = Object.fromEntries(found.map(({ path, line, message }) => [`${path}:${line}`, message]));
    assert.deepEqual(Object.keys(at).sort(), [
      'folder-above.md:8',
      'itself.md:3',
      'missing-input.md:2',
      'misspelled.md:2',
      'module.md:12',
      'no-member.md:2',
      'undeclared.md:4',
      'wrong-type.md:5',
    ]);
    assert.match(at['undeclared.md:4'], /Cannot find name 'save'/);
    assert.match(at['itself.md:3'], /PlantedTabs/);
    assert.match(at['missing-input.md:2'], /Required input 'tabs'/);
  });

  it('names a context no fence stands under, and leaves every context out of the package', () => {
    const lost = page('lost.md', 'Words.', '<!-- code', 'const a = 1;', '-->', '', 'More words.');
    assert.deepEqual(codeFences(lost).stray, [{ path: 'lost.md', line: 2 }]);
    const [, , around] = PAGES;
    assert.deepEqual(codeFences(around).stray, []);
    assert.equal(withoutContexts(around.text), around.text.slice(around.text.indexOf(`${FENCE}ts`)));
  });
});
