/**
 * The browser scripts of a list in blocks mode and of a long grouped list, on the demo's two screens for them: a jump anywhere in
 * a hundred thousand rows lands on the row the server has there, in two requests at most; a scrollbar dragged through the list
 * reads where it stops; a page dropped for the limit on pages comes back when it is shown, a row picked on it still picked; the
 * header's box picks every row the server holds; a page that fails says so and Retry reads it; a million rows, taller than a
 * browser draws, reach their last row; ten thousand grouped rows are a window of headings and rows. Each screen is shot for the
 * evidence folder.
 */
import { expect, test } from '@playwright/test';
import { DEMO, axe, collectErrors, outFolder, settled } from './lane.mjs';

/** A test that reads the same in any browser (axe, a shot) runs in one: the other browsers' lanes leave it out by this tag. */
const once = { tag: '@once' };

const byId = (page, id) => page.locator(`[data-testid="${id}"]`);

/** Opens the list scrolled anywhere, its first rows drawn. */
async function openList(page, query = '') {
  await page.goto(`${DEMO}/table-anywhere${query}`);
  await page.locator('[data-demo-part="table-anywhere"]').waitFor();
  await page.locator('tr[data-part="table-row"]').first().waitFor();
  await settled(page);
}

/** What the screen's status says: how many requests the server has had, and how many rows are on hand. */
async function status(page) {
  const [, requests, onHand] = /(\d+) requests, (\d+) of/.exec((await byId(page, 'anywhere-read').textContent()) ?? '') ?? [];
  return { requests: Number(requests), onHand: Number(onHand) };
}

/** The numbers of the entries drawn, in order. */
const numbers = (page) =>
  page
    .locator('tr[data-part="table-row"]')
    .evaluateAll((rows) => rows.map((row) => Number(row.getAttribute('data-testid').replace('anywhere-row-', ''))));

/** The number of the entry drawn just under the header, or `null` while the rows for the scroll have not drawn. */
const atTop = (page) =>
  page.evaluate(() => {
    const area = document.querySelector('[data-testid="anywhere-scroll"]');
    const line = area.querySelector('thead').getBoundingClientRect().bottom + 4;
    const across = (row) => row.getBoundingClientRect().top <= line && row.getBoundingClientRect().bottom > line;
    const row = [...area.querySelectorAll('tr[data-part="table-row"]')].find(across);
    return row ? Number(row.getAttribute('data-testid').replace('anywhere-row-', '')) : null;
  });

/** Waits until the rows for the scroll have drawn and no place near the screen waits for its row. */
async function landed(page) {
  // A scroll is told a frame later, and its rows drawn after that: an entry stands under the header once they are.
  await expect.poll(() => atTop(page), { message: 'the rows for the scroll have drawn' }).not.toBeNull();
  await expect
    .poll(() => page.locator('tr[data-part="virtual-placeholder"]').count(), { message: 'every row near the screen has landed' })
    .toBe(0);
  await settled(page);
}

test('a jump half way down a hundred thousand rows lands on the row the server has there, in two requests at most', async ({ page }) => {
  const errors = collectErrors(page);
  await openList(page);
  const area = byId(page, 'anywhere-scroll');
  await expect(byId(page, 'anywhere'), 'the header row and the whole list, from its first answer').toHaveAttribute(
    'aria-rowcount',
    '100001',
  );
  expect(await area.evaluate((el) => el.scrollHeight), 'as tall as the whole list').toBeGreaterThan(100_000 * 30);
  expect((await status(page)).onHand, 'with one page read').toBe(100);

  const before = (await status(page)).requests;
  await area.evaluate((el) => el.scrollTo(0, (el.scrollHeight - el.clientHeight) / 2));
  await landed(page);
  expect((await status(page)).requests - before, 'the one or two pages under the rows near the screen').toBeLessThanOrEqual(2);
  expect(Math.abs((await atTop(page)) - 50_000), 'the middle of the list').toBeLessThan(60);
  const places = await page
    .locator('tr[data-part="table-row"]')
    .evaluateAll((rows) =>
      rows.map((row) => [Number(row.getAttribute('aria-rowindex')), Number(row.getAttribute('data-testid').replace('anywhere-row-', ''))]),
    );
  expect(places.length).toBeGreaterThan(10);
  expect(
    places.every(([index, n]) => index === n + 1),
    'each row is its place after the header',
  ).toBe(true);
  expect(await page.locator('tr').count(), 'a window of the rows, not the list').toBeLessThan(200);

  await area.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await landed(page);
  expect((await numbers(page)).at(-1), 'the last entry of the list').toBe(100_000);
  expect((await status(page)).onHand, 'and only the pages it showed were read').toBeLessThanOrEqual(500);
  expect(errors).toEqual([]);
});

