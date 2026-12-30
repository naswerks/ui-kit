/**
 * The browser scripts of the table's later parts, in Chromium, Firefox and WebKit, on their own examples: what jsdom cannot lay
 * out, and what a browser's storage keeps. A column pinned at the end edge through a sideways scroll, either way a page reads; a
 * column sized to its content when its rows first draw, by a double-click and from its handle's menu; a range of a column, one
 * control an end; the totals of grouped rows; a view kept across a reload and reset; groups read from a server a page at a time.
 */
import { expect, test } from '@playwright/test';
import { axe, collectErrors, openPart, settled } from './lane.mjs';

const example = (page, id) => page.locator(`[data-example="${id}"]`);
const box = async (locator) => await locator.boundingBox();
/** The words of each cell of a table's body rows, a row a line. */
const rowsOf = (scope) =>
  scope
    .locator('tbody tr')
    .evaluateAll((rows) => rows.map((row) => [...row.cells].map((cell) => cell.textContent.replace(/\s+/g, ' ').trim())));

test('a column pinned at the end stays at the end edge, and one at the start at the start, while the months scroll between them', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openPart(page, 'column-pin');
  const ends = example(page, 'column-pin-ends');
  const area = ends.locator('[aria-label="Visits by month"]');
  await area.scrollIntoViewIfNeeded();
  const edges = async () => {
    const [frame, site, total, march] = await Promise.all([
      box(area),
      box(ends.locator('thead th').first()),
      box(ends.locator('thead th').last()),
      box(ends.locator('thead th').nth(3)),
    ]);
    return {
      site: Math.round(site.x - frame.x),
      total: Math.round(frame.x + frame.width - (total.x + total.width)),
      march: Math.round(march.x - frame.x),
    };
  };
  const rest = await edges();
  expect([rest.site, rest.total], 'each pinned column at its own edge of the box, less the box border').toEqual([1, 1]);
  await area.evaluate((element) => (element.scrollLeft = 300));
  await settled(page);
  const scrolled = await edges();
  expect([scrolled.site, scrolled.total], 'still there after a scroll').toEqual([1, 1]);
  expect(rest.march - scrolled.march, 'and the months moved under them').toBe(300);
  const body = await Promise.all([box(ends.locator('tbody tr').first().locator('td').last()), box(ends.locator('thead th').last())]);
  expect(Math.round(body[0].x), "a body cell stands under its column's header").toBe(Math.round(body[1].x));
  expect(await ends.locator('thead th').last().getAttribute('data-pinned')).toBe('end');
  expect(await axe(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('right to left, the end edge is the left one: the total stays there, and the site at the right', async ({ page }) => {
  await openPart(page, 'column-pin');
  await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
  const ends = example(page, 'column-pin-ends');
  const area = ends.locator('[aria-label="Visits by month"]');
  await area.scrollIntoViewIfNeeded();
  await area.evaluate((element) => (element.scrollLeft = -300));
  await settled(page);
  const [frame, site, total] = await Promise.all([box(area), box(ends.locator('thead th').first()), box(ends.locator('thead th').last())]);
  expect(Math.round(total.x - frame.x), 'the total at the left edge').toBe(1);
  expect(Math.round(frame.x + frame.width - (site.x + site.width)), 'the site at the right edge').toBe(1);
});

test('a column sized to its content: by itself as its rows first draw, by a double-click on its edge, and from the menu of its handle', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openPart(page, 'column-resize');
  const fit = example(page, 'column-resize-fit');
  await fit.scrollIntoViewIfNeeded();
  const place = fit.locator('thead th').nth(0);
  const guide = fit.locator('thead th').nth(1);
  const width = async (cell) => Math.round((await box(cell)).width);
  /** Whether a cell shows all of its words: nothing of them is cut off. */
  const whole = (cell) => cell.evaluate((element) => element.scrollWidth <= element.clientWidth);
  const longest = fit.locator('tbody tr').first().locator('td').first();
  await expect.poll(() => whole(longest), 'the longest place is shown whole').toBe(true);
  const fitted = await width(place);
  expect(fitted, 'as wide as its longest place, and no wider than it may be').toBeGreaterThan(260);
  expect(fitted).toBeLessThanOrEqual(480);
  expect(await page.locator('[data-part="column-fit"]').count(), 'the copy that was measured is gone').toBe(0);

  expect(await width(guide), 'the width its page gave it').toBe(192);
  const handle = guide.locator('[data-part="column-resize-handle"]');
  await handle.dblclick();
  await expect.poll(() => width(guide), 'a double-click takes it down to its content').toBeLessThan(120);
  const narrow = await width(guide);
  await expect(page.locator('[data-part="column-resize-moves"]'), 'and leaves no menu').toHaveCount(0);
  await expect(fit.getByRole('status')).toHaveText(`Guide is ${narrow} px wide`);
  await expect.poll(() => whole(fit.locator('tbody tr').nth(1).locator('td').nth(1)), 'with every guide shown whole').toBe(true);

  await handle.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => width(guide)).toBe(narrow + 32);
  await page.keyboard.press('Enter');
  const menu = page.locator('[data-part="column-resize-moves"]');
  await expect(menu.getByRole('menuitem')).toHaveText(['Fit to content', 'Narrower', 'Wider']);
  await settled(page);
  expect(await axe(page), 'with the menu open').toEqual([]);
  await menu.getByRole('menuitem', { name: 'Fit to content' }).click();
  await expect.poll(() => width(guide), 'the fit from the menu, for a keyboard').toBe(narrow);
  await expect(handle).toBeFocused();
  expect(errors).toEqual([]);
});

test('a range of a column, one control an end: the rows from an amount up to another, worded on its chip', async ({ page }) => {
  const errors = collectErrors(page);
  await openPart(page, 'filter-chips');
  const range = example(page, 'filter-chips-range');
  await range.scrollIntoViewIfNeeded();
  const customers = async () =>
    (await rowsOf(range.locator('table'))).map((row) => row[0]).filter((name) => name && !name.startsWith('No '));
  await expect.poll(customers, 'from 50 up, as the example starts').toEqual(['Harbor Books', 'Mill Supply', 'North Pier Cafe']);
  await expect(range.locator('[data-part="filter-chip"]')).toContainText('Amount: ≥ 50');
  await expect(range.getByLabel('Amount from'), 'the control shows the end it holds').toHaveValue('50');
  await range.getByLabel('Amount to').fill('200');
  await expect.poll(customers).toEqual(['Harbor Books', 'North Pier Cafe']);
  await expect(range.locator('[data-part="filter-chip"]')).toContainText('Amount: 50 – 200');
  await range.getByLabel('Due from').fill('2026-04-01');
  await expect.poll(customers, 'and due from a date on').toEqual(['North Pier Cafe']);
  await settled(page);
  expect(await axe(page)).toEqual([]);
  await range.getByRole('button', { name: 'Clear all' }).click();
  await expect.poll(async () => (await customers()).length).toBe(4);
  await expect(range.getByLabel('Amount from'), 'the controls follow the filter').toHaveValue('');
  expect(errors).toEqual([]);
});

test('grouped rows with totals: each heading its own, the foot the whole list, and a closed group keeps its', async ({ page }) => {
  const errors = collectErrors(page);
  await openPart(page, 'tree-rows');
  const totals = example(page, 'tree-rows-totals');
  await totals.scrollIntoViewIfNeeded();
  const headings = () =>
    totals
      .locator('tbody tr.bg-base-200')
      .evaluateAll((rows) => rows.map((row) => [...row.cells].map((cell) => cell.textContent.replace(/\s+/g, ' ').trim())));
  const each = [
    ['West (3)', '245'],
    ['East (1)', '310'],
  ];
  await expect.poll(headings).toEqual(each);
  await expect(totals.locator('tfoot tr')).toHaveText(/All 4 orders\s*555/);
  await totals.getByRole('button', { name: /West/ }).click();
  await expect(totals.locator('tbody tr')).toHaveCount(3);
  await expect.poll(headings, 'closed, it still says what it holds').toEqual(each);
  await settled(page);
  expect(await axe(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("a table's view is one value: a sort, a width and a hidden column are in it, a reload brings them back, and Reset takes them out", async ({
  page,
}) => {
  const errors = collectErrors(page);
  // Storage is cleared once, on the first load: the reload below must find the view kept.
  await page.addInitScript(() => {
    if (window.sessionStorage.getItem('cleared')) return;
    localStorage.clear();
    window.sessionStorage.setItem('cleared', 'yes');
  });
  await openPart(page, 'table');
  const saved = () => example(page, 'table-view-saved');
  const value = async () => JSON.parse(await saved().locator('[aria-label="The view"]').textContent());
  const headers = () =>
    saved()
      .locator('thead th')
      .evaluateAll((cells) => cells.map((cell) => cell.textContent.replace(/\s+/g, ' ').trim()));
  const names = async () => (await rowsOf(saved().locator('table'))).map((row) => row[0]);
  await saved().scrollIntoViewIfNeeded();
  expect(await value()).toEqual({ sort: [], pageSize: 20, columns: {}, order: null });
  await expect(saved().getByRole('button', { name: 'Reset view' })).toBeDisabled();

  await saved().getByRole('button', { name: 'Name' }).click();
  await saved().getByRole('button', { name: 'Name' }).click();
  await expect.poll(names, 'sorted by name, the last first').toEqual(['Tomas Reyes', 'Grace Lund', 'Ada Park']);
  await saved().getByRole('checkbox', { name: 'Team' }).uncheck();
  await expect.poll(headers).toEqual(['Name', 'City']);
  const handle = saved().locator('thead th').first().locator('[data-part="column-resize-handle"]');
  await handle.focus();
  await page.keyboard.press('ArrowRight');
  const changed = {
    sort: [{ key: 'name', dir: 'desc' }],
    pageSize: 20,
    columns: { team: { hidden: true }, name: { width: 216 } },
    order: null,
  };
  await expect.poll(value).toEqual(changed);
  await settled(page);
  expect(await axe(page)).toEqual([]);

  await page.reload();
  await page.locator('[data-demo-part="table"]').waitFor();
  await saved().scrollIntoViewIfNeeded();
  await expect.poll(value, 'the view the browser kept').toEqual(changed);
  await expect.poll(headers).toEqual(['Name', 'City']);
  await expect.poll(names).toEqual(['Tomas Reyes', 'Grace Lund', 'Ada Park']);
  expect(Math.round((await box(saved().locator('thead th').first())).width)).toBe(216);
  await expect(saved().getByRole('checkbox', { name: 'Team' })).not.toBeChecked();

  await saved().getByRole('button', { name: 'Reset view' }).click();
  await expect.poll(value).toEqual({ sort: [], pageSize: 20, columns: {}, order: null });
  await expect.poll(headers).toEqual(['Name', 'Team', 'City']);
  await expect.poll(names).toEqual(['Ada Park', 'Grace Lund', 'Tomas Reyes']);
  expect(errors).toEqual([]);
});

test("groups read from a server: a group's rows come a page at a time, with a row to load more while the server holds more", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openPart(page, 'tree-rows');
  const groups = example(page, 'tree-rows-server');
  await groups.scrollIntoViewIfNeeded();
  const lines = async () => (await rowsOf(groups.locator('table'))).map((row) => row.join(' | '));
  await expect.poll(lines).toEqual(['West (7) | 1540', 'East (2) | 390']);
  await groups.getByRole('button', { name: /West/ }).click();
  await expect
    .poll(lines)
    .toEqual(['West (7) | 1540', 'Order 1 | 100', 'Order 2 | 140', 'Order 3 | 180', 'Show more (4 left)', 'East (2) | 390']);
  await settled(page);
  expect(await axe(page), 'with a group open and more to load').toEqual([]);
  await groups.getByRole('button', { name: /Show more/ }).click();
  await expect
    .poll(async () => (await lines()).slice(4, 8))
    .toEqual(['Order 4 | 220', 'Order 5 | 260', 'Order 6 | 300', 'Show more (1 left)']);
  await groups.getByRole('button', { name: /Show more/ }).click();
  await expect
    .poll(async () => (await lines()).slice(7), 'the last one loaded: nothing more to show')
    .toEqual(['Order 7 | 340', 'East (2) | 390']);
  await groups.getByRole('button', { name: /East/ }).click();
  await expect.poll(async () => (await lines()).slice(8)).toEqual(['East (2) | 390', 'Order 1 | 100', 'Order 2 | 140']);
  expect(errors).toEqual([]);
});
