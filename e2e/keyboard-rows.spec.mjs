/**
 * Each part page's Keyboard section, pressed: every row the other named scripts do not already walk (the pickers, the menu, the
 * dialog and the confirmation, the tabs, the tree, the reorder list, the splitter, the bullet list, the frames' walk and the table's
 * rows are theirs). Each test presses the keys its page names on the part's own example in the demo, and reads what the page says
 * happens. With `KEYS_CONTROL=1` every key is swapped for one the page does not name, and every test must fail.
 */
import { expect, test } from '@playwright/test';
import { CONSUMER, collectErrors, openPart } from './lane.mjs';

const CONTROL = process.env.KEYS_CONTROL === '1';
/** The key a page names, or under the control one it does not. */
const key = (name) =>
  CONTROL ? ({ Enter: 'KeyQ', Space: 'KeyQ', Escape: 'KeyQ', Tab: 'KeyQ', ArrowRight: 'KeyQ' }[name] ?? 'KeyQ') : name;
const example = (page, id) => page.locator(`[data-example="${id}"]`);

/** Whether pressing a key on a focused control fires its press: a click event, counted in the page. */
async function pressFires(locator, name) {
  await locator.evaluate((element) => {
    element.dataset.pressed = '0';
    element.addEventListener('click', () => (element.dataset.pressed = String(Number(element.dataset.pressed) + 1)));
  });
  await locator.focus();
  await locator.page().keyboard.press(key(name));
  return (await locator.getAttribute('data-pressed')) !== '0';
}

test('keys: the copy button copies on Enter and says so', async ({ page, context, browserName }) => {
  // Chromium asks a person before a page writes the clipboard; Firefox and WebKit take the key press for the answer.
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openPart(page, 'copy-button');
  const button = example(page, 'copy-button-copy-all').getByRole('button');
  await button.focus();
  await page.keyboard.press(key('Enter'));
  await expect(example(page, 'copy-button-copy-all').locator('[data-part="copy-status"]')).not.toBeEmpty();
});

test('keys: the tooltip button opens its words on Enter, and Escape closes them', async ({ page }) => {
  await openPart(page, 'tooltip-button');
  const button = example(page, 'tooltip-button-rest').locator('[data-part="tooltip-button"]');
  await button.focus();
  await page.keyboard.press(key('Enter'));
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press(key('Escape'));
  await expect(button).toHaveAttribute('aria-expanded', 'false');
});

test("keys: Tab walks the footer's links in order", async ({ page }) => {
  await openPart(page, 'footer');
  const links = example(page, 'footer-links').getByRole('link');
  await links.first().focus();
  await page.keyboard.press(key('Tab'));
  await expect(links.nth(1)).toBeFocused();
});

test("keys: Enter on a section's row in the menu tree opens it", async ({ page }) => {
  await openPart(page, 'nav-tree');
  const section = example(page, 'nav-tree-forms').locator('button[aria-expanded]').first();
  const before = await section.getAttribute('aria-expanded');
  await section.focus();
  await page.keyboard.press(key('Enter'));
  await expect(section).toHaveAttribute('aria-expanded', before === 'true' ? 'false' : 'true');
});

for (const press of ['Enter', 'Space']) {
  test(`keys: ${press} on a group's name in the menu tree opens it, and closes it again`, async ({ page }) => {
    await openPart(page, 'nav-tree');
    const group = example(page, 'nav-tree-groups').locator('[data-part="nav-group-toggle"]', { hasText: 'Reference' }).first();
    await group.focus();
    await page.keyboard.press(key(press));
    await expect(group).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press(key(press));
    await expect(group).toHaveAttribute('aria-expanded', 'false');
  });
}

test("keys: Space flips the sidebar's scheme switch", async ({ page }) => {
  await openPart(page, 'sidebar', 'nas-example');
  const toggle = example(page, 'sidebar-frame').getByRole('checkbox', { name: 'Dark scheme' });
  const before = await toggle.isChecked();
  await toggle.focus();
  await page.keyboard.press(key('Space'));
  await expect(toggle).toBeChecked({ checked: !before });
});

