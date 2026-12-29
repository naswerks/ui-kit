/**
 * The wide table's browser scripts, in Chromium, on the demo's wide table: 10,000 rows of 200 columns drawn as a window of both.
 * At each place it is scrolled to, the far end among them, every drawn cell holds its own row's and column's value, the table
 * holds fewer than 800 elements, the pinned column stays at the start edge and the scroll width stays as it is; the same right to
 * left; every column in print; a column that holds focus kept through a scroll away and back and through a scroll past it, and
 * resized by its handle from there; a column's edge dragged; axe in each test theme. The control draws every column of the same
 * table. The screen is shot for the evidence folder.
 */
import { expect, test } from '@playwright/test';
import { DEMO, THEMES, axe, collectErrors, outFolder, pickTheme, settled } from './lane.mjs';

/** The name column, and 200 measures of 136 pixels each. */
const NAME_PX = 160;
const MEASURE_PX = 136;
const WIDE_PX = NAME_PX + 200 * MEASURE_PX;

const byId = (page, id) => page.locator(`[data-testid="${id}"]`);
const headerCell = (page, index) => page.locator(`[data-testid="wide"] thead th[aria-colindex="${index}"]`);

/** Opens the wide table under a theme, its first rows drawn. */
async function openWide(page, query = '', theme = 'light') {
  await page.goto(`${DEMO}/table-wide${query}`);
  await page.locator('[data-demo-part="table-wide"]').waitFor();
  await pickTheme(page, theme);
  await page.mouse.move(0, 0);
  await page.locator('[data-testid="wide"] tr[data-part="table-row"]').first().waitFor();
  await settled(page);
}

/**
 * The wide table as it is drawn now. `wrong` names each cell whose text is not the value of its row (`aria-rowindex`) and its
 * column (`aria-colindex`), and each row that draws other cells than the header; `blank` is how many pixels of a gap show beside
 * the pinned column, where a drawn column belongs; `pinned` is how far the pinned column stands from the area's start edge.
 */
const reading = (page) =>
  page.evaluate(() => {
    const area = document.querySelector('[data-testid="wide-scroll"]');
    const table = document.querySelector('[data-testid="wide"]');
    const rtl = getComputedStyle(table).direction === 'rtl';
    const box = area.getBoundingClientRect();
    const head = table.tHead.rows[0];
    const hidden = (cell) => cell.getAttribute('aria-hidden') === 'true';
    const indexOf = (cell) => Number(cell.getAttribute('aria-colindex'));
    const wrong = [];
    for (const cell of head.cells) {
      if (hidden(cell)) continue;
      const want = indexOf(cell) === 1 ? 'Name' : `Measure ${indexOf(cell) - 1}`;
      if (cell.textContent.trim() !== want) wrong.push(`the header of column ${indexOf(cell)} reads ${cell.textContent.trim()}`);
    }
    const drawn = [...head.cells].map((cell) => (hidden(cell) ? 'gap' : cell.getAttribute('aria-colindex'))).join();
    const rows = [...table.querySelectorAll('tbody tr[data-part="table-row"]')];
    const numbers = rows.map((row) => Number(row.getAttribute('aria-rowindex')) - 1);
    rows.forEach((row, at) => {
      const number = numbers[at];
      if ([...row.cells].map((cell) => (hidden(cell) ? 'gap' : cell.getAttribute('aria-colindex'))).join() !== drawn)
        wrong.push(`row ${number} draws other columns than the header`);
      for (const cell of row.cells) {
        if (hidden(cell)) continue;
        const want = indexOf(cell) === 1 ? `Reading ${number}` : String(number * 1000 + indexOf(cell) - 1);
        if (cell.textContent.trim() !== want) wrong.push(`row ${number}, column ${indexOf(cell)} reads ${cell.textContent.trim()}`);
      }
    });
    const pinned = head.cells[0].getBoundingClientRect();
    const under = rows.find((row) => row.getBoundingClientRect().top > box.top + 60)?.cells[0].getBoundingClientRect() ?? pinned;
    // Where a drawn column belongs: from the pinned column to the area's end edge.
    const [low, high] = rtl ? [box.left, pinned.left] : [pinned.right, box.right];
    const blank = [...head.cells]
      .filter((cell) => hidden(cell))
      .map((gap) => gap.getBoundingClientRect())
      .reduce((most, gap) => Math.max(most, Math.min(gap.right, high) - Math.max(gap.left, low)), 0);
    const columns = [...head.cells].filter((cell) => !hidden(cell) && indexOf(cell) > 1).map(indexOf);
    return {
      wrong: wrong.slice(0, 6),
      blank: Math.round(blank),
      elements: table.querySelectorAll('*').length,
      rows: rows.length,
      inView: rows.filter((row) => row.getBoundingClientRect().bottom > box.top + 60 && row.getBoundingClientRect().top < box.bottom)
        .length,
      firstRow: Math.min(...numbers),
      lastRow: Math.max(...numbers),
      columns: columns.length,
      firstColumn: Math.min(...columns),
      lastColumn: Math.max(...columns),
      scrollWidth: area.scrollWidth,
      pinned: [pinned, under].map((cell) => Math.round(rtl ? box.right - cell.right : cell.left - box.left)),
    };
  });