test('a scrollbar dragged through the list reads where it stops, not every page it passes', async ({ page }) => {
  // The list waits a second for the drag to stop: longer than any frame of a slow machine, which would pass for a stop.
  await openList(page, '?wait=1000');
  const area = byId(page, 'anywhere-scroll');
  const before = (await status(page)).requests;
  await area.evaluate(async (el) => {
    const to = (el.scrollHeight - el.clientHeight) * 0.8;
    for (let step = 1; step <= 60; step += 1) {
      el.scrollTop = (to * step) / 60;
      await new Promise((done) => requestAnimationFrame(done));
    }
  });
  await landed(page);
  expect((await status(page)).requests - before, 'the page it set out for, and the one or two where it stopped').toBeLessThanOrEqual(3);
  expect(Math.abs((await atTop(page)) - 80_000)).toBeLessThan(80);
});

test('with a limit on the pages kept, a page dropped comes back when it is shown, and a row picked on it is still picked', async ({
  page,
}) => {
  await openList(page, '?max=3');
  const area = byId(page, 'anywhere-scroll');
  const box = page.locator('[data-testid="anywhere-row-3"] input');
  await box.check();
  await expect(byId(page, 'anywhere-picked')).toHaveText('1 picked');
  for (const share of [0.2, 0.4, 0.6, 0.8]) {
    await area.evaluate((el, at) => el.scrollTo(0, el.scrollHeight * at), share);
    await landed(page);
  }
  expect((await status(page)).onHand, 'three pages of a hundred at most').toBeLessThanOrEqual(300);
  await expect(byId(page, 'anywhere-row-3'), 'its page was dropped').toHaveCount(0);
  const before = (await status(page)).requests;
  await area.evaluate((el) => el.scrollTo(0, 0));
  await landed(page);
  expect((await status(page)).requests - before, 'read again').toBe(1);
  await expect(box).toBeChecked();
  await expect(byId(page, 'anywhere-row-3')).toHaveAttribute('data-selected', 'true');
  await expect(byId(page, 'anywhere-picked')).toHaveText('1 picked');
});

test('the header box picks every entry the server holds; a filter and a sort are each one request, made by the server', async ({
  page,
}) => {
  await openList(page);
  await byId(page, 'anywhere-every').check();
  await expect(byId(page, 'anywhere-picked')).toHaveText('100000 picked');
  await page.locator('[data-testid="anywhere-row-2"] input').uncheck();
  await expect(byId(page, 'anywhere-picked'), 'every entry but the one taken out').toHaveText('99999 picked');

  let before = (await status(page)).requests;
  await byId(page, 'anywhere-status').selectOption('Done');
  await expect(byId(page, 'anywhere'), 'a third of the list, and the header row').toHaveAttribute('aria-rowcount', '33334');
  await landed(page);
  expect((await status(page)).requests - before).toBe(1);
  expect((await numbers(page)).slice(0, 3)).toEqual([2, 5, 8]);
  await expect(byId(page, 'anywhere-picked'), 'a pick of every matching entry ends with the filter it was made under').toHaveText(
    '0 picked',
  );

  const header = page.locator('[data-testid="anywhere"] thead').getByRole('button', { name: 'No' });
  await header.click();
  await expect(header).toHaveAttribute('aria-description', 'Sorted ascending');
  before = (await status(page)).requests;
  await header.click();
  await expect(header).toHaveAttribute('aria-description', 'Sorted descending');
  await expect.poll(async () => (await numbers(page))[0], { message: 'the last entry of that status first' }).toBe(99_998);
  expect((await status(page)).requests - before).toBe(1);
});

test('a page that cannot be read says so, the places it left still waiting, and Retry reads it', async ({ page }) => {
  await openList(page);
  const area = byId(page, 'anywhere-scroll');
  await byId(page, 'anywhere-fail').click();
  await area.evaluate((el) => el.scrollTo(0, (el.scrollHeight - el.clientHeight) / 2));
  const line = page.locator('[data-part="table-kept-error"]');
  await expect(line).toBeVisible();
  expect(await page.locator('tr[data-part="virtual-placeholder"]').count(), 'the places of the page that failed').toBeGreaterThan(0);
  const before = (await status(page)).requests;
  await byId(page, 'anywhere-state-kept-retry').click();
  await landed(page);
  await expect(line).toHaveCount(0);
  expect((await status(page)).requests - before, 'the page that failed, and no other').toBe(1);
});

