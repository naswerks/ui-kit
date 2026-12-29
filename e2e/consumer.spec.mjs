/**
 * The host app in a browser, as the consumer smoke built it: its pages rendered on a server hydrate with no error and keep the
 * server's nodes, a picker opens after hydration, the lazy page's picker loads and picks, and the host's zone.js build boots once.
 * Its frame is the kit's shell, laid out from the kit's files alone, and its NGXS build keeps a person's choices as the signal
 * build does, under the same keys.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { CONSUMER, EXAMPLES, NGXS, ZONE, collectErrors } from './lane.mjs';

/** Marks every node the server's page held, before the first script runs, so a node made again in the browser shows. */
function markServerNodes() {
  document.addEventListener('readystatechange', () => {
    if (document.readyState === 'interactive') for (const element of document.querySelectorAll('*')) element.__fromServer = true;
  });
}
const fromServer = (locator) => locator.evaluate((element) => element.__fromServer === true);

test('the home page hydrates: no error or mismatch, the server nodes kept, and its select opens and picks', async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(markServerNodes);
  await page.goto(`${CONSUMER}/`);
  const trigger = page.locator('nas-select [data-part="select-trigger"]');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('option', { name: 'South' }).click();
  await expect(trigger.locator('[data-part="select-label"]')).toHaveText('South');
  expect(await fromServer(page.locator('app-home'))).toBe(true);
  expect(await fromServer(trigger)).toBe(true);
  expect(await fromServer(page.locator('nas-page-header'))).toBe(true);
  expect(errors).toEqual([]);
});

test("an open list stays at its trigger while the shell's page scrolls, and closes once the trigger has left the view", async ({
  page,
}) => {
  await page.goto(`${CONSUMER}/`);
  const trigger = page.locator('[data-part$="select-trigger"]').first();
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  const scroller = page.locator('[data-part="shell-content"]');
  // Room to scroll, whatever the page holds: the page scrolls inside the shell, never the window.
  await scroller.evaluate((element) => {
    const room = document.createElement('div');
    room.style.height = '3000px';
    element.append(room);
  });
  const list = page.locator('[role="listbox"]').first();
  const apart = async () => {
    const [at, panel] = [await trigger.boundingBox(), await list.boundingBox()];
    return at && panel ? Math.round(panel.y - at.y) : null;
  };
  const before = await apart();
  expect(before).not.toBeNull();
  await scroller.evaluate((element) => element.scrollBy(0, 24));
  await expect.poll(apart, 'the list moved with its trigger').toBe(before);
  await scroller.evaluate((element) => element.scrollBy(0, 2500));
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('the lazy page hydrates as its own first page, and its multi-select opens and picks', async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(markServerNodes);
  await page.goto(`${CONSUMER}/lazy`);
  const trigger = page.locator('nas-multi-select [data-part="multi-select-trigger"]');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('option', { name: 'South' }).click();
  await expect(trigger).toHaveAttribute('aria-label', /North, South/);
  expect(await fromServer(trigger)).toBe(true);
  expect(errors).toEqual([]);
});

test("one of every part hydrates: the examples' page raises no error, and keeps every part the server drew", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    document.addEventListener('readystatechange', () => {
      // A part in a row of virtual rows is left out. On this page a table is as tall as its whole list and stands far from the screen,
      // so the browser lets go of the rows the server drew until the page is scrolled to them.
      if (document.readyState === 'interactive')
        window.__drawnByServer = [...document.querySelectorAll('[data-example-host] *')].filter(
          (e) => /^(nas|app)-/.test(e.localName) && !e.closest('[data-part="virtual-rows"]'),
        );
    });
  });
  await page.goto(`${EXAMPLES}/`);
  // Angular takes the server's annotations off as it hydrates; the last one gone, every example has.
  await expect.poll(() => page.locator('[ngh]').count()).toBe(0);
  const drawn = await page.evaluate(() => window.__drawnByServer.length);
  expect(drawn, 'the server drew the parts').toBeGreaterThan(200);
  const lost = await page.evaluate(() =>
    window.__drawnByServer
      .filter((e) => !e.isConnected)
      .map((e) => e.localName)
      .sort(),
  );
  expect(lost, 'parts drawn again in the browser').toEqual([]);
  expect(errors).toEqual([]);
});

