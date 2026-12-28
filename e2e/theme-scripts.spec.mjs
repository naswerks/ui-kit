/**
 * The theme's named browser scripts: what only a browser computes. The color scheme under a plain theme; a saved scheme that
 * waits under a plain theme; the first-paint file under a policy that allows it by its hash alone; a theme region's own inks and
 * seeds, and its controls' size on a touch screen; a stock theme's role text painted with an ink; and daisyUI's tabs that hold
 * their panels, on a phone.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { DEMO, ROOT, collectErrors, pickTheme, settled } from './lane.mjs';

const ROLES = ['primary', 'secondary', 'accent', 'info', 'success', 'warning', 'error'];

async function openThemes(page, theme) {
  await page.goto(`${DEMO}/themes`);
  await page.locator('[data-demo-themes]').waitFor();
  await pickTheme(page, theme);
  await page.mouse.move(0, 0);
  await settled(page);
}

/** The color a CSS color expression computes to inside an element, read through a probe placed in it. */
function computedIn(page, selector, expression) {
  return page.evaluate(
    ([at, color]) => {
      const probe = document.createElement('span');
      probe.style.color = color;
      document.querySelector(at).append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    },
    [selector, expression],
  );
}

test.describe('on a light system', () => {
  test.use({ colorScheme: 'light' });

  test("the scheme follows a plain theme: under dark, the page and a native date input draw dark; today's rule keeps them light", async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openThemes(page, 'dark');
    const schemes = () =>
      page.evaluate(() => ({
        page: getComputedStyle(document.documentElement).colorScheme,
        date: getComputedStyle(document.querySelector('[data-date-input]')).colorScheme,
      }));
    expect(await schemes()).toEqual({ page: 'dark', date: 'dark' });
    // The control: the scheme rule outside the composition, as this kit's theme was written before, wins over the plain theme's.
    await page.addStyleTag({ content: ':root:not([data-scheme]) { color-scheme: light; }' });
    expect(await schemes()).toEqual({ page: 'light', date: 'light' });
    expect(errors).toEqual([]);
  });

  test('a saved scheme waits under a plain theme and comes back with an engine theme', async ({ page }) => {
    const errors = collectErrors(page);
    await openThemes(page, 'nas-example');
    const menu = page.locator('[data-demo-theme-menu]');
    await menu.locator('[data-part="theme-menu-trigger"]').click();
    await menu.locator('[data-scheme-choice="dark"]').click();
    const scheme = () => page.evaluate(() => document.documentElement.getAttribute('data-scheme'));
    await expect.poll(scheme).toBe('dark');
    await page.keyboard.press('Escape');
    await pickTheme(page, 'light');
    await expect.poll(scheme).toBeNull();
    expect(await page.evaluate(() => localStorage.getItem('nasLayout.scheme'))).toBe('"dark"');
    await pickTheme(page, 'nas-example');
    await expect.poll(scheme).toBe('dark');
    expect(errors).toEqual([]);
  });
});

