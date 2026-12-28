#!/usr/bin/env node
/**
 * Shoots the demo for the evidence: every part page under light, dark and the stress theme at 1440 and 390 wide; then, on a
 * phone (390) under light and stress, each picker open, the modal band and the page header.
 *
 *   node scripts/shots.mjs [--out <folder>]     (default test-results/shots)
 *
 * It builds the demo first, serves it on its own port and shoots with Playwright's Chromium.
 */
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTool } from './cli.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const at = args.indexOf('--out');
const out = resolve(at >= 0 ? args[at + 1] : join(root, 'test-results/shots'));
process.env.E2E_PORT_BASE ??= '4721';

const built = runTool('ng', ['build', 'demo'], { cwd: root, stdio: 'inherit' });
if (built.status !== 0) {
  console.error('shots: the demo did not build');
  process.exit(1);
}

const { chromium } = await import('@playwright/test');
const { serve } = await import('../e2e/serve.mjs');
const { PARTS, PORTS, THEMES, openPart, openPopup } = await import('../e2e/lane.mjs');

const WIDTHS = [1440, 390];
const PHONE_THEMES = ['light', 'stress'];
const PICKERS = ['select', 'multi-select', 'combobox', 'menu', 'popover'];
const PHONE_PARTS = ['modal-band', 'page-header'];

const server = await serve(join(root, 'dist/demo/browser'), PORTS.demo);
const browser = await chromium.launch();
const folder = (...names) => {
  const path = join(out, ...names);
  mkdirSync(path, { recursive: true });
  return path;
};
try {
  for (const width of WIDTHS) {
    const page = await browser.newPage({ viewport: { width, height: width > 600 ? 900 : 844 } });
    for (const theme of THEMES) {
      for (const part of PARTS) {
        await openPart(page, part, theme);
        await page.screenshot({ path: join(folder(String(width), theme), `${part}.png`), fullPage: true, animations: 'disabled' });
      }
    }
    await page.close();
  }

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  for (const theme of PHONE_THEMES) {
    const into = folder('390', theme, 'phone');
    for (const part of PICKERS) {
      await openPart(phone, part, theme);
      const examples = phone.locator('[data-example]');
      for (let i = 0; i < (await examples.count()); i++) {
        const id = await examples.nth(i).getAttribute('data-example');
        await openPart(phone, part, theme);
        const opener = phone.locator(`[data-example="${id}"] [data-example-stage] [aria-haspopup]`).first();
        await opener.scrollIntoViewIfNeeded();
        await openPopup(phone, opener);
        await phone.screenshot({ path: join(into, `${id}-open.png`), animations: 'disabled' });
      }
    }
    for (const part of PHONE_PARTS) {
      await openPart(phone, part, theme);
      const examples = phone.locator('[data-example]');
      for (let i = 0; i < (await examples.count()); i++) {
        const section = examples.nth(i);
        const id = await section.getAttribute('data-example');
        await section.screenshot({ path: join(into, `${id}.png`), animations: 'disabled' });
      }
    }
  }
  await phone.close();
} finally {
  await browser.close();
  server.close();
}

const count = (path) =>
  readdirSync(path).reduce(
    (n, name) => (statSync(join(path, name)).isDirectory() ? n + count(join(path, name)) : n + (name.endsWith('.png') ? 1 : 0)),
    0,
  );
console.log(`shots: ${count(out)} shots in ${out}`);
