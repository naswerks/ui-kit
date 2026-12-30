/**
 * The browser lane, over the demo's build and the consumer smoke's four host builds, each on its own static server. Its lanes are
 * the projects below, so `--shard` divides them all:
 *
 * - chromium: every script but the touch ones;
 * - firefox and webkit: the scripts that press keys and move focus. A test tagged `@once` (axe or contrast over every theme, a walk
 *   of every page, a shot) reads the same in any browser, so it runs in Chromium alone;
 * - touch: the touch scripts, on a phone's screen with a finger for a pointer.
 *
 * Run it through `node scripts/browser.mjs [--out <folder>]`, which builds what it serves first.
 */
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { OUT, PORTS } from './e2e/lane.mjs';

const server = (folder, port) => ({
  command: `node e2e/serve.mjs ${folder} ${port}`,
  url: `http://127.0.0.1:${port}/`,
  reuseExistingServer: false,
  timeout: 30_000,
});

const desk = { viewport: { width: 1440, height: 900 } };
/** The scripts a browser's own focus, keys and top layer can answer differently. */
const EVERY_BROWSER = [
  'floating.spec.mjs',
  'keyboard-rows.spec.mjs',
  'dialog-scripts.spec.mjs',
  'composite-scripts.spec.mjs',
  'table-scripts.spec.mjs',
  'table-anywhere.spec.mjs',
  'table-features.spec.mjs',
  'pickers.spec.mjs',
  'fields.spec.mjs',
  'calendar.spec.mjs',
];
const ONCE = /@once/;

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.mjs',
  outputDir: join(OUT, 'playwright'),
  timeout: 120_000,
  fullyParallel: true,
  // The default leaves half a machine's processors idle; a CI runner has two and nothing else to do.
  workers: process.env.CI ? '100%' : undefined,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list']],
  // An act that waits longer than this waits for something that will not come.
  use: { trace: 'retain-on-failure', actionTimeout: 15_000 },
  projects: [
    { name: 'chromium', testIgnore: 'touch.spec.mjs', use: { ...devices['Desktop Chrome'], ...desk } },
    { name: 'firefox', testMatch: EVERY_BROWSER, grepInvert: ONCE, use: { ...devices['Desktop Firefox'], ...desk } },
    { name: 'webkit', testMatch: EVERY_BROWSER, grepInvert: ONCE, use: { ...devices['Desktop Safari'], ...desk } },
    { name: 'touch', testMatch: 'touch.spec.mjs', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
  webServer: [
    server('dist/demo/browser', PORTS.demo),
    server('consumer/dist/consumer/browser', PORTS.consumer),
    server('consumer/dist/consumer-zone/browser', PORTS.zone),
    server('consumer/dist/consumer-ngxs/browser', PORTS.ngxs),
    server('consumer/dist/consumer-examples/browser', PORTS.examples),
  ],
});
