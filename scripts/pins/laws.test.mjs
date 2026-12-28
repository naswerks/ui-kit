/**
 * The kit's laws, each run twice: over the repository, where it finds nothing, and over a planted breach, which it must find. A
 * law that finds nothing in either place is broken, and the second test says so.
 *
 *   node --test scripts/pins/
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as laws from './laws.mjs';

const tree = laws.repositoryFiles();
const lib = 'projects/ui-kit/planted/src/planted';
const half = (a, b) => a + b;

/** Each law, and the files of a breach it must find (at least `finds` violations). */
const CASES = [
  {
    law: 'strayMarks',
    what: 'no tracking id and no emoji, in any file',
    planted: [{ path: 'docs/guide/planted.md', text: `The select, ${half('AB-', '12')}, ${String.fromCodePoint(0x1f600)}.` }],
    finds: 2,
  },
  {
    law: 'historyInComments',
    what: "a comment, a test's name and a page state what the code does, never its history",
    planted: [
      { path: `${lib}.ts`, text: `/** Renamed from the panel on 2026-01-02. */\nexport const a = 1; // see #123\n` },
      { path: `${lib}.spec.ts`, text: "it('the list, formerly a panel, keeps focus', () => {});" },
      { path: 'docs/guide/planted.md', text: 'The select was previously a native element.' },
    ],
    finds: 4,
  },
  {
    law: 'literalColors',
    what: 'every color is a theme variable, never a literal',
    planted: [
      { path: `${lib}.css`, text: '.a { color: #ff0000; background: oklch(0.5 0.1 200); }' },
      { path: `${lib}.html`, text: '<div class="bg-[#123456]" style="color: rgb(1 2 3)"></div>' },
    ],
    finds: 4,
  },
  {
    law: 'componentCss',
    what: 'a part carries no component CSS; its look is classes and the shipped sheets',
    planted: [{ path: `${lib}.ts`, text: "@Component({ selector: 'nas-a', styles: ['a { color: red }'] })\nexport class A {}" }],
    finds: 1,
  },
  {
    law: 'engineImports',
    what: 'the CDK and @angular/aria are imported by the engine entries alone',
    planted: [
      { path: `${lib}.ts`, text: "import { Overlay } from '@angular/cdk/overlay';\nimport { NasSelect } from '@naswerks/ui-kit/forms';" },
      { path: 'projects/ui-kit/testing/src/planted.ts', text: "import { Listbox } from '@angular/aria/listbox';" },
      {
        path: 'projects/ui-kit/table/source/src/planted.ts',
        text: "import { ScrollingModule } from '@angular/cdk/scrolling';\nimport { NasContextMenu } from '@naswerks/ui-kit/forms/menu';",
      },
    ],
    finds: 5,
  },
  {
    law: 'treeImports',
    what: 'the tree imports neither the CDK nor @angular/aria',
    planted: [
      {
        path: 'projects/ui-kit/lists/tree/src/planted.ts',
        text: "import { CdkDrag } from '@angular/cdk/drag-drop';\nimport { Tree } from '@angular/aria/tree';",
      },
    ],
    finds: 2,
  },
  {
    law: 'mainEntryImports',
    what: 'a part imports from the entry that holds a name, never from the main entry, which names every part',
    planted: [{ path: `${lib}.ts`, text: "import { NasTooltip } from '@naswerks/ui-kit';" }],
    finds: 1,
  },
  {
    law: 'specCensus',
    what: 'every component and directive an entry exports is named by a spec',
    planted: [
      {
        path: 'projects/ui-kit/planted/src/planted-part.ts',
        text: "@Component({ selector: 'nas-planted' })\nexport class NasPlanted {}",
      },
      { path: 'projects/ui-kit/planted/src/public-api.ts', text: "export { NasPlanted } from './planted-part';" },
    ],
    finds: 1,
  },
  {
    law: 'engineEntryImportsAngular',
    what: 'the engine entry imports nothing of Angular',
    planted: [{ path: 'projects/ui-kit/engine/src/planted.ts', text: "import { signal } from '@angular/core';" }],
    finds: 1,
  },
  {
    law: 'shellSpawns',
    what: "a script runs a tool as Node with the tool's own entry, never through a shell",
    planted: [
      {
        path: 'scripts/planted.mjs',
        text: `import { spawnSync } from 'node:${half('child_', 'process')}';\nspawnSync('npx', ['ng', 'build'], { shell: true });`,
      },
    ],
    finds: 2,
  },
  {
    law: 'ngxsImports',
    what: 'NGXS, an optional peer, is imported by the NGXS entry alone',
    planted: [
      { path: 'projects/ui-kit/shell/src/planted.ts', text: "import { Store } from '@ngxs/store';" },
      { path: 'projects/ui-kit/theme/src/planted.spec.ts', text: "const s = await import('@ngxs/store');" },
    ],
    finds: 2,
  },
  {
    law: 'bareGlobals',
    what: 'no bare browser global outside the testing entry, so the kit renders on a server',
    planted: [{ path: `${lib}.ts`, text: 'export const width = () => window.innerWidth + document.body.clientWidth;' }],
    finds: 2,
  },
  {
    law: 'outputNames',
    what: "no output shares a DOM event's name",
    planted: [
      {
        path: `${lib}.ts`,
        text: "export class A {\n  readonly change = output<string>();\n  readonly picked = output<string>({ alias: 'click' });\n  readonly input = model<string>('');\n}",
      },
    ],
    finds: 2,
  },
  {
    law: 'motion',
    what: 'every transition, animation and smooth scroll stops under reduced motion',
    planted: [
      { path: `${lib}.ts`, text: "export const LOOK = 'transition-opacity duration-150';\nexport const SPIN = 'animate-pulse';" },
      { path: `${lib}.css`, text: '.a { transition: opacity 150ms; }' },
      { path: `${lib}-scroll.ts`, text: "export const glide = (row: HTMLElement) => row.scrollBy({ left: 80, behavior: 'smooth' });" },
    ],
    finds: 4,
  },
  {
    law: 'ariaIdLists',
    what: 'an id list (describedby, labelledby, controls) is added to, never written whole',
    planted: [
      { path: `${lib}.html`, text: '<input [attr.aria-describedby]="ids()" />' },
      { path: `${lib}.ts`, text: "element.setAttribute('aria-controls', id);" },
    ],
    finds: 2,
  },
  {
    law: 'physicalDirection',
    what: 'direction is logical (start and end), never left and right',
    planted: [{ path: `${lib}.html`, text: '<div class="ml-2 pr-4 text-left rounded-l-box"></div>' }],
    finds: 4,
  },
  {
    law: 'buttonTypes',
    what: 'every button says its type',
    planted: [{ path: `${lib}.html`, text: '<button class="btn" (click)="go()">Go</button>' }],
    finds: 1,
  },
  {
    law: 'headingRoles',
    what: 'a heading is a heading element, never a role',
    planted: [{ path: `${lib}.html`, text: '<div role="heading" aria-level="2">Title</div>' }],
    finds: 1,
  },
  {
    law: 'partBoxes',
    what: 'a part sets no outer margin, and a part that draws a block has a block host',
    planted: [
      {
        path: `${lib}.ts`,
        text: "@Component({\n  selector: 'nas-planted',\n  templateUrl: './planted.html',\n})\nexport class NasPlanted {}",
      },
      { path: `${lib}.html`, text: '<div class="mt-4 flex">x</div>' },
    ],
    finds: 2,
  },
  {
    law: 'members',
    what: 'no public writable signal',
    planted: [
      { path: `${lib}.ts`, text: 'export class A {\n  readonly open = signal(false);\n  protected readonly shut = signal(true);\n}' },
    ],
    finds: 1,
  },
  {
    law: 'templateMembers',
    what: 'a member the template reads is protected; a public member is documented',
    planted: [
      {
        path: `${lib}.ts`,
        text: "@Component({ selector: 'nas-a', templateUrl: './a.html' })\nexport class A {\n  readonly shown = computed(() => true);\n  /** Opens it. */\n  open(): void {}\n}",
      },
    ],
    finds: 1,
  },
  {
    law: 'roleText',
    what: "small text in a role's color reads the role's ink, never Tailwind's own text-{role}",
    planted: [
      { path: `${lib}.html`, text: '<dt class="font-medium text-primary">Owner</dt><a class="hover:text-error">x</a>' },
      { path: `${lib}.ts`, text: "const FIGURE = 'text-success/80';" },
    ],
    finds: 3,
  },
  {
    law: 'namedForms',
    what: "an example's signal form is named, so its golden does not depend on the forms made before it",
    planted: [
      {
        path: 'projects/ui-kit/examples/src/components/planted.ts',
        text: "import { form, required } from '@angular/forms/signals';\nconst a = form(model, (p) => required(p.x));\nconst b = form(model, (p) => required(p.x), { name: 'b' });\n",
      },
    ],
    finds: 1,
  },
  {
    law: 'posterMarkup',
    what: 'a poster drawn from markup is what a page may draw with script off',
    planted: [
      {
        path: laws.EXAMPLES_FILE,
        text: [
          "const MARKUP = { kind: 'markup' } as const;",
          'export const NAS_EXAMPLES = [',
          "  { id: 'part', examples: [",
          "    { id: 'part-a', name: 'a', poster: MARKUP, source: '' },",
          "    { id: 'part-b', name: 'b', poster: { kind: 'rest', example: 'part-c' }, source: '' },",
          "    { id: 'part-d', name: 'd', poster: { kind: 'frame', height: 'tall' }, source: '' },",
          '  ] },',
          '];',
        ].join('\n'),
      },
      {
        path: 'goldens/examples/part-a.html',
        text: '<div style="height: 4px" id="other-1"><a href="/teams">Teams</a><button onclick="go()">Go</button><script>go()</script></div>',
      },
    ],
    finds: 7,
  },
  {
    law: 'valueAccessors',
    what: 'a value control is a FormValueControl and never a ControlValueAccessor',
    planted: [{ path: `${lib}.ts`, text: 'providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: A, multi: true }]' }],
    finds: 1,
  },
  {
    law: 'fakeClocks',
    what: 'a spec under a fake clock leaves it with no animation frame pending',
    planted: [{ path: `${lib}.spec.ts`, text: 'beforeEach(() => vi.useFakeTimers());\nafterEach(() => vi.useRealTimers());' }],
    finds: 1,
  },
  {
    law: 'variables',
    what: "every var() is daisyUI's, the kit's own with a fallback, or one the required sheet defines",
    planted: [{ path: `${lib}.css`, text: '.a { color: var(--made-up-color); border-color: var(--kit-own, var(--color-base-300)); }' }],
    finds: 1,
  },
];

for (const { law, what, planted, finds } of CASES) {
  test(`${law}: ${what}`, () => {
    assert.deepEqual(laws[law](tree), []);
  });
  test(`${law}: finds a planted breach`, () => {
    const found = laws[law](planted);
    assert.ok(found.length >= finds, `found ${found.length} of ${finds}:\n${found.join('\n')}`);
  });
}

test('the laws read the whole tree: the library, its examples, the docs and the scripts', () => {
  for (const prefix of [
    'projects/ui-kit/src/',
    'projects/ui-kit/forms/',
    'projects/ui-kit/table/',
    'projects/ui-kit/examples/',
    'projects/ui-kit/testing/',
    'projects/ui-kit/engine/',
    'projects/ui-kit/theme/',
    'projects/ui-kit/shell/',
    'projects/ui-kit/ngxs/',
    'projects/ui-kit/first-paint/',
    'docs/guide/',
    'docs/components/',
    'scripts/',
    '.github/',
  ]) {
    assert.ok(
      tree.some((f) => f.path.startsWith(prefix)),
      `nothing read under ${prefix}`,
    );
  }
});
