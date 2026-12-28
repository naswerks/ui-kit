/**
 * The table's named browser scripts, in Chromium, Firefox and WebKit, on the demo's four table screens and its scroller lab: long
 * lists drawn as a window with the table's size told to a reader; rows, the header and pinned columns that keep their place on the way
 * to the end and back; a source drawn again finding its scroll; the plain list in print; a list in a scroller of the page's own, one
 * that is not shown, and one whose refresh fails; each screen walked by keyboard alone, the matching table through a refresh pushed
 * mid-way; axe with a row's menu and the side panel open, and over each screen in each test theme; the permission table right to left.
 * Each screen is shot for the evidence folder.
 */
import { expect, test } from '@playwright/test';
import { DEMO, TABLE_SCREENS, THEMES, axe, collectErrors, openPart, outFolder, pickTheme, settled } from './lane.mjs';

/** A test that reads the same in any browser (axe, a shot) runs in one: the other browsers' lanes leave it out by this tag. */
const once = { tag: '@once' };

const byId = (page, id) => page.locator(`[data-testid="${id}"]`);

/** Opens a table screen under a theme, its first rows drawn. */
async function openScreen(page, screen, theme = 'light', query = '') {
  await page.goto(`${DEMO}/${screen}${query}`);
  await page.locator(`[data-demo-part="${screen}"]`).waitFor();
  await pickTheme(page, theme);
  await page.mouse.move(0, 0);
  await page.waitForFunction(() => document.querySelector('table[data-part="table"]')?.getAttribute('aria-busy') !== 'true');
  await settled(page);
}

/** How many rows the plain list holds now, as its status says. */
const held = async (page) => Number(((await byId(page, 'plain-loaded').textContent()) ?? '').trim().split(' ')[0]);

/** Scrolls the plain list to its end until it holds `count` rows, pressing the next page's Retry when one failed. */
async function loadUntil(page, count) {
  const area = byId(page, 'plain-scroll');
  for (let i = 0; i < 600; i += 1) {
    if ((await held(page)) >= count) return;
    const retry = byId(page, 'plain-state-more-retry');
    if (await retry.isVisible()) await retry.click();
    await area.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await page.waitForTimeout(25);
  }
  throw new Error(`the plain list never held ${count} rows`);
}

/** Each drawn row's key, height and top, by its test id. */
const rowBoxes = (page, prefix) =>
  page.locator(`tr[data-testid^="${prefix}"]`).evaluateAll((rows) =>
    rows.map((row) => ({
      id: row.getAttribute('data-testid'),
      height: Math.round(row.getBoundingClientRect().height),
      top: row.getBoundingClientRect().top,
    })),
  );

test('5,000 rows loaded: fewer than 200 <tr> in the page, aria-rowcount the whole list, each drawn row its place', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await openScreen(page, 'table-plain', 'light', '?delay=0');
  await loadUntil(page, 500);
  await settled(page);
  const drawnAt500 = await page.locator('tr').count();
  await loadUntil(page, 5000);
  await byId(page, 'plain-scroll').evaluate((el) => el.scrollTo(0, el.scrollHeight / 2));
  await settled(page);
  const table = byId(page, 'plain');
  expect(await page.locator('tr').count(), 'a window of the rows, not the list').toBeLessThan(200);
  expect(await table.getAttribute('aria-rowcount'), 'the header row and the 5,000 rows').toBe('5001');
  const places = await page
    .locator('tr[data-part="table-row"]')
    .evaluateAll((rows) =>
      rows.map((row) => [Number(row.getAttribute('aria-rowindex')), Number(row.getAttribute('data-testid').replace('plain-row-r', ''))]),
    );
  expect(places.length).toBeGreaterThan(10);
  expect(
    places.every(([index, n]) => index === n + 1),
    'each row is its place after the header',
  ).toBe(true);
  expect(places[0][1], 'the window is half way down').toBeGreaterThan(1000);

  // The control: the same screen with 500 rows held, drawing every row, counts every one; with virtual rows it drew a window.
  await openScreen(page, 'table-plain', 'light', '?delay=0&window=all');
  await loadUntil(page, 500);
  await settled(page);
  expect(await page.locator('tr').count(), 'every held row drawn').toBeGreaterThanOrEqual(500);
  expect(drawnAt500, 'the same 500 held as virtual rows: a window').toBeLessThan(200);
  expect(errors.filter((e) => !/could not be read/.test(e))).toEqual([]);
});

