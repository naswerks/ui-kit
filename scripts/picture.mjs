#!/usr/bin/env node
/**
 * Takes the picture at the head of the README: the demo's invoices page, its select open, two rows picked.
 *
 *   node scripts/picture.mjs [file]     (default .github/kit.png)
 *
 * It builds the demo first, serves it on its own port and shoots with Playwright's Chromium, at twice the size for a sharp screen.
 */
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTool } from './cli.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(process.argv[2] ?? join(root, '.github/kit.png'));

const built = runTool('ng', ['build', 'demo'], { cwd: root, stdio: 'inherit' });
if (built.status !== 0) {
  console.error('picture: the demo did not build');
  process.exit(1);
}

const { chromium } = await import('@playwright/test');
const { serve } = await import('../e2e/serve.mjs');
const PORT = 4721;

const server = await serve(join(root, 'dist/demo/browser'), PORT);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1480, height: 580 }, deviceScaleFactor: 2 });
  await page.goto(`http://localhost:${PORT}/picture`);
  const picture = page.locator('[data-demo-part=picture]');
  await picture.getByText('Corner Garage').waitFor();
  for (const customer of ['Oak Street Books', 'Corner Garage']) await picture.getByRole('checkbox', { name: `Pick ${customer}` }).check();
  await picture.getByRole('combobox').click();
  await page.mouse.move(0, 0);
  await page.keyboard.press('ArrowDown');
  await picture.screenshot({ path: out, animations: 'disabled' });
  console.log(`picture: wrote ${out}`);
} finally {
  await browser.close();
  server.close();
}