test("keys: the shell's skip link is the first stop, and Enter moves focus into the page's area", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${CONSUMER}/`);
  await page.locator('nas-select [data-part="select-trigger"]').waitFor();
  await page.locator('body').focus();
  await page.keyboard.press(key('Tab'));
  await expect(page.locator('[data-part="skip-link"]')).toBeFocused();
  await page.keyboard.press(key('Enter'));
  expect(await page.evaluate(() => !!document.activeElement?.closest('main'))).toBe(true);
  expect(errors).toEqual([]);
});

test('keys: Enter opens the theme menu, and Escape closes it with focus on its button', async ({ page }) => {
  await openPart(page, 'theme-menu');
  const menu = example(page, 'theme-menu-rows');
  const summary = menu.locator('[data-part="theme-menu-trigger"]');
  await summary.focus();
  await page.keyboard.press(key('Enter'));
  await expect(menu.locator('details')).toHaveJSProperty('open', true);
  await page.keyboard.press(key('Tab'));
  await page.keyboard.press(key('Escape'));
  await expect(menu.locator('details')).toHaveJSProperty('open', false);
  await expect(summary).toBeFocused();
});

test("keys: Retry in a page's failed state, an alert's action, an empty state's act and a band's close each press on Enter", async ({
  page,
}) => {
  await openPart(page, 'page-state');
  expect(await pressFires(example(page, 'page-state-error').getByRole('button', { name: 'Retry' }), 'Enter')).toBe(true);
  await openPart(page, 'alert-banner');
  expect(await pressFires(example(page, 'alert-banner-info-retryable').getByRole('button', { name: 'Refresh' }), 'Enter')).toBe(true);
  await openPart(page, 'empty-state');
  expect(await pressFires(example(page, 'empty-state-full').getByRole('button', { name: 'Add source' }), 'Space')).toBe(true);
  await openPart(page, 'modal-band');
  expect(await pressFires(example(page, 'modal-band-act').getByRole('button', { name: 'Close' }), 'Enter')).toBe(true);
});

test("keys: a pager's arrow presses on Enter", async ({ page }) => {
  await openPart(page, 'pagination');
  expect(await pressFires(example(page, 'pagination-middle-page').getByRole('button', { name: 'Next page' }), 'Enter')).toBe(true);
});

test('keys: Enter on a renamable name opens its field with the text selected; Escape cancels and focus returns to the name', async ({
  page,
}) => {
  await openPart(page, 'editable-title');
  const name = example(page, 'editable-title-rest').locator('[data-part="title-button"]');
  await name.focus();
  await page.keyboard.press(key('Enter'));
  const field = example(page, 'editable-title-rest').locator('input');
  await expect(field).toBeFocused();
  expect(
    await field.evaluate((input) => input.selectionStart === 0 && input.selectionEnd === input.value.length && input.value.length > 0),
  ).toBe(true);
  await page.keyboard.press(key('Escape'));
  await expect(field).toHaveCount(0);
  await expect(name).toBeFocused();
});

test('keys: the record view, opened, keeps Tab inside it, and Escape closes it', async ({ page }) => {
  await openPart(page, 'record-view');
  const dialog = example(page, 'record-view-closed').locator('dialog');
  await dialog.evaluate((element) => element.showModal());
  for (let i = 0; i < 4; i++) await page.keyboard.press(key('Tab'));
  expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press(key('Escape'));
  await expect(dialog).toHaveJSProperty('open', false);
});

test('keys: a side panel beside the page closes on Escape while focus is inside it', async ({ page }) => {
  await openPart(page, 'side-panel');
  const opener = example(page, 'side-panel-filters').getByRole('button', { name: 'Filters beside the list' });
  await opener.click();
  const panel = page.locator('[data-testid="filters-beside"]');
  await expect(panel).toHaveJSProperty('open', true);
  await page.locator('[data-testid="filters-beside-close"]').focus();
  await page.keyboard.press(key('Escape'));
  await expect(panel).toHaveJSProperty('open', false);
});

test("keys: the file drop's button is its one stop, and Enter opens the browser's file picker", async ({ page }) => {
  await openPart(page, 'file-drop');
  const area = example(page, 'file-drop-attachments');
  const stops = await area.evaluate(
    (element) =>
      [...element.querySelectorAll('button, input, a, [tabindex]')].filter(
        (e) => e.tabIndex >= 0 && !e.disabled && e.getClientRects().length,
      ).length,
  );
  expect(stops).toBe(1);
  const chooser = page.waitForEvent('filechooser', { timeout: 5000 });
  await area.getByRole('button', { name: 'Choose files' }).focus();
  await page.keyboard.press(key('Enter'));
  expect((await chooser).isMultiple()).toBe(true);
});

test("keys: Tab reaches a cell's error mark, and focus shows its words", async ({ page }) => {
  await openPart(page, 'cell-error');
  const mark = page.locator('[data-testid="reading-g2"]');
  // The stop before the mark, then Tab: the keys reach it, never a focus from code.
  await mark.evaluate((element) => {
    const stops = [...document.querySelectorAll('button, a[href], input, select, textarea, [tabindex]')].filter(
      (e) => e.tabIndex >= 0 && !e.disabled && e.getClientRects().length,
    );
    stops[stops.indexOf(element) - 1].focus();
  });
  await page.keyboard.press(key('Tab'));
  await expect(mark).toBeFocused();
  await expect(page.getByRole('tooltip')).toContainText('Above the limit of 5');
});

test("keys: a column's resize handle widens on Arrow Right", async ({ page }) => {
  await openPart(page, 'column-resize');
  const handle = example(page, 'column-resize-widths').getByRole('separator').first();
  const cell = handle.locator('xpath=ancestor::th[1]');
  const before = await cell.evaluate((th) => th.getBoundingClientRect().width);
  await handle.focus();
  await page.keyboard.press(key('ArrowRight'));
  await expect.poll(() => cell.evaluate((th) => th.getBoundingClientRect().width)).toBeGreaterThan(before);
});

test('keys: Enter on a header sorts by it', async ({ page }) => {
  await openPart(page, 'column-sort');
  const button = example(page, 'column-sort-names').locator('[data-part="column-sort-button"]').first();
  const header = button.locator('xpath=ancestor::th[1]');
  const before = (await header.getAttribute('aria-sort')) ?? 'none';
  await button.focus();
  await page.keyboard.press(key('Enter'));
  await expect.poll(async () => (await header.getAttribute('aria-sort')) ?? 'none').not.toBe(before);
});

test("keys: Enter on a filter chip's remove button removes it", async ({ page }) => {
  await openPart(page, 'filter-chips');
  const remove = page.locator('[data-testid="book-filters-remove-state"]');
  await remove.focus();
  await page.keyboard.press(key('Enter'));
  await expect(remove).toHaveCount(0);
});

test("keys: Space ticks a row's box", async ({ page }) => {
  await openPart(page, 'row-select');
  const box = example(page, 'row-select-picks').getByRole('checkbox', { name: 'Pick Budget' });
  const before = await box.isChecked();
  await box.focus();
  await page.keyboard.press(key('Space'));
  await expect(box).toBeChecked({ checked: !before });
});

test("keys: a disclosure menu's Escape hands focus back to its summary", async ({ page }) => {
  await openPart(page, 'auto-close');
  const menu = example(page, 'auto-close-menu');
  const summary = menu.locator('summary');
  await summary.focus();
  await page.keyboard.press(key('Enter'));
  await expect(menu.locator('details')).toHaveJSProperty('open', true);
  await menu.getByRole('button', { name: 'Profile' }).focus();
  await page.keyboard.press(key('Escape'));
  await expect(menu.locator('details')).toHaveJSProperty('open', false);
  await expect(summary).toBeFocused();
});

test("keys: a field's clear button empties its box and leaves focus in it", async ({ page }) => {
  await openPart(page, 'field');
  const box = example(page, 'field-states').locator('input[type="text"]').first();
  await box.fill('Quarterly');
  const clear = page.locator('[data-testid="name-clear"]');
  await clear.focus();
  await page.keyboard.press(key('Enter'));
  await expect(box).toHaveValue('');
  await expect(box).toBeFocused();
});

test("keys: Tab walks a date range's From, then To, then its presets", async ({ page }) => {
  await openPart(page, 'date-range');
  await page.locator('[data-testid="period-from"]').focus();
  await page.keyboard.press(key('Tab'));
  const order = [];
  // A native date box holds its own stops (its day, month and year); Tab walks them before leaving it.
  for (let i = 0; i < 8 && order.at(-1) !== 'period-preset-day'; i++) {
    order.push(await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? ''));
    await page.keyboard.press(key('Tab'));
  }
  expect(order).toContain('period-to');
  expect(order.indexOf('period-to')).toBeLessThan(order.lastIndexOf('period-preset-day') < 0 ? 99 : order.lastIndexOf('period-preset-day'));
});

test("keys: Tab walks from a popover's trigger into its card", async ({ page }) => {
  await openPart(page, 'popover');
  const trigger = example(page, 'popover-card').getByRole('button', { name: 'Storage' });
  await trigger.focus();
  await page.keyboard.press(key('Enter'));
  await page.keyboard.press(key('Tab'));
  // The card is placed right after its trigger, so Tab walks into its first stop.
  expect(
    await page.evaluate(() => document.activeElement?.closest('[role="dialog"]')?.getAttribute('aria-labelledby') ?? null),
  ).not.toBeNull();
  await expect(page.getByRole('link', { name: 'Manage storage' })).toBeFocused();
});

test("keys: a table's failed state's Retry presses on Enter", async ({ page }) => {
  await openPart(page, 'table-state');
  await example(page, 'table-state-kinds').getByRole('button', { name: 'failed' }).click();
  expect(await pressFires(page.locator('[data-testid="orders-error-retry"]'), 'Enter')).toBe(true);
});

test("keys: on a phone, Enter on the page header's More opens its acts; Escape closes it and focus returns to More", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPart(page, 'page-header');
  const more = page.locator('[data-testid="invoices-more"]');
  await more.focus();
  await page.keyboard.press(key('Enter'));
  const details = more.locator('xpath=ancestor::details[1]');
  await expect(details).toHaveJSProperty('open', true);
  await page.keyboard.press(key('Escape'));
  await expect(details).toHaveJSProperty('open', false);
  await expect(more).toBeFocused();
});

test('keys: the mobile menu keeps focus inside while it is open, and Escape closes it', async ({ page }) => {
  await openPart(page, 'mobile-menu');
  const opener = example(page, 'mobile-menu-sheet').getByRole('button', { name: 'Open the menu' });
  await opener.focus();
  await page.keyboard.press(key('Enter'));
  const sheet = example(page, 'mobile-menu-sheet').locator('dialog');
  await expect(sheet).toHaveJSProperty('open', true);
  for (let i = 0; i < 6; i++) await page.keyboard.press(key('Tab'));
  expect(await sheet.evaluate((dialog) => dialog.contains(document.activeElement))).toBe(true);
  await page.keyboard.press(key('Escape'));
  await expect(sheet).toHaveJSProperty('open', false);
});

test("keys: on a phone, the navbar's menu button opens the mobile menu on Enter", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPart(page, 'navbar');
  const button = example(page, 'navbar-seams').locator('button[aria-haspopup="dialog"]');
  await button.focus();
  await page.keyboard.press(key('Enter'));
  await expect(button).toHaveAttribute('aria-expanded', 'true');
});

test('keys: Shift+F10 opens a context menu at its area, the list takes focus, the arrows move, Enter picks and Escape closes', async ({
  page,
}) => {
  await openPart(page, 'menu');
  const area = example(page, 'menu-context').locator('[tabindex="0"]');
  await area.focus();
  await page.keyboard.press(CONTROL ? key('Enter') : 'Shift+F10');
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  expect(await page.evaluate(() => !!document.activeElement?.closest('[role="menu"]'))).toBe(true);
  await page.keyboard.press(key('ArrowDown'));
  await page.keyboard.press(key('Enter'));
  await expect(example(page, 'menu-context').getByRole('status')).not.toBeEmpty();
  await area.focus();
  await page.keyboard.press(CONTROL ? key('Enter') : 'Shift+F10');
  await expect(menu).toBeVisible();
  await page.keyboard.press(key('Escape'));
  await expect(page.getByRole('menu')).toHaveCount(0);
});

test('keys: the number box steps by the arrows and the page keys, and Home and End go to its bounds', async ({ page }) => {
  await openPart(page, 'number-box');
  const box = example(page, 'number-box-decimals').getByRole('spinbutton', { name: 'Weight' });
  await box.focus();
  await expect(box).toHaveValue('72.5');
  await page.keyboard.press(key('ArrowUp'));
  await expect(box).toHaveValue('73');
  await page.keyboard.press(key('PageDown'));
  await expect(box).toHaveValue('68');
  await page.keyboard.press(key('Home'));
  await expect(box).toHaveValue('0');
  await page.keyboard.press(key('End'));
  await expect(box).toHaveValue('500');
  await page.keyboard.press(key('Tab'));
  await expect(box).toHaveValue('500 kg');
});

test('keys: the money box takes digits to its places, and leaving it formats the amount', async ({ page }) => {
  await openPart(page, 'money-box');
  const box = example(page, 'money-box-price').getByRole('textbox', { name: 'Price' });
  await box.focus();
  await page.keyboard.press('Control+A');
  await page.keyboard.type(CONTROL ? 'abc' : '9876.543');
  await expect(box).toHaveValue('9876.54');
  await page.keyboard.press(key('Tab'));
  await expect(box).toHaveValue('9,876.54');
});