test.describe('the first-paint file', () => {
  test.use({ colorScheme: 'light' });

  const file = readFileSync(join(ROOT, 'dist/ui-kit/first-paint.js'));
  const hash = `sha256-${createHash('sha256').update(file).digest('base64')}`;
  const styles = join(ROOT, 'dist/ui-kit/styles');
  const ORIGIN = 'http://first-paint.test';

  const DARK = { theme: 'nas-example', scheme: 'dark' };

  /**
   * Serves one page under a policy that allows scripts by this hash alone, the file it loads as given, and the engine's sheets; with
   * what the browser has saved, the attributes the page came with, and the themes its script is told.
   */
  async function servePage(page, script, { saved = DARK, html = '', themes = 'nas-example' } = {}) {
    await page.route(`${ORIGIN}/**`, async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/first-paint.js') return route.fulfill({ contentType: 'text/javascript', body: script });
      if (path.endsWith('.css')) return route.fulfill({ contentType: 'text/css', body: readFileSync(join(styles, path.slice(1))) });
      return route.fulfill({
        contentType: 'text/html',
        headers: { 'content-security-policy': `script-src '${hash}'` },
        body: `<!doctype html><html lang="en" ${html}><head><meta charset="utf-8"><title>First paint</title>
<script src="/first-paint.js" data-themes="${themes}" integrity="${hash}"></script>
<link rel="stylesheet" href="/engine.css"><link rel="stylesheet" href="/example-theme.css">
</head><body><p>The first frame</p></body></html>`,
      });
    });
    // Saved as the theme's state saves it, and the first frame read before it is drawn.
    await page.addInitScript((choice) => {
      localStorage.setItem('nasLayout.theme', JSON.stringify(choice.theme));
      localStorage.setItem('nasLayout.scheme', JSON.stringify(choice.scheme));
      requestAnimationFrame(() => {
        const root = document.documentElement;
        window.firstFrame = {
          theme: root.getAttribute('data-theme'),
          scheme: root.getAttribute('data-scheme'),
          colorScheme: getComputedStyle(root).colorScheme,
        };
      });
    }, saved);
  }

  test('allowed by its hash, it paints a saved dark scheme in the first frame', async ({ page }) => {
    const errors = collectErrors(page);
    await servePage(page, file);
    await page.goto(`${ORIGIN}/`);
    await page.waitForFunction(() => window.firstFrame);
    expect(await page.evaluate(() => window.firstFrame)).toEqual({ theme: 'nas-example', scheme: 'dark', colorScheme: 'dark' });
    expect(errors).toEqual([]);
  });

  for (const [name, sent] of [
    ['the page a server sends for it', { saved: { theme: null, scheme: 'light' }, html: 'data-theme="nas-example" data-scheme="dark"' }],
    ['a page on another theme', { saved: { theme: 'nas-example', scheme: 'light' }, html: 'data-theme="light"' }],
  ]) {
    test(`a theme with Dark alone is dark in the first frame with Light saved: ${name}`, async ({ page }) => {
      await servePage(page, file, { themes: 'nas-example:dark light', ...sent });
      await page.goto(`${ORIGIN}/`);
      await page.waitForFunction(() => window.firstFrame);
      expect(await page.evaluate(() => window.firstFrame)).toEqual({ theme: 'nas-example', scheme: 'dark', colorScheme: 'dark' });
    });
  }

  test('changed by one byte, it is refused, and the first frame is not dark', async ({ page }) => {
    const errors = collectErrors(page);
    await servePage(page, Buffer.concat([file, Buffer.from(' ')]));
    await page.goto(`${ORIGIN}/`);
    await page.waitForFunction(() => window.firstFrame);
    const first = await page.evaluate(() => window.firstFrame);
    expect(first.scheme).toBeNull();
    expect(first.colorScheme).not.toBe('dark');
    expect(errors.join('\n')).toMatch(/integrity|Content Security Policy/i);
  });
});

test('a theme region computes its own ink; with the inks on :root alone, a dark region would take the light page ink', async ({ page }) => {
  const errors = collectErrors(page);
  await openThemes(page, 'light');
  const ink = (selector) => page.locator(selector).evaluate((element) => getComputedStyle(element).color);
  const pageInk = await ink('[data-page-ink]');
  const regionInk = await ink('[data-region="dark"] [data-region-ink]');
  // Dark's ink, as the page computes it under dark.
  await pickTheme(page, 'dark');
  const darkInk = await ink('[data-page-ink]');
  await pickTheme(page, 'light');
  expect(regionInk).toBe(darkInk);
  expect(regionInk).not.toBe(pageInk);
  // The control: an ink defined on :root alone is computed once, under the page's theme, and the region inherits that color.
  await page.addStyleTag({
    content:
      ':root { --root-ink: color-mix(in oklab, var(--color-primary) 25%, var(--color-base-content)); } [data-region-ink] { color: var(--root-ink); }',
  });
  expect(await ink('[data-region="dark"] [data-region-ink]')).toBe(pageInk);
  expect(errors).toEqual([]);
});