test('to the end and back: wrapped rows keep their heights and the header its place; pinned columns stay at the start', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openScreen(page, 'table-working');
  const area = byId(page, 'working-scroll');
  const before = (await rowBoxes(page, 'working-row-')).slice(0, 12);
  expect(new Set(before.map((r) => r.height)).size, 'the rows wrap to different heights').toBeGreaterThan(1);
  for (let i = 0; i < 6; i += 1) {
    await area.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await page.waitForTimeout(250);
  }
  await settled(page);
  const head = await page.locator('[data-testid="working"] thead').evaluate((el) => Math.round(el.getBoundingClientRect().top));
  const top = await area.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  expect(Math.abs(head - top), 'the header stays at the top of its area at the end').toBeLessThanOrEqual(1);
  await area.evaluate((el) => el.scrollTo(0, 0));
  // The scroll is told a frame later, and the rows for it drawn after that.
  await expect(byId(page, before[0].id)).toBeVisible();
  await settled(page);
  const after = (await rowBoxes(page, 'working-row-')).slice(0, 12);
  expect(
    after.map((r) => [r.id, r.height]),
    'every row as tall as before',
  ).toEqual(before.map((r) => [r.id, r.height]));
  expect(Math.round(after[0].top), 'and where it was').toBe(Math.round(before[0].top));

  // Down again a short step at a time: each step moves the rows by the step and no more, and the scroll stays where it was put. A
  // row that left the window counted at any height but its own would move the rows under it (or, where the browser holds them in
  // place, the scroll).
  const under = () =>
    area.evaluate((el) => {
      const top = el.getBoundingClientRect().top + 48;
      const row = [...el.querySelectorAll('tbody tr[data-testid]')].find((r) => r.getBoundingClientRect().top >= top);
      return row ? { id: row.getAttribute('data-testid'), top: row.getBoundingClientRect().top } : null;
    });
  const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const jumps = [];
  for (let step = 1; step <= 24; step += 1) {
    const was = await under();
    if (!was) {
      jumps.push(`step ${step}: no row drawn under the top of the area`);
      break;
    }
    const want = step * 150;
    await area.evaluate((el, top) => el.scrollTo(0, top), want);
    await page.waitForTimeout(120);
    await frames();
    const now = await area.evaluate((el) => el.scrollTop);
    const top = await byId(page, was.id)
      .evaluate((row) => row.getBoundingClientRect().top, null, { timeout: 1000 })
      .catch(() => null);
    if (Math.abs(now - want) > 1) jumps.push(`step ${step}: the scroll at ${now}, put at ${want}`);
    if (top !== null && Math.abs(was.top - 150 - top) > 1)
      jumps.push(`step ${step}: ${was.id} moved ${Math.round(was.top - top)}px for 150`);
  }
  expect(jumps, 'no row moves by more than the scroll').toEqual([]);

  await openScreen(page, 'table-permissions');
  const wide = byId(page, 'permissions-scroll');
  const startEdge = await wide.evaluate((el) => Math.round(el.getBoundingClientRect().left));
  const pinned = () =>
    page
      .locator('[data-testid="permissions"] tbody tr[data-testid^="permissions-row-"]')
      .first()
      .locator('[data-pinned]')
      .first()
      .evaluate((el) => Math.round(el.getBoundingClientRect().left));
  await wide.evaluate((el) => el.scrollTo(el.scrollWidth, el.scrollHeight / 2));
  await settled(page);
  expect(Math.abs((await pinned()) - startEdge), 'a pinned cell stays at the start edge at the far end').toBeLessThanOrEqual(2);
  await wide.evaluate((el) => el.scrollTo(0, 0));
  await settled(page);
  expect(Math.abs((await pinned()) - startEdge), 'and on the way back').toBeLessThanOrEqual(2);
});