test('a million rows, taller than a browser draws, reach their last row; half way is the middle; a screen turns by a screen', async ({
  page,
}) => {
  await openList(page, '?rows=1000000');
  const area = byId(page, 'anywhere-scroll');
  await expect(byId(page, 'anywhere')).toHaveAttribute('aria-rowcount', '1000001');
  await area.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await landed(page);
  expect((await numbers(page)).at(-1), 'the last entry').toBe(1_000_000);
  const foot = await page
    .locator('tr[data-part="table-row"]')
    .last()
    .evaluate((row) => row.getBoundingClientRect().bottom);
  const edge = await area.evaluate((el) => el.getBoundingClientRect().bottom);
  expect(foot, 'standing at the foot of the area, in view').toBeLessThanOrEqual(edge + 1);
  expect(foot).toBeGreaterThan(edge - 80);

  await area.evaluate((el) => el.scrollTo(0, (el.scrollHeight - el.clientHeight) / 2));
  await landed(page);
  expect(Math.abs((await atTop(page)) - 500_000), 'half way down the scroll is half way down the list').toBeLessThan(500);

  await area.focus();
  const was = await atTop(page);
  const screen = await area.evaluate((el) =>
    Math.floor((el.clientHeight - el.querySelector('thead').offsetHeight) / el.querySelector('tr[data-part="table-row"]').offsetHeight),
  );
  await page.keyboard.press('PageDown');
  await expect.poll(() => atTop(page), { message: 'Page Down moves the rows on' }).toBeGreaterThan(was);
  await landed(page);
  const turned = (await atTop(page)) - was;
  expect(turned, 'by a screen of rows at most').toBeLessThanOrEqual(screen);
  expect(turned, 'and most of one').toBeGreaterThan(screen / 2);
  await page.keyboard.press('PageUp');
  await landed(page);
  // A squeezed list moves by parts of a pixel, so the way back may end a row from where it began.
  await expect.poll(async () => Math.abs((await atTop(page)) - was), { message: 'and Page Up back' }).toBeLessThanOrEqual(1);
});

test('ten thousand grouped rows are a window of headings and rows, each at its place among them all', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${DEMO}/table-grouped-long`);
  await page.locator('[data-demo-part="table-grouped-long"]').waitFor();
  await page.locator('tr[data-part="table-row"]').first().waitFor();
  await settled(page);
  const area = byId(page, 'grouped-scroll');
  const all = async () => Number(((await byId(page, 'grouped-shown').textContent()) ?? '').trim().split(' ')[0]);
  const whole = await all();
  expect(whole, 'the 10,000 records and their headings').toBeGreaterThan(10_000);
  expect(await page.locator('tr').count(), 'a window of them').toBeLessThan(200);
  await expect(byId(page, 'grouped')).toHaveAttribute('aria-rowcount', String(whole + 1));
  const drawn = () =>
    page
      .locator('tr[data-part="table-row"]')
      .evaluateAll((rows) => rows.map((row) => ({ index: Number(row.getAttribute('aria-rowindex')), heading: !!row.querySelector('th') })));
  expect((await drawn()).slice(0, 3), 'a team, its first owner, a record').toEqual([
    { index: 2, heading: true },
    { index: 3, heading: true },
    { index: 4, heading: false },
  ]);

  await area.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect.poll(async () => (await drawn()).at(-1)?.index, { message: 'the last row of them all' }).toBe(whole + 1);
  const end = await drawn();
  expect(
    end.every((row, at) => at === 0 || row.index === end[at - 1].index + 1),
    'each row the place after the one before it',
  ).toBe(true);

  await area.evaluate((el) => el.scrollTo(0, 0));
  await page.locator('tr[data-part="table-row"] th button').first().click();
  await expect.poll(all, { message: 'a team closed takes its owners and records out' }).toBeLessThan(whole - 1000);
  await expect(byId(page, 'grouped')).toHaveAttribute('aria-rowcount', String((await all()) + 1));
  expect(await page.locator('tr[data-part="table-row"] th button').first().getAttribute('aria-expanded')).toBe('false');
  expect(errors).toEqual([]);
});

test('axe over the list scrolled anywhere, half way down with rows waiting, and over the long grouped list', once, async ({ page }) => {
  await openList(page, '?delay=400');
  const area = byId(page, 'anywhere-scroll');
  await area.evaluate((el) => el.scrollTo(0, (el.scrollHeight - el.clientHeight) / 2));
  await expect(page.locator('tr[data-part="virtual-placeholder"]').first()).toBeAttached();
  expect(await axe(page), 'while the rows wait').toEqual([]);
  await landed(page);
  expect(await axe(page)).toEqual([]);
  await page.screenshot({ path: `${outFolder('table-screens')}/table-anywhere--light.png` });
  await page.goto(`${DEMO}/table-grouped-long`);
  await page.locator('tr[data-part="table-row"]').first().waitFor();
  await settled(page);
  expect(await axe(page)).toEqual([]);
  await page.screenshot({ path: `${outFolder('table-screens')}/table-grouped-long--light.png` });
});