/** Scrolls the area to a place, `end` for as far as it goes, and waits until the columns and rows for it are drawn. */
async function scrollWide(page, across, down, rtl = false) {
  await byId(page, 'wide-scroll').evaluate(
    (el, [x, y, sign]) => el.scrollTo(sign * (x === 'end' ? el.scrollWidth : x), y === 'end' ? el.scrollHeight : y),
    [across, down, rtl ? -1 : 1],
  );
  await expect
    .poll(async () => (({ blank, inView }) => [blank, inView > 5])(await reading(page)), {
      message: `the columns and the rows for ${across} across, ${down} down are drawn`,
    })
    .toEqual([0, true]);
  await settled(page);
  return reading(page);
}

/** The header cell focus is in: its column, how far it stands past the first measure's start edge, its width, and whether it is moved. */
const held = (page) =>
  page.evaluate(() => {
    const cell = document.activeElement?.closest('[data-testid="wide"] th');
    if (!cell) return null;
    const first = document.querySelector('[data-testid="wide"] thead [data-part="column-gap"]').getBoundingClientRect();
    const box = cell.getBoundingClientRect();
    return {
      index: cell.getAttribute('aria-colindex'),
      place: Math.round(box.left - first.left),
      width: Math.round(box.width),
      moved: cell.style.transform !== '',
    };
  });

for (const rtl of [false, true]) {
  test(`10,000 rows of 200 columns${rtl ? ', right to left' : ''}: a window of both, each cell its own row and column, to the far end and back`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors = collectErrors(page);
    await openWide(page, rtl ? '?dir=rtl' : '');
    expect((await byId(page, 'wide-loaded').textContent()).trim()).toBe('10000 readings of 200 measures');
    expect(await byId(page, 'wide').getAttribute('aria-colcount'), 'the name and the 200 measures').toBe('201');
    const seen = [];
    for (const [across, down] of [
      [0, 0],
      [4000, 3000],
      [13_000, 150_000],
      ['end', 'end'],
      [9000, 0],
      [0, 0],
    ]) {
      const now = await scrollWide(page, across, down, rtl);
      const at = `${across} across, ${down} down`;
      expect(now.wrong, `${at}: every drawn cell is its own row's and column's`).toEqual([]);
      expect(now.elements, `${at}: the elements in the table`).toBeLessThan(800);
      expect(now.columns, `${at}: a window of the columns`).toBeLessThan(16);
      expect(now.columns, at).toBeGreaterThan(5);
      expect(
        Math.max(...now.pinned.map(Math.abs)),
        `${at}: the pinned column stands at the start edge, in the header and in a row`,
      ).toBeLessThanOrEqual(2);
      seen.push({ at, ...now });
      if (across === 4000) await page.screenshot({ path: `${outFolder('table-screens')}/table-wide--${rtl ? 'rtl' : 'ltr'}.png` });
    }
    expect(
      seen.map((now) => now.scrollWidth),
      'the scroll width is the width of every column, wherever the window is',
    ).toEqual(seen.map(() => WIDE_PX));
    const [start, , middle, end] = seen;
    expect([start.firstColumn, start.firstRow], 'at the start: the first measure, the first reading').toEqual([2, 1]);
    expect(middle.firstColumn, 'the window moved across').toBeGreaterThan(80);
    expect(middle.firstRow, 'and down').toBeGreaterThan(1000);
    expect([end.lastColumn, end.lastRow], 'at the far end: the last measure, the last reading').toEqual([201, 10_000]);
    expect(errors).toEqual([]);
  });
}