test('a source drawn again restores its scroll once its rows have drawn', async ({ page }) => {
  await openScreen(page, 'table-plain', 'light', '?delay=0');
  const area = byId(page, 'plain-scroll');
  for (let i = 0; i < 8; i += 1) {
    await area.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    const retry = byId(page, 'plain-state-more-retry');
    if (await retry.isVisible()) await retry.click();
    await page.waitForTimeout(60);
  }
  await area.evaluate((el) => el.scrollTo(0, 2000));
  await settled(page);
  /** The row across a line 60px under the area's top, or nothing while the rows for the new scroll have not drawn. */
  const rowAtTop = () =>
    page.locator('tr[data-testid^="plain-row-"]').evaluateAll((rows) => {
      const line = document.querySelector('[data-testid="plain-scroll"]').getBoundingClientRect().top + 60;
      const across = (box) => box.top <= line && box.bottom > line;
      return rows.find((row) => across(row.getBoundingClientRect()))?.getAttribute('data-testid') ?? '';
    });
  await expect.poll(rowAtTop, { message: 'the rows for the scroll have drawn' }).not.toBe('');
  const was = await rowAtTop();
  await page.locator('nav [data-part-link="table-working"]').click();
  await page.locator('[data-demo-part="table-working"]').waitFor();
  await page.locator('nav [data-part-link="table-plain"]').click();
  await page.locator('[data-demo-part="table-plain"]').waitFor();
  await expect
    .poll(() => area.evaluate((el) => el.scrollTop), { message: 'the scroll comes back once the rows have drawn', timeout: 10_000 })
    .toBeGreaterThan(0);
  await settled(page);
  expect(Math.abs((await area.evaluate((el) => el.scrollTop)) - 2000), 'the scroll put back').toBeLessThanOrEqual(2);
  await expect.poll(rowAtTop, { message: 'the same row at the top' }).toBe(was);
});

test("the plain list's print-media shot: every row it holds, no sticky header, nothing cut off", once, async ({ page }) => {
  await openScreen(page, 'table-plain', 'light', '?delay=0');
  const area = byId(page, 'plain-scroll');
  for (let i = 0; i < 3; i += 1) {
    await area.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await page.waitForTimeout(80);
  }
  await area.evaluate((el) => el.scrollTo(0, 0));
  await settled(page);
  const held = Number(((await byId(page, 'plain-loaded').textContent()) ?? '').trim().split(' ')[0]);
  expect(held).toBeGreaterThan(50);
  expect(await page.locator('tr[data-part="table-row"]').count(), 'a window on screen').toBeLessThan(held);
  await page.emulateMedia({ media: 'print' });
  await settled(page);
  expect(await page.locator('tr[data-part="table-row"]').count(), 'in print every row it holds').toBe(held);
  const facts = await page.evaluate(() => ({
    head: getComputedStyle(document.querySelector('[data-testid="plain"] thead')).position,
    area: getComputedStyle(document.querySelector('[data-testid="plain-scroll"]')).overflowY,
    cut: [...document.querySelectorAll('[data-testid="plain"] .truncate')].filter((cell) => getComputedStyle(cell).whiteSpace === 'nowrap')
      .length,
  }));
  expect(facts).toEqual({ head: 'static', area: 'visible', cut: 0 });
  await page.screenshot({ path: `${outFolder('table-screens')}/table-plain--print.png`, fullPage: true });
  await page.emulateMedia({ media: 'screen' });
});

