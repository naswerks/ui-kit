/**
 * The lint's house rules, each on a planted component it must refuse: `standalone: true` written out, a template inline, an
 * input that is not readonly. The tree itself is linted by `npm run lint`.
 *
 *   node --test "scripts/pins/*.test.mjs"
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import { root } from './laws.mjs';

const eslint = new ESLint({ cwd: root });
const PLANTED = 'projects/ui-kit/planted/src/planted.ts';

/** The rules a source breaks, linted as if it sat at a library path. */
async function rulesBroken(source) {
  const [result] = await eslint.lintText(source, { filePath: `${root}/${PLANTED}` });
  return [...new Set(result.messages.map((m) => m.ruleId))].sort();
}

const COMPONENT = (decorator, body) =>
  `import { ChangeDetectionStrategy, Component, input } from '@angular/core';\n\n@Component({\n  selector: 'nas-planted',\n${decorator}  changeDetection: ChangeDetectionStrategy.OnPush,\n})\nexport class NasPlanted {\n${body}}\n`;

test('a part written to the house rules lints clean', async () => {
  assert.deepEqual(
    await rulesBroken(COMPONENT("  templateUrl: './planted.html',\n", "  /** A label. */\n  readonly label = input('');\n")),
    [],
  );
});

test('standalone: true written out is refused', async () => {
  assert.ok(
    (await rulesBroken(COMPONENT("  standalone: true,\n  templateUrl: './planted.html',\n", "  readonly label = input('');\n"))).includes(
      'no-restricted-syntax',
    ),
  );
});

test('a template written inline is refused', async () => {
  assert.ok(
    (await rulesBroken(COMPONENT("  template: '<p>planted</p>',\n", "  readonly label = input('');\n"))).includes(
      '@angular-eslint/component-max-inline-declarations',
    ),
  );
});

test('an input that is not readonly is refused', async () => {
  assert.ok(
    (await rulesBroken(COMPONENT("  templateUrl: './planted.html',\n", "  label = input('');\n"))).includes(
      '@angular-eslint/prefer-signals',
    ),
  );
});