test('the home page reaches the lazy page in the browser, which loads its picker then', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${CONSUMER}/`);
  await page.locator('nas-select [data-part="select-trigger"]').waitFor();
  await page.locator('[data-link="lazy"]').click();
  await expect(page).toHaveURL(/\/lazy$/);
  await expect(page.locator('nas-multi-select [data-part="multi-select-trigger"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the zone.js build boots once, and its select opens and picks', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${ZONE}/`);
  const trigger = page.locator('nas-select [data-part="select-trigger"]');
  await trigger.waitFor();
  expect(await page.evaluate(() => typeof globalThis.Zone)).toBe('function');
  expect(await page.locator('app-home').count()).toBe(1);
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('option', { name: 'South' }).click();
  await expect(trigger.locator('[data-part="select-label"]')).toHaveText('South');
  expect(errors).toEqual([]);
});

test("the host's frame is the kit's shell, laid out from the kit's files: sidebar, top bar, page and footer, the skip link first", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto(`${CONSUMER}/`);
  await page.locator('nas-select [data-part="select-trigger"]').waitFor();
  const box = (selector) => page.locator(selector).first().boundingBox();
  const frame = await box('[data-part="shell-frame"]');
  const sidebar = await box('nas-sidebar nav');
  const bar = await box('nas-navbar > header');
  const content = await box('[data-part="shell-content"]');
  const footer = await box('[data-part="page-footer"]');
  const viewport = page.viewportSize();
  expect(frame.height).toBeCloseTo(viewport.height, 0);
  expect(sidebar.width).toBeCloseTo(240, 0);
  expect(sidebar.height).toBeCloseTo(frame.height, 0);
  expect(bar.x).toBeCloseTo(sidebar.x + sidebar.width, 0);
  expect(content.y).toBeCloseTo(bar.y + bar.height, 0);
  expect(footer.y).toBeCloseTo(content.y + content.height, 0);
  expect(footer.y + footer.height).toBeCloseTo(frame.height, 0);
  await page.locator('body').focus();
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement?.getAttribute('data-part'))).toBe('skip-link');
  expect(errors).toEqual([]);
});

/** Picks the example theme from the top bar's theme menu, folds the sidebar, then reads what the page keeps after a reload. */
async function keptChoices(page, origin) {
  await page.goto(`${origin}/`);
  await page.locator('nas-select [data-part="select-trigger"]').waitFor();
  const menu = page.locator('nas-navbar nas-theme-menu');
  await menu.locator('[data-part="theme-menu-trigger"]').click();
  await menu.locator('[data-theme-choice="nas-example"]').click();
  await page.locator('[data-part="sidebar-toggle"]').click();
  await expect(page.locator('nas-sidebar nav')).toHaveClass(/\bw-16\b/);
  await page.reload();
  await page.locator('nas-select [data-part="select-trigger"]').waitFor();
  await expect(page.locator('nas-sidebar nav')).toHaveClass(/\bw-16\b/);
  // Each key read as both boots read it, JSON, an absent key no choice: the storage plugin writes every key it keeps (an
  // untouched one as null), the signal services only a key a person set.
  return page.evaluate(() => {
    const read = (key) => JSON.parse(localStorage.getItem(key) ?? 'null');
    return {
      theme: document.documentElement.getAttribute('data-theme'),
      saved: { theme: read('nasLayout.theme'), scheme: read('nasLayout.scheme'), showSideBar: read('nasLayout.showSideBar') },
    };
  });
}

test('the two boots behave the same: the signal build and the NGXS build keep a theme and a folded sidebar under the same keys', async ({
  browser,
}) => {
  const runs = [];
  for (const origin of [CONSUMER, NGXS]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = collectErrors(page);
    runs.push({ ...(await keptChoices(page, origin)), errors });
    await context.close();
  }
  expect(runs[0]).toEqual({ theme: 'nas-example', saved: { theme: 'nas-example', scheme: null, showSideBar: false }, errors: [] });
  expect(runs[1]).toEqual(runs[0]);
});

test("the NGXS build keeps the host's own layout state beside the kit's", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${NGXS}/`);
  await page.locator('nas-select [data-part="select-trigger"]').waitFor();
  await page.locator('[data-part="sidebar-toggle"]').click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('layout'))).toBe('{"tab":"home"}');
  expect(await page.evaluate(() => localStorage.getItem('nasLayout.showSideBar'))).toBe('false');
  expect(errors).toEqual([]);
});

test("on a phone every word of the host's frame sits in a landmark: the top bar is the page's one banner, at the top level", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${CONSUMER}/`);
  await page.locator('nas-select [data-part="select-trigger"]').waitFor();
  const result = await new AxeBuilder({ page })
    .withRules(['region', 'landmark-banner-is-top-level', 'landmark-no-duplicate-banner', 'landmark-unique', 'landmark-one-main'])
    .analyze();
  expect(
    result.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(' | ')}`),
  ).toEqual([]);
  // The phone row's mark and name show at this width, inside the bar.
  await expect(page.locator('nas-navbar header b')).toBeVisible();
  expect(errors).toEqual([]);
});