// Only Chromium prints to a file.
test('printed, the plain list holds every row it has read by the time the browser lays the print out', once, async ({ page }) => {
  await openScreen(page, 'table-plain', 'light', '?delay=0');
  await loadUntil(page, 200);
  await byId(page, 'plain-scroll').evaluate((el) => el.scrollTo(0, 0));
  await settled(page);
  const rows = () => page.locator('tr[data-part="table-row"]').count();
  const count = await held(page);
  expect(await rows(), 'a window on screen').toBeLessThan(count);
  // Heard after the kit's own listener, and before the browser goes on to the print.
  await page.evaluate(() => {
    const drawn = () => document.querySelectorAll('tr[data-part="table-row"]').length;
    window.addEventListener('beforeprint', () => (document.documentElement.dataset['printed'] = String(drawn())));
  });
  const pdf = await page.pdf();
  expect(Number(await page.evaluate(() => document.documentElement.dataset['printed'])), 'every row it holds').toBe(count);
  expect((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length, 'over as many sheets as they need').toBeGreaterThan(3);
  await expect.poll(rows, { message: 'the window is back after the print' }).toBeLessThan(count);
  expect(await held(page), 'a print reads no more of the list').toBe(count);
});

test("a list in the page's own scroller: the window follows it, and the next page waits until the end of the rows comes near", async ({
  page,
}) => {
  await openScreen(page, 'scroller-lab');
  const scroller = byId(page, 'scroller');
  const loaded = async () => Number(((await byId(page, 'scroller-loaded').textContent()) ?? '').trim().split(' ')[0]);
  await page.waitForTimeout(600);
  const first = await loaded();
  expect(first, 'a page or two, not the whole list').toBeLessThanOrEqual(100);
  /** The rows drawn across the scroller, from its header down. */
  const inView = () =>
    scroller.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const head = el.querySelector('thead').getBoundingClientRect().bottom;
      return [...el.querySelectorAll('tr[data-part="table-row"]')].filter((row) => {
        const { top, bottom } = row.getBoundingClientRect();
        return bottom > head && top < box.bottom;
      }).length;
    });
  const full = await inView();
  expect(full).toBeGreaterThan(5);
  for (let i = 0; i < 5; i += 1) {
    await scroller.evaluate((el) => el.scrollBy(0, 1500));
    await expect.poll(inView, { message: `rows in view after scroll ${i + 1}` }).toBeGreaterThanOrEqual(full - 1);
  }
  await expect.poll(loaded, { message: 'more was asked for on the way' }).toBeGreaterThan(first);
});

test('a list that is not shown asks for nothing more', async ({ page }) => {
  await openScreen(page, 'scroller-lab');
  const loaded = async () => Number(((await byId(page, 'scroller-loaded').textContent()) ?? '').trim().split(' ')[0]);
  await page.waitForTimeout(400);
  await byId(page, 'scroller').evaluate((el) => (el.style.display = 'none'));
  const before = await loaded();
  await byId(page, 'scroller-refresh').click();
  await page.waitForTimeout(800);
  expect(await loaded()).toBe(before);
  await byId(page, 'scroller').evaluate((el) => (el.style.display = ''));
  await byId(page, 'scroller').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect.poll(loaded, { message: 'shown again, it goes on' }).toBeGreaterThan(before);
});

test('a refresh that fails says so at the foot of the list, over the rows it keeps, and Retry reads them again', async ({ page }) => {
  await openScreen(page, 'scroller-lab');
  const line = page.locator('[data-part="table-kept-error"]');
  await byId(page, 'scroller-fail').click();
  await byId(page, 'scroller-refresh').click();
  await expect(line).toBeVisible();
  const [box, area] = await Promise.all([line.boundingBox(), byId(page, 'scroller').boundingBox()]);
  expect(box.y + box.height, 'inside the scroller, whatever row it stands at').toBeLessThanOrEqual(area.y + area.height + 1);
  expect(await page.locator('tr[data-part="table-row"]').count()).toBeGreaterThan(10);
  expect(await axe(page)).toEqual([]);
  await byId(page, 'scroller-state-kept-retry').click();
  await expect(line).toHaveCount(0);
});