test('the control: drawn as far past the screen as every column reaches, the same table holds thousands of elements', async ({ page }) => {
  await openWide(page, '?overscan=30000');
  const all = await reading(page);
  expect([all.columns, all.wrong], 'every measure drawn, each cell its own').toEqual([200, []]);
  expect(all.elements, 'the elements in the table with every column drawn').toBeGreaterThan(4000);
});

test('in print media the wide table draws every column of every row it holds, and a window again after it', async ({ page }) => {
  const errors = collectErrors(page);
  await openWide(page, '?rows=40');
  const columns = () => page.locator('[data-testid="wide"] thead th[aria-colindex]').count();
  expect(await columns(), 'a window on screen').toBeLessThan(20);
  await page.emulateMedia({ media: 'print' });
  await expect.poll(columns, { message: 'in print the name and every measure' }).toBe(201);
  const printed = await reading(page);
  expect([printed.wrong, printed.rows, printed.columns, printed.lastColumn]).toEqual([[], 40, 200, 201]);
  expect(
    await page
      .locator('[data-testid="wide"] [data-part="column-gap"]')
      .evaluateAll((gaps) => gaps.map((gap) => gap.getBoundingClientRect().width)),
    'no gap stands for a column',
  ).toEqual(Array.from({ length: 82 }, () => 0));
  await page.emulateMedia({ media: 'screen' });
  await expect.poll(columns, { message: 'the window is back' }).toBeLessThan(20);
  expect(errors).toEqual([]);
});

test('a column that holds focus stays, in its own place, through a scroll away and back, and is resized from there', async ({ page }) => {
  const errors = collectErrors(page);
  await openWide(page);
  const area = byId(page, 'wide-scroll');
  await headerCell(page, 6).locator('[data-part="column-resize-handle"]').focus();
  expect(await held(page), 'measure 5, after four measures').toEqual({
    index: '6',
    place: 4 * MEASURE_PX,
    width: MEASURE_PX,
    moved: false,
  });

  const away = await scrollWide(page, 15_000, 0);
  expect(away.firstColumn, 'the column in focus is drawn before the window').toBe(6);
  expect([away.wrong, away.scrollWidth], 'and every cell is still its own').toEqual([[], WIDE_PX]);
  expect(away.elements).toBeLessThan(800);
  await page.screenshot({ path: `${outFolder('table-screens')}/table-wide--held.png` });
  expect(await held(page), 'focus is where it was, the column in its own place').toEqual({
    index: '6',
    place: 4 * MEASURE_PX,
    width: MEASURE_PX,
    moved: true,
  });
  expect(await axe(page), 'axe, with a column held outside the window').toEqual([]);

  // The handle's arrow key makes the column one step wider: the page keeps the width, and the table is as much wider.
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => area.evaluate((el) => el.scrollWidth), { message: 'the table is 16 pixels wider' }).toBe(WIDE_PX + 16);
  expect(await held(page)).toEqual({ index: '6', place: 4 * MEASURE_PX, width: MEASURE_PX + 16, moved: true });
  expect((await reading(page)).blank, 'the window is still drawn where the screen is').toBe(0);

  const back = await scrollWide(page, 0, 0);
  expect([back.firstColumn, back.wrong]).toEqual([2, []]);
  expect(await held(page), 'back in the window, focus still in it').toEqual({
    index: '6',
    place: 4 * MEASURE_PX,
    width: MEASURE_PX + 16,
    moved: false,
  });
  expect(
    await headerCell(page, 7).evaluate((cell) => Math.round(cell.getBoundingClientRect().width)),
    'its neighbor as wide as before',
  ).toBe(MEASURE_PX);
  expect(errors).toEqual([]);
});

