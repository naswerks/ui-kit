#!/usr/bin/env node
/**
 * Writes what a screen reader is given, to be read by hand before a release: for each part's page, its Accessibility section, then
 * the accessibility tree of each of the page's examples as Chromium builds it, at rest and with each popup open. Reading the two
 * side by side shows a claim the tree does not keep, and a name or a role the page never mentions.
 *
 *   node scripts/a11y-tree.mjs [--out <folder>] [--pages select,tree]     (default test-results/a11y-tree, every page)
 *
 * It builds the demo first, serves it on its own port, and exits 1 when an example drew nothing or a page raised an error.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTool } from './cli.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const option = (name) => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? process.argv[at + 1] : undefined;
};
const out = resolve(option('out') ?? join(root, 'test-results/a11y-tree'));
const only = option('pages')?.split(',');
process.env.E2E_PORT_BASE ??= '4731';

if (!existsSync(join(root, 'dist/ui-kit/examples-manifest.json'))) {
  console.error('a11y-tree: no built package at dist/ui-kit; run npm run build first');
  process.exit(2);
}
if (runTool('ng', ['build', 'demo'], { cwd: root, stdio: 'inherit' }).status !== 0) {
  console.error('a11y-tree: the demo did not build');
  process.exit(1);
}

const { chromium } = await import('@playwright/test');
const { serve } = await import('../e2e/serve.mjs');
const { OPENERS, PORTS, closePopup, collectErrors, openPart, openPopup } = await import('../e2e/lane.mjs');

const manifest = JSON.parse(readFileSync(join(root, 'dist/ui-kit/examples-manifest.json'), 'utf8'));
const partOf = new Map(manifest.examples.map((example) => [example.id, example.part]));

/** Each part's page: its name, what it says about assistive technology, and its examples in order. */
const pages = readdirSync(join(root, 'docs/components'), { recursive: true })
  .filter((name) => name.endsWith('.md'))
  .map((name) => {
    const text = readFileSync(join(root, 'docs/components', name), 'utf8').replace(/\r/g, '');
    return {
      name: basename(name, '.md'),
      says: /^## Accessibility\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(text)?.[1].trim(),
      examples: [...text.matchAll(/^```example\n([\s\S]*?)^```/gm)].map((m) => m[1].trim()),
    };
  })
  .filter(({ name, says, examples }) => says && examples.length > 0 && (!only || only.includes(name)));
if (pages.length === 0) {
  console.error('a11y-tree: no page to read');
  process.exit(2);
}

mkdirSync(out, { recursive: true });
const server = await serve(join(root, 'dist/demo/browser'), PORTS.demo);
const browser = await chromium.launch();
const problems = [];
let trees = 0;
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = collectErrors(page);
  for (const { name, says, examples } of pages) {
    const lines = [`# ${name}`, '', says, ''];
    for (const id of examples) {
      await openPart(page, partOf.get(id));
      const stage = page.locator(`[data-example="${id}"] [data-example-stage]`);
      const tree = (await stage.count()) ? await stage.ariaSnapshot() : '';
      if (!tree.trim()) problems.push(`${name}: the example ${id} gives a screen reader nothing`);
      lines.push(`## ${id}`, '', tree || '(nothing)', '');
      trees += 1;
      const openers = stage.locator(OPENERS);
      // The openers an example has at rest. An open menu's items match too, and they belong to the popup that is being read.
      const atRest = await openers.count();
      for (let i = 0; i < atRest; i += 1) {
        const opener = openers.nth(i);
        const isDialog = await opener.evaluate((element) => element.localName === 'dialog');
        if (!isDialog && !(await opener.isVisible())) continue;
        const what = await openPopup(page, opener);
        // A popup may be drawn outside its example, in a layer beside the demo's own root.
        const read = [stage, ...(await page.locator('body > :not(demo-root, script)').all())];
        const open = (await Promise.all(read.map((place) => place.ariaSnapshot()))).filter((text) => text.trim());
        lines.push(`### ${id}, ${what} open (${i + 1})`, '', ...open, '');
        await closePopup(page, opener);
      }
    }
    if (errors.length) problems.push(...errors.splice(0).map((error) => `${name}: ${error}`));
    writeFileSync(join(out, `${name}.txt`), lines.join('\n'));
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`a11y-tree: ${trees} examples of ${pages.length} pages written to ${out}`);
for (const problem of problems) console.error(`  ${problem}`);
process.exit(problems.length ? 1 : 0);