test('the row a person is in stays, in its own place, however far the list is scrolled; the keys go on scrolling it', async ({ page }) => {
  await openScreen(page, 'table-working');
  const area = byId(page, 'working-scroll');
  const row = byId(page, 'working-row-r3');
  const box = row.locator('[data-part="row-select"]');
  const topOf = (locator) => locator.evaluate((el) => el.getBoundingClientRect().top);
  const scrollTo = async (top) => {
    await expect
      .poll(() => area.evaluate((el, wanted) => (el.scrollTo(0, wanted), el.scrollTop), top), {
        message: `rows enough to scroll to ${top}`,
      })
      .toBe(top);
  };
  await scrollTo(3000);
  await scrollTo(0);
  await box.focus();
  const before = await topOf(row);
  await scrollTo(3000);
  await expect(byId(page, 'working-row-r2'), 'the rows around it are gone').toHaveCount(0);
  await expect(byId(page, 'working-row-r4')).toHaveCount(0);
  await expect(box).toBeFocused();
  expect(Math.abs((await topOf(row)) - (before - 3000)), 'it stands where the list has it').toBeLessThanOrEqual(2);
  await page.keyboard.press('Space');
  await expect(byId(page, 'working-bar')).toContainText('1 picked');

  await scrollTo(0);
  await box.focus();
  for (let i = 0; i < 4; i += 1) {
    const was = await area.evaluate((el) => el.scrollTop);
    await page.keyboard.press('PageDown');
    await expect.poll(() => area.evaluate((el) => el.scrollTop), { message: `Page Down ${i + 1}` }).toBeGreaterThan(was + 100);
    await page.waitForTimeout(150);
  }
  await expect(box, 'and focus never left it').toBeFocused();
  await byId(page, 'working-search').focus();
  await expect(row, 'left, it goes').toHaveCount(0);
});

test('a pinned column stands right beside the one before it after that one changes its width', async ({ page }) => {
  await openScreen(page, 'table-permissions');
  await byId(page, 'permissions-scroll').evaluate((el) => el.scrollTo(400, 0));
  const pinned = page.locator('[data-testid="permissions"] thead [data-pinned]');
  const gap = async () => {
    const [first, second] = await Promise.all([pinned.nth(0).boundingBox(), pinned.nth(1).boundingBox()]);
    return Math.abs(first.x + first.width - second.x);
  };
  expect(await gap()).toBeLessThanOrEqual(1);
  await pinned.nth(0).evaluate((cell) => (cell.style.width = '22rem'));
  await expect.poll(gap).toBeLessThanOrEqual(1);
});

test('a row that grows tall deep in a long list stays where it is on the screen', async ({ page }) => {
  await openPart(page, 'virtual-rows');
  const area = page.locator('[data-example="virtual-rows-thousands"] [data-part="table-scroll"]');
  await area.evaluate((el) => el.scrollTo(0, el.scrollHeight / 2));
  await page.waitForTimeout(300);
  /** The drawn row across the middle of the area, by its place in the list. */
  const index = await area.evaluate((el) => {
    const { top, height } = el.getBoundingClientRect();
    const middle = top + height / 2;
    const rows = [...el.querySelectorAll('tr[data-part="table-row"]')];
    return rows.find((row) => row.getBoundingClientRect().bottom > middle).getAttribute('aria-rowindex');
  });
  const row = area.locator(`tr[aria-rowindex="${index}"]`);
  const topOf = () => row.evaluate((el) => el.getBoundingClientRect().top);
  const before = await topOf();
  await row.evaluate((el) => (el.style.height = '900px'));
  await page.waitForTimeout(300);
  await expect(row).toHaveCount(1);
  expect(Math.abs((await topOf()) - before)).toBeLessThanOrEqual(2);
});

test('Shift and Space on a second header adds its column to the sort', async ({ page }) => {
  await openScreen(page, 'table-plain', 'light', '?delay=0');
  const header = (name) => page.locator('[data-testid="plain"] thead').getByRole('button', { name });
  await header('Name').focus();
  await page.keyboard.press('Space');
  await expect(header('Name')).toHaveAttribute('aria-description', 'Sorted ascending');
  await header('Status').focus();
  await page.keyboard.press('Shift+Space');
  await expect(header('Status')).toHaveAttribute('aria-description', 'Sorted ascending, 2 of 2');
});

