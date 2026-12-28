/**
 * The publish gate's decisions, each on planted files: what it refuses beside the same facts one step from passing.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  exampleFences,
  floorFindings,
  indexFindings,
  missingMaps,
  skillFindings,
  undeclaredImports,
  unpairedPages,
} from './publish-rules.mjs';

const MANIFEST = { name: '@planted/kit', peerDependencies: { '@angular/core': '^22.0.0' }, dependencies: { tslib: '^2.0.0' } };

describe('the publish gate', () => {
  it('refuses an import of a package the manifest does not declare, in a module or in its typings; declared, it passes', () => {
    const files = [
      {
        path: 'fesm2022/kit.mjs',
        text: "import { __decorate } from 'tslib';\nimport { signal } from '@angular/core';\nimport { of } from 'rxjs';\nimport { NasA } from '@planted/kit/a';",
      },
      {
        path: 'types/kit.d.ts',
        text: 'export declare const a: import("@angular/router").Router;\nexport * from "@angular/core/rxjs-interop";',
      },
      { path: 'fesm2022/late.mjs', text: "const load = () => import('late-package/entry');\n// import 'only-a-comment';" },
    ];
    assert.deepEqual(undeclaredImports(files, MANIFEST), [
      'rxjs is imported by fesm2022/kit.mjs and is no peer and no dependency',
      '@angular/router is imported by types/kit.d.ts and is no peer and no dependency',
      'late-package is imported by fesm2022/late.mjs and is no peer and no dependency',
    ]);
    const peers = { ...MANIFEST.peerDependencies, rxjs: '^7.0.0', '@angular/router': '^22.0.0', 'late-package': '^1.0.0' };
    assert.deepEqual(undeclaredImports(files, { ...MANIFEST, peerDependencies: peers }), []);
  });

  it('refuses a module that names a source map the tarball lacks; shipped, it passes', () => {
    const files = [{ path: 'fesm2022/kit.mjs', text: 'export {};\n//# sourceMappingURL=kit.mjs.map\n' }];
    assert.deepEqual(missingMaps(files, ['fesm2022/kit.mjs']), ['fesm2022/kit.mjs names kit.mjs.map, which is not in the tarball']);
    assert.deepEqual(missingMaps(files, ['fesm2022/kit.mjs', 'fesm2022/kit.mjs.map']), []);
  });

  it('takes a floor at the built version, and a lower one only when the smoke passed on that very version', () => {
    const built = { daisyui: '5.8.3' };
    assert.deepEqual(floorFindings({ daisyui: '^5.8.3' }, built, {}), []);
    assert.match(floorFindings({ daisyui: '^5.6.0' }, built, {})[0], /the smoke has not passed on it/);
    assert.match(floorFindings({ daisyui: '^5.6.0' }, built, { daisyui: '5.7.0' })[0], /the smoke has not passed on it/);
    assert.deepEqual(floorFindings({ daisyui: '^5.6.0' }, built, { daisyui: '5.6.0' }), []);
  });

  it('refuses a floor above the built version, a range with no floor, and a peer nothing here is built on', () => {
    assert.match(floorFindings({ daisyui: '^5.10.0' }, { daisyui: '5.8.3' }, { daisyui: '5.10.0' })[0], /above 5\.8\.3/);
    assert.match(floorFindings({ daisyui: '>=5' }, { daisyui: '5.8.3' }, {})[0], /write its floor as/);
    assert.match(floorFindings({ other: '^1.0.0' }, {}, {})[0], /nothing here is built on it/);
  });
});

describe('the publish gate, over what a coding agent reads', () => {
  const PACKED = [
    'package.json',
    'pages/guide/groups.yaml',
    'pages/guide/start/install.md',
    'pages/components/forms/select.md',
    'docs/guide/start/install.md',
    'docs/components/forms/select.md',
    'docs/llms.txt',
    'skills/planted/SKILL.md',
  ];
  const INDEX = [
    '# Planted kit',
    '',
    '> Planted components.',
    '',
    'A daisyUI class is documented at https://daisyui.com/components/. See [daisyUI](https://daisyui.com).',
    '',
    '## Get started',
    '',
    '- [Installation](guide/start/install.md): Add the kit.',
    '',
    '## Forms',
    '',
    '- [Select](components/forms/select.md): Lets users pick one option.',
    '',
  ].join('\n');

  it('refuses a page with no finished page, and a finished page of no page; paired, they pass', () => {
    assert.deepEqual(unpairedPages(PACKED), []);
    assert.deepEqual(unpairedPages([...PACKED, 'pages/components/forms/input.md']), [
      'pages/components/forms/input.md has no finished page in docs/',
    ]);
    assert.deepEqual(unpairedPages([...PACKED, 'docs/components/forms/input.md']), [
      'docs/components/forms/input.md is the finished page of no page in pages/',
    ]);
  });

  it('refuses a finished page that names an example by its id; with the code in its place, it passes', () => {
    const page = (body) => [{ path: 'docs/components/forms/select.md', text: `# Select\n\n${body}\n` }];
    assert.deepEqual(exampleFences(page('```example\nselect-field\n```')), [
      "docs/components/forms/select.md holds an example fence in place of the example's code",
    ]);
    assert.deepEqual(exampleFences(page('```html\n<nas-select />\n```')), []);
  });

  it('refuses an index whose link leads to no file of the tarball; with the file sent, it passes', () => {
    assert.deepEqual(indexFindings(INDEX, PACKED), []);
    assert.deepEqual(
      indexFindings(
        INDEX,
        PACKED.filter((path) => path !== 'docs/components/forms/select.md'),
      ),
      ['docs/llms.txt links components/forms/select.md, which is not in the tarball'],
    );
  });

  it('refuses an index with no line for a finished page, with no title, or with no summary', () => {
    assert.deepEqual(indexFindings(INDEX.replace(/^- \[Select\].*\n/m, ''), PACKED), [
      'docs/llms.txt has no line for docs/components/forms/select.md',
    ]);
    assert.deepEqual(indexFindings(INDEX.replace('# Planted kit', 'Planted kit'), PACKED), ['docs/llms.txt does not open with a title']);
    assert.deepEqual(indexFindings(INDEX.replace('> Planted components.', 'Planted components.'), PACKED), [
      'docs/llms.txt has no summary line',
    ]);
  });

  const SKILL = [
    '---',
    'name: planted',
    'description: Use it to write UI with the planted kit.',
    '---',
    '',
    'Read `node_modules/@planted/kit/docs/llms.txt` first. The pages are in `node_modules/@planted/kit/docs/`.',
    '',
    '| I need | Use | Page |',
    '| --- | --- | --- |',
    '| Select | `PlantedSelect` from `@planted/kit/forms/select`, a `NasSelect` | `components/forms/select.md` |',
    '',
  ].join('\n');
  const GIVEN = {
    packed: PACKED,
    manifest: { name: '@planted/kit', exports: { '.': {}, './forms/select': {} } },
    typings: [{ path: 'types/select.d.ts', text: 'export declare class NasSelect {}' }],
  };
  const skill = (from, to, given = GIVEN) => skillFindings('skills/planted/SKILL.md', SKILL.replace(from, to), given);

  it('takes a skill named for its folder that names only what the package holds', () => {
    assert.deepEqual(skill('', ''), []);
  });

  it('refuses a skill named apart from its folder, with no description, or with one past 1,024 characters', () => {
    assert.deepEqual(skill('name: planted', 'name: kit'), ['skills/planted/SKILL.md is named kit, and its folder planted']);
    assert.deepEqual(skill('description: Use it to write UI with the planted kit.', 'license: MIT'), [
      'skills/planted/SKILL.md has no description',
    ]);
    assert.match(skill('Use it to write UI', 'Use it '.repeat(150))[0], /a description of \d+ characters, past 1,024/);
  });

  it('refuses a skill that names a page, a file, an import path or a part the package does not hold', () => {
    assert.deepEqual(skill('components/forms/select.md', 'components/forms/input.md'), [
      'skills/planted/SKILL.md names the page components/forms/input.md, which is not in docs/',
    ]);
    assert.deepEqual(skill('docs/llms.txt', 'docs/index.txt'), [
      'skills/planted/SKILL.md names node_modules/@planted/kit/docs/index.txt, which is not in the tarball',
    ]);
    assert.deepEqual(skill('@planted/kit/forms/select', '@planted/kit/forms/picker'), [
      'skills/planted/SKILL.md names @planted/kit/forms/picker, which is no entry of the package',
    ]);
    assert.deepEqual(skill('NasSelect', 'NasPicker'), ['skills/planted/SKILL.md names NasPicker, which the package does not declare']);
  });

  it('refuses a skill past 500 lines', () => {
    assert.match(skill('Read ', `${'A line.\n'.repeat(500)}Read `)[0], /has \d+ lines, past 500/);
  });
});