test("a region takes no seed of the page's theme: on a page whose theme sets every optional one, it paints as it does alone", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const { NAS_EXAMPLE_THEME, NAS_COMPOSED_TOKENS, themeSeedCss } = await import(
    pathToFileURL(join(ROOT, 'dist/ui-kit/fesm2022/naswerks-ui-kit-engine.mjs')).href
  );
  const around = {
    ...NAS_EXAMPLE_THEME,
    id: 'nas-invented-around',
    soft: true,
    ground: { h: 60, c: 0.02 },
    voice: { h: 20, c: 0.1, dl: 0.2, on: 'dark' },
    second: { h: 60, c: 0.06, dl: 0.2, on: 'dark' },
    spark: { h: 90, c: 0.1, dl: 0.2, on: 'dark' },
  };
  await openThemes(page, 'nas-example');
  await page.addStyleTag({ content: themeSeedCss(around) });
  const region = '[data-region="nas-example"]';
  const paint = async () => {
    const colors = {};
    for (const token of NAS_COMPOSED_TOKENS) colors[token] = await computedIn(page, region, `var(${token})`);
    return colors;
  };
  const alone = await paint();
  await page.evaluate((id) => (document.documentElement.dataset['theme'] = id), around.id);
  expect(await computedIn(page, '[data-page-ink]', 'var(--color-base-100)'), 'the page is on the other theme').not.toBe(
    alone['--color-base-100'],
  );
  expect(await paint()).toEqual(alone);
  expect(errors).toEqual([]);
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("a region's controls are the page's touch size, on the engine and on a plain theme", async ({ page }) => {
    await openThemes(page, 'light');
    expect(await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches), 'the subject is real').toBe(true);
    const heights = await page.evaluate(() =>
      ['[data-demo-themes]', '[data-region="dark"]', '[data-region="nas-example"]'].map((at) => {
        const button = document.createElement('button');
        button.className = 'btn';
        document.querySelector(at).append(button);
        return button.getBoundingClientRect().height;
      }),
    );
    expect(heights).toEqual([48, 48, 48]);
  });

  test("daisyUI's tabs that hold their panels draw the panel under the row, as wide as the row", async ({ page }) => {
    await page.goto(`${DEMO}/classes-lab`);
    const tabs = page.locator('[data-panel-tabs]');
    const [row, tab, panel] = [
      await tabs.boundingBox(),
      await tabs.locator('.tab').last().boundingBox(),
      await tabs.locator('[data-panel]').boundingBox(),
    ];
    expect(panel.y).toBeGreaterThanOrEqual(tab.y + tab.height - 1);
    expect(panel.width).toBeCloseTo(row.width, 0);
  });
});

test('a region on the example theme paints it, while the page stays on light', async ({ page }) => {
  const errors = collectErrors(page);
  await openThemes(page, 'light');
  const region = await page.locator('[data-region="nas-example"]').evaluate((element) => getComputedStyle(element).backgroundColor);
  const light = await computedIn(page, '[data-demo-themes]', 'var(--color-base-100)');
  expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('light');
  // The example theme's ground, as the page computes it under that theme.
  await pickTheme(page, 'nas-example');
  const example = await computedIn(page, '[data-demo-themes]', 'var(--color-base-100)');
  expect(region).toBe(example);
  expect(region).not.toBe(light);
  expect(errors).toEqual([]);
});

test("cupcake beside the engine's sheet paints every text-{role} with the role's ink, never the fill or the body text", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openThemes(page, 'cupcake');
  const found = [];
  for (const role of ROLES) {
    const selector = `[data-role-text="${role}"]`;
    const drawn = await page.locator(selector).evaluate((element) => getComputedStyle(element).color);
    const ink = await computedIn(page, selector, `color-mix(in oklab, var(--color-${role}) 25%, var(--color-base-content))`);
    const fill = await computedIn(page, selector, `var(--color-${role})`);
    const body = await computedIn(page, selector, 'var(--color-base-content)');
    if (drawn !== ink || drawn === fill || drawn === body || /rgba\(0, 0, 0, 0\)|transparent/.test(drawn))
      found.push(`${role}: drawn ${drawn}, ink ${ink}, fill ${fill}, body ${body}`);
  }
  expect(found).toEqual([]);
  expect(errors).toEqual([]);
});