test('Clear all on the filter chips keeps focus where the chips were: the next Tab goes on from there', async ({ page }) => {
  await openScreen(page, 'table-working');
  await byId(page, 'working-status').selectOption('Open');
  await byId(page, 'working-chips-clear').focus();
  await page.keyboard.press('Enter');
  await expect(byId(page, 'working-chips-clear')).toHaveCount(0);
  await expect(page.locator('nas-filter-chips')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(byId(page, 'working-scroll')).toBeFocused();
});

test('the plain list by keyboard: Tab reaches a row by its name, Enter opens it, the next Tab the next row', async ({ page }) => {
  await openScreen(page, 'table-plain');
  await byId(page, 'push-refresh').focus();
  // The scroll area, then the three sorting headers, then the first row's name: no arrow key, only Tab.
  const first = page.locator('[data-testid="plain-row-r1"] [nasTableRowLink]');
  for (let i = 0; i < 5; i += 1) await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(byId(page, 'plain-opened')).toHaveText((await first.textContent()).trim());
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-testid="plain-row-r2"] [nasTableRowLink]')).toBeFocused();
});

test('the working list by keyboard: search, a chip, a pick, a star, a row opened in its panel, a confirmation, a toast', async ({
  page,
}) => {
  await openScreen(page, 'table-working');
  await byId(page, 'working-search').focus();
  await page.keyboard.type('Order 00');
  await expect(page.locator('[data-part="filter-chip"]')).toHaveText(['Search: Order 00']);
  await expect(page.locator('tr[data-testid^="working-row-"]').first()).toContainText('Order 00');
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-part="filter-chip-remove"]')).toBeFocused();
  // Into the table: the status and team filter slots, then the header's box, then the first row's box, its star and its name.
  const row = page.locator('tr[data-testid^="working-row-"]').first();
  await row.locator('[data-part="row-select"]').focus();
  await page.keyboard.press('Space');
  await expect(byId(page, 'working-bar')).toContainText('1 picked');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await expect(row.locator('button[aria-pressed]')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Tab');
  await expect(row.locator('[nasTableRowLink]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(byId(page, 'working-panel')).toHaveAttribute('open', '');
  await settled(page);
  await byId(page, 'working-delete').focus();
  await page.keyboard.press('Enter');
  const act = page.locator('[data-part="confirm-act"]');
  await expect(act).toBeVisible();
  await act.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('nas-toast-host [data-part="toast"]').filter({ hasText: 'deleted' })).toBeVisible();
});

test('the permission table by keyboard: search keeps the headings, a heading closes and opens, a box ticks with its name', async ({
  page,
}) => {
  await openScreen(page, 'table-permissions');
  await byId(page, 'permissions-search').focus();
  await page.keyboard.type('export');
  await expect(page.locator('tr[data-testid^="permissions-group:"]')).toHaveCount(8);
  await expect(page.locator('tr[data-testid^="permissions-row-"]')).toHaveCount(8);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const heading = page.locator('tr[data-testid="permissions-group:Billing"] button');
  await expect(heading).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(heading).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Enter');
  await expect(heading).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  const box = page.getByRole('checkbox', { name: 'Export billing, Owner, Read' });
  await expect(box).toBeFocused();
  const was = await box.isChecked();
  await page.keyboard.press('Space');
  expect(await box.isChecked()).toBe(!was);
});

test('the matching table by keyboard: ten rows finished with a refresh pushed mid-way, no keystroke lost, the refresh run on leaving', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await openScreen(page, 'table-matching');
  /** Opens one cell's select from the keyboard, types into its search, and picks; focus comes back to the select. */
  const pick = async (level, r, value) => {
    const trigger = byId(page, `matching-${level}-m${r}`);
    await expect(trigger).toBeEnabled();
    await expect(trigger).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('[data-part="select-search"]')).toBeFocused();
    await page.keyboard.type(value);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(trigger).toContainText(value);
    await expect(trigger).toBeFocused();
  };
  /** Tab to the next cell's control, once it may take focus. */
  const next = async (id) => {
    await expect(byId(page, id)).toBeEnabled();
    await page.keyboard.press('Tab');
    await expect(byId(page, id)).toBeFocused();
  };
  await page.locator('[data-testid="matching-row-m1"] [cdkDragHandle]').focus();
  for (let r = 1; r <= 10; r += 1) {
    if (r > 1) await page.keyboard.press('Tab');
    await next(`matching-region-m${r}`);
    await pick('region', r, 'Asia');
    if (r === 5) {
      // The server pushes a refresh while a person is in the middle of a row: it waits, and the row stays under their hands.
      await page.evaluate(() => document.dispatchEvent(new CustomEvent('demo-push')));
      await page.waitForTimeout(400);
      await expect(byId(page, 'matching-row-m5')).toBeVisible();
    }
    await next(`matching-country-m${r}`);
    await pick('country', r, 'Japan');
    await next(`matching-city-m${r}`);
    await pick('city', r, 'Osaka');
    await next(`matching-site-m${r}`);
    await pick('site', r, 'Hall 10');
    await next(`matching-approve-m${r}`);
    await page.keyboard.press('Space');
    await expect(byId(page, `matching-approve-m${r}`)).toBeChecked();
  }
  for (let r = 1; r <= 10; r += 1) {
    await expect(byId(page, `matching-site-m${r}`)).toContainText('Hall 10');
    await expect(byId(page, `matching-approve-m${r}`)).toBeChecked();
  }
  // Leaving the table runs the held refresh once: the fifty newer matches take the first page.
  await byId(page, 'matching-pages-page-1').focus();
  await expect(byId(page, 'matching-pages-page-1')).toBeFocused();
  await expect(byId(page, 'matching-row-m251')).toBeVisible();
  await expect(byId(page, 'matching-held')).toHaveText('');
});

