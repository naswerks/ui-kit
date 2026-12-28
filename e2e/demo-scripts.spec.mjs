/**
 * The named browser scripts: what jsdom cannot lay out or focus. A picker walked by keyboard; focus back on the trigger after
 * Escape; every test id on an element with a size; one right-to-left walk of every page, shot; one forced-colors shot.
 */
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { DEMO, PARTS, collectErrors, drawnDirection, openPart, openPopup, outFolder, settled } from './lane.mjs';

/** The text of the row a combobox's list has active, read through `aria-activedescendant` on the trigger or the list. */
async function activeRow(page, trigger) {
  const id =
    (await trigger.getAttribute('aria-activedescendant')) ?? (await page.getByRole('listbox').getAttribute('aria-activedescendant'));
  return id ? (await page.locator(`[id="${id}"]`).innerText()).trim() : null;
}

test('the select by keyboard: it opens on the picked row, an arrow moves, Enter picks and closes, focus stays on the trigger', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openPart(page, 'select');
  const trigger = page.locator('[data-example="select-field"] [data-part="select-trigger"]');
  const label = trigger.locator('[data-part="select-label"]');
  const before = (await label.innerText()).trim();
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('listbox')).toBeVisible();
  await expect.poll(() => activeRow(page, trigger)).toContain(before);
  await page.keyboard.press('ArrowDown');
  // The arrow moves the active row in the engine's next turn: wait for it, never read it the instant the key goes down.
  await expect.poll(() => activeRow(page, trigger)).not.toContain(before);
  const next = await activeRow(page, trigger);
  expect(next).not.toBeNull();
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  expect(next).toContain((await label.innerText()).trim());
  await expect(trigger).toBeFocused();
  expect(errors).toEqual([]);
});

test('Tab on the open select closes its list and moves focus on to the next stop, as from any control', async ({ page }) => {
  await openPart(page, 'select');
  const trigger = page.locator('[data-example="select-field"] [data-part="select-trigger"]');
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(trigger, 'focus moved on from the trigger').not.toBeFocused();
  expect(await page.evaluate(() => document.activeElement !== document.body), 'onto the next stop, never the page').toBe(true);
});

const ESCAPES = [
  ['select', '[data-example="select-field"] [data-part="select-trigger"]'],
  ['multi-select', '[data-example="multi-select-roles"] [data-part="multi-select-trigger"]'],
  ['combobox', '[data-example="combobox-patterns"] [data-part="combobox-field"]'],
  ['menu', '[data-example="menu-pill"] [data-part="menu-trigger"]'],
  ['popover', '[data-example="popover-card"] [aria-haspopup="dialog"]'],
];
for (const [part, selector] of ESCAPES) {
  test(`Escape closes the ${part} and hands focus back to its trigger`, async ({ page }) => {
    await openPart(page, part);
    const trigger = page.locator(selector);
    await openPopup(page, trigger);
    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
  });
}

test('every test id on the hooks page is on an element with a size, the open list and its rows too', async ({ page }) => {
  const sized = async () =>
    page.locator('[data-testid]').evaluateAll((elements) =>
      elements.map((element) => {
        const box = element.getBoundingClientRect();
        return { id: element.getAttribute('data-testid'), sized: box.width > 0 && box.height > 0 };
      }),
    );
  await page.goto(`${DEMO}/test-hooks`);
  await page.locator('[data-demo-part="test-hooks"]').waitFor();
  const rest = await sized();
  expect(rest.map((s) => s.id)).toEqual(expect.arrayContaining(['hooks-header', 'region', 'regions', 'actions', 'copy', 'pages']));
  expect(rest.filter((s) => !s.sized).map((s) => s.id)).toEqual([]);
  await page.locator('[data-testid="region"]').click();
  await expect(page.locator('[data-testid="region"]')).toHaveAttribute('aria-expanded', 'true');
  const open = await sized();
  expect(open.filter((s) => s.id.startsWith('region-')).length).toBeGreaterThan(0);
  expect(open.filter((s) => !s.sized).map((s) => s.id)).toEqual([]);
});

test('right to left: every part page shot, none wider than the screen', async ({ page }) => {
  // One full-page shot a part page, about three seconds each: the time grows with the parts.
  test.setTimeout(300_000);
  const folder = outFolder('rtl');
  const wide = [];
  for (const part of PARTS) {
    await openPart(page, part);
    await page.evaluate(() => (document.documentElement.dir = 'rtl'));
    await page.screenshot({ path: join(folder, `${part}.png`), fullPage: true });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (over > 1) wide.push(`${part}: ${over}px past the screen`);
  }
  expect(wide).toEqual([]);
});

/** Opens a demo page in a reading direction: the page's `dir`, set before anything on it is pressed. */
async function openIn(page, part, dir) {
  await openPart(page, part);
  await page.evaluate((way) => (document.documentElement.dir = way), dir);
  await settled(page);
}

// A glyph's direction, read from its pixels at four times the size, in each reading direction: the pair disagrees by design.
test.describe('a glyph that points along the line points to its end, in either reading direction', () => {
  test.use({ deviceScaleFactor: 4 });
  for (const [dir, back, next] of [
    ['ltr', 'left', 'right'],
    ['rtl', 'right', 'left'],
  ])
    directionTests(dir, back, next);
});

function directionTests(dir, back, next) {
  test(`${dir}: the tabs' scroll arrows point the way they scroll, read from what the browser drew`, async ({ page }) => {
    await openIn(page, 'tabs', dir);
    const row = page.locator('[data-example="tabs-documents"]');
    const on = row.locator('[data-part="tabs-scroll-on"]');
    const backButton = row.locator('[data-part="tabs-scroll-back"]');
    // Scrolled once along the row, so both arrows draw.
    await on.click();
    await expect(backButton).not.toHaveClass(/invisible/);
    await page.mouse.move(0, 0);
    await settled(page);
    expect(await drawnDirection(page, backButton.locator('nas-glyph')), "back points to the row's start").toBe(back);
    expect(await drawnDirection(page, on.locator('nas-glyph')), "on points to the row's end").toBe(next);
  });

  for (const [part, example] of [
    ['tree-rows', '[data-example="tree-rows-groups"]'],
    ['table-permissions', '[data-demo-part="table-permissions"]'],
  ]) {
    test(`${dir}: a grouped table's chevron points along the line when a group is closed, and down when it is open (${part})`, async ({
      page,
    }) => {
      await openIn(page, part, dir);
      const group = (expanded) => page.locator(`${example} th[scope="rowgroup"] button[aria-expanded="${expanded}"]`);
      // One group open and one closed, whatever the example opens with.
      if ((await group('true').count()) === 0) await group('false').first().click();
      if ((await group('false').count()) === 0) await group('true').last().click();
      const open = group('true').first();
      const closed = group('false').first();
      await page.mouse.move(0, 0);
      await settled(page);
      expect(await drawnDirection(page, open.locator('nas-glyph')), 'an open group points down').toBe('down');
      expect(await drawnDirection(page, closed.locator('nas-glyph')), 'a closed group points along the line').toBe(next);
    });
  }
}

test('forced colors: the select open, shot', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await openPart(page, 'select');
  const trigger = page.locator('[data-example="select-field"] [data-part="select-trigger"]');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('listbox')).toBeVisible();
  await page.screenshot({ path: join(outFolder(), 'forced-colors-select-open.png'), fullPage: true });
});