test('a column that holds focus keeps it when one scroll takes the window from one side of it to the other', async ({ page }) => {
  const errors = collectErrors(page);
  await openWide(page);
  await scrollWide(page, 13_000, 0);
  await headerCell(page, 101).locator('[data-part="column-resize-handle"]').focus();
  const own = { index: '101', place: 99 * MEASURE_PX, width: MEASURE_PX };
  expect(await held(page), 'measure 100, after 99 measures').toEqual({ ...own, moved: false });

  const before = await scrollWide(page, 0, 0);
  expect([before.firstColumn, before.lastColumn], 'the window at the start, and the column in focus drawn after it').toEqual([2, 101]);
  expect(await held(page)).toEqual({ ...own, moved: true });

  const after = await scrollWide(page, 25_000, 0);
  expect(after.firstColumn, 'the window past it in one scroll: the column is drawn before it').toBe(101);
  expect(await held(page), 'focus is still in it, and it stands in its own place').toEqual({ ...own, moved: true });
  expect([after.wrong, after.scrollWidth]).toEqual([[], WIDE_PX]);
  expect(after.elements).toBeLessThan(800);

  const back = await scrollWide(page, 13_000, 0);
  expect(await held(page), 'in the window again').toEqual({ ...own, moved: false });
  expect(back.wrong).toEqual([]);
  expect(errors).toEqual([]);
});

test("a column's edge dragged: the column follows the pointer, the others keep their widths, and the page keeps the width it is left at", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openWide(page);
  const area = byId(page, 'wide-scroll');
  const cell = headerCell(page, 4);
  const wide = (th) => th.evaluate((el) => Math.round(el.getBoundingClientRect().width));
  /** The dragged column's width, its neighbor's, and the scroll width. */
  const widths = async () => [await wide(cell), await wide(headerCell(page, 5)), await area.evaluate((el) => el.scrollWidth)];
  /** Presses the handle of the column and moves the pointer `by` pixels across, the button still down. */
  const drag = async (by) => {
    const handle = await cell.locator('[data-part="column-resize-handle"]').boundingBox();
    const [x, y] = [handle.x + handle.width / 2, handle.y + handle.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + by / 2, y, { steps: 4 });
    await page.mouse.move(x + by, y, { steps: 4 });
  };
  expect(await widths()).toEqual([MEASURE_PX, MEASURE_PX, WIDE_PX]);

  await drag(-60);
  expect(await widths(), 'narrower, the button still down').toEqual([MEASURE_PX - 60, MEASURE_PX, WIDE_PX - 60]);
  await page.mouse.up();
  await settled(page);
  expect(await widths(), 'let go: the page kept the width').toEqual([MEASURE_PX - 60, MEASURE_PX, WIDE_PX - 60]);

  await drag(100);
  expect(await widths(), 'wider, the button still down').toEqual([MEASURE_PX + 40, MEASURE_PX, WIDE_PX + 40]);
  await page.mouse.up();
  await settled(page);
  expect(await widths(), 'let go').toEqual([MEASURE_PX + 40, MEASURE_PX, WIDE_PX + 40]);
  const drawn = await scrollWide(page, 9000, 0);
  expect([drawn.wrong, drawn.scrollWidth], 'and the window is right over the new widths').toEqual([[], WIDE_PX + 40]);
  expect(await page.locator('[data-part="column-resize-moves"]').count(), 'a drag opens no menu').toBe(0);
  expect(errors).toEqual([]);
});

test('axe: the wide table in each test theme, and right to left', async ({ page }) => {
  test.setTimeout(180_000);
  const found = [];
  for (const theme of THEMES) {
    await openWide(page, '', theme);
    found.push(...(await axe(page)).map((line) => `${theme}: ${line}`));
  }
  await openWide(page, '?dir=rtl');
  found.push(...(await axe(page)).map((line) => `right to left: ${line}`));
  expect(found).toEqual([]);
});