test("axe with a row's menu, a right-click menu and the side panel open", once, async ({ page }) => {
  const found = [];
  await openScreen(page, 'table-working');
  await byId(page, 'working-more-r1').click();
  await expect(byId(page, 'working-more-r1-panel')).toBeVisible();
  await settled(page);
  found.push(...(await axe(page)).map((line) => `row menu: ${line}`));
  await page.keyboard.press('Escape');
  await byId(page, 'working-row-r2').locator('td').nth(4).click({ button: 'right' });
  await expect(page.locator('[data-part="context-menu"]')).toBeVisible();
  await settled(page);
  found.push(...(await axe(page)).map((line) => `right-click: ${line}`));
  await page.keyboard.press('Escape');
  await byId(page, 'working-row-r3').locator('[nasTableRowLink]').click();
  await expect(byId(page, 'working-panel')).toHaveAttribute('open', '');
  await settled(page);
  found.push(...(await axe(page)).map((line) => `side panel: ${line}`));
  expect(found).toEqual([]);
});

for (const screen of TABLE_SCREENS) {
  test(`axe: ${screen} in each test theme`, once, async ({ page }) => {
    test.setTimeout(180_000);
    const found = [];
    for (const theme of THEMES) {
      await openScreen(page, screen, theme);
      found.push(...(await axe(page)).map((line) => `${theme}: ${line}`));
    }
    expect(found).toEqual([]);
  });
}

test('the permission table right to left: its pinned columns at the right edge, the rest scrolling under them', async ({ page }) => {
  await openScreen(page, 'table-permissions', 'light', '?dir=rtl');
  const area = byId(page, 'permissions-scroll');
  const edge = await area.evaluate((el) => Math.round(el.getBoundingClientRect().right));
  const firstPinned = page.locator('[data-testid="permissions"] thead [data-pinned]').first();
  await area.evaluate((el) => el.scrollTo(-el.scrollWidth, 0));
  await settled(page);
  const pinnedRight = await firstPinned.evaluate((el) => Math.round(el.getBoundingClientRect().right));
  expect(Math.abs(pinnedRight - edge), 'the first pinned column stands at the right edge').toBeLessThanOrEqual(2);
  expect(await area.evaluate((el) => el.scrollLeft), 'the rest scrolled toward the left, under the pinned columns').toBeLessThan(-100);
  await page.screenshot({ path: `${outFolder('table-screens')}/table-permissions--rtl--${test.info().project.name}.png` });
});

test('each table screen shot at 1440 and 390, in the example theme and dark', once, async ({ page }) => {
  test.setTimeout(180_000);
  for (const screen of TABLE_SCREENS) {
    for (const theme of ['nas-example', 'dark']) {
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
        await openScreen(page, screen, theme);
        await page.screenshot({ path: `${outFolder('table-screens')}/${screen}--${theme}--${width}.png` });
      }
    }
  }
});
