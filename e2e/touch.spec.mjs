/**
 * The touch scripts, on a phone's screen with a finger for a pointer: what a drag, a swipe and a tap do on the parts that move
 * things, and the table and the record editor worked by tap and by a phone's keyboard. The finger is Chromium's own touch input, so
 * whether a move scrolls or drags is the browser's answer to the page, never the script's.
 */
import { expect, test } from '@playwright/test';
import { DEMO, collectErrors, openPart, settled } from './lane.mjs';

const byId = (page, id) => page.locator(`[data-testid="${id}"]`);
const example = (page, id) => page.locator(`[data-example="${id}"]`);

/** Opens a demo screen that is not a part's page. */
async function openScreen(page, screen, query = '') {
  await page.goto(`${DEMO}/${screen}${query}`);
  await page.locator(`[data-demo-part="${screen}"]`).waitFor();
  await settled(page);
}

/** The middle of a thing on the screen, scrolled into view first. */
async function middleOf(locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** One finger put down at a point, moved by `dx` and `dy` in steps a frame apart, and lifted. */
async function drag(page, from, { dx = 0, dy = 0 }) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y) }] });
  const STEPS = 12;
  await touch('touchStart', from.x, from.y);
  for (let step = 1; step <= STEPS; step += 1) {
    await touch('touchMove', from.x + (dx * step) / STEPS, from.y + (dy * step) / STEPS);
    await page.waitForTimeout(16);
  }
  await touch('touchEnd');
  await cdp.detach();
}

/** How far the page is scrolled down, whichever box of it scrolls. */
const pageScroll = (page) =>
  page.evaluate(() => [document.scrollingElement, ...document.querySelectorAll('main')].reduce((sum, box) => sum + box.scrollTop, 0));

test('the lane is a phone: a finger for a pointer, no hover, a narrow screen', async ({ page }) => {
  await openPart(page, 'splitter');
  expect(
    await page.evaluate(() => [
      window.matchMedia('(pointer: coarse)').matches,
      window.matchMedia('(hover: hover)').matches,
      window.innerWidth,
    ]),
  ).toEqual([true, false, 390]);
});

test('a row of tabs too long for a phone keeps its whole width and moves under a finger: no arrow takes room from a tab', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openPart(page, 'tabs');
  const docs = example(page, 'tabs-documents');
  const row = docs.getByRole('tablist');
  await expect.poll(() => row.evaluate((el) => el.scrollWidth > el.clientWidth + 1), 'the row holds more than it shows').toBe(true);
  for (const part of ['tabs-scroll-back', 'tabs-scroll-on']) await expect(docs.locator(`[data-part="${part}"]`)).toBeHidden();
  const [whole, shown] = [await docs.locator('[data-part="tabs-row"]').boundingBox(), await row.boundingBox()];
  expect(Math.abs(whole.width - shown.width), 'the tabs have the whole row').toBeLessThanOrEqual(1);
  await drag(page, await middleOf(row), { dx: -120 });
  await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(20);
  expect(errors).toEqual([]);
});

test('the splitter follows a finger on a phone held sideways, and the page stays still under it', async ({ page }) => {
  // Upright, a phone is narrower than the two panes' least sizes together, so there the splitter has nowhere to go.
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = collectErrors(page);
  await openPart(page, 'splitter');
  const separator = example(page, 'splitter-panes').getByRole('separator');
  const now = async () => Number(await separator.getAttribute('aria-valuenow'));
  const from = await middleOf(separator);
  const [was, scrolled] = [await now(), await pageScroll(page)];
  await drag(page, from, { dx: 80, dy: 30 });
  expect(await now(), 'the start pane grew').toBeGreaterThan(was);
  expect(await pageScroll(page), 'the page did not scroll').toBe(scrolled);
  expect(errors).toEqual([]);
});

test("a column widens under a finger on its header's edge", async ({ page }) => {
  await openPart(page, 'column-resize');
  const handle = example(page, 'column-resize-widths').getByRole('separator').first();
  const cell = handle.locator('xpath=ancestor::th[1]');
  const width = () => cell.evaluate((th) => th.getBoundingClientRect().width);
  const was = await width();
  await drag(page, await middleOf(handle), { dx: 60 });
  await expect.poll(async () => Math.round((await width()) - was), 'as wide as the finger moved').toBeGreaterThan(40);
  await expect(example(page, 'column-resize-widths').getByRole('status')).toContainText('px wide');
});

test('a finger on a handle moves an item down the reorder list; a finger on its words scrolls the page', async ({ page }) => {
  await openPart(page, 'reorder-list');
  const list = example(page, 'reorder-list-columns');
  const items = list.locator('[data-part="reorder-item"]');
  const names = async () => (await items.allInnerTexts()).map((text) => text.trim());
  const before = await names();
  await drag(page, await middleOf(byId(page, 'columns-handle-Name')), { dy: 90 });
  await expect.poll(names, 'the item left the first place').not.toEqual(before);
  const after = await names();
  expect(after[0]).not.toBe(before[0]);
  expect([...after].sort(), 'and none was lost').toEqual([...before].sort());

  const scrolled = await pageScroll(page);
  const words = await items.first().evaluate((item) => {
    const box = item.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  });
  await drag(page, words, { dy: scrolled > 0 ? 120 : -120 });
  expect(await names(), 'a finger on the words moves no item').toEqual(after);
});

test("a tap on a chip's remove button takes that option off, and the list stays shut", async ({ page }) => {
  const errors = collectErrors(page);
  await openPart(page, 'multi-select');
  const trigger = example(page, 'multi-select-removable').locator('[data-part="multi-select-trigger"]');
  await trigger.getByRole('button', { name: 'Remove Admin' }).tap();
  await expect(trigger.locator('.badge')).toHaveText(['Editor', 'Reader']);
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('[data-part="multi-select-list"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a row of tabs wider than a phone scrolls under a swipe, and a tap opens a tab', async ({ page }) => {
  await openPart(page, 'tabs');
  const docs = example(page, 'tabs-documents');
  const row = docs.getByRole('tablist');
  const picked = docs.getByRole('tab', { selected: true });
  const was = await picked.innerText();
  await row.scrollIntoViewIfNeeded();
  const box = await row.boundingBox();
  await drag(page, { x: box.x + box.width * 0.8, y: box.y + box.height / 2 }, { dx: -box.width * 0.5 });
  await expect.poll(() => row.evaluate((list) => list.scrollLeft)).toBeGreaterThan(20);
  expect(await picked.innerText(), 'a swipe opens no tab').toBe(was);
  const last = docs.getByRole('tab').last();
  await last.tap();
  await expect(last).toHaveAttribute('aria-selected', 'true');
});

test('the plain list on a phone: a swipe brings the next rows, a tap opens a row once, a tap on a header sorts', async ({ page }) => {
  const errors = collectErrors(page);
  await openScreen(page, 'table-plain', '?delay=0');
  const area = byId(page, 'plain-scroll');
  await expect(page.locator('tr[data-testid="plain-row-r1"]')).toBeVisible();
  const row = page.locator('tr[data-testid="plain-row-r2"]');
  await row.getByRole('link').tap();
  await expect(byId(page, 'plain-opened')).toHaveText((await row.getByRole('link').innerText()).trim());

  const middle = await middleOf(area);
  const pageWas = await pageScroll(page);
  for (let i = 0; i < 3; i += 1) await drag(page, { x: middle.x, y: middle.y + 100 }, { dy: -260 });
  await expect.poll(() => area.evaluate((box) => box.scrollTop), 'the list scrolled').toBeGreaterThan(300);
  expect(await pageScroll(page), 'and the page behind it did not').toBe(pageWas);
  const head = await page.locator('[data-testid="plain"] thead').evaluate((el) => el.getBoundingClientRect().top);
  expect(Math.abs(head - (await area.boundingBox()).y), 'the header stays at the top').toBeLessThanOrEqual(2);

  // A tap while the list still glides only stops it, so the header is tapped once it is still.
  let last = -1;
  await expect
    .poll(async () => {
      const now = await area.evaluate((box) => box.scrollTop);
      const still = now === last;
      last = now;
      return still;
    })
    .toBe(true);
  const header = page.locator('[data-testid="plain"] th').first();
  await header.getByRole('button').tap();
  await expect(header).toHaveAttribute('aria-sort', /ascending|descending/);
  expect(errors.filter((line) => !/could not be read/.test(line))).toEqual([]);
});

test("the record editor by tap and a phone's keyboard, which sends its text with no key", async ({ page }) => {
  const errors = collectErrors(page);
  await openScreen(page, 'record-editor');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    'no wider than the phone',
  ).toBeLessThanOrEqual(1);

  const name = byId(page, 'record-name');
  await name.tap();
  await expect(name).toBeFocused();
  await page.keyboard.press('End');
  await page.keyboard.insertText(' for the north');
  await expect(name).toHaveValue(/ for the north$/);

  const currency = byId(page, 'record-currency');
  await currency.tap();
  await expect(currency).toHaveAttribute('aria-expanded', 'true');
  const option = page.getByRole('option', { selected: false }).last();
  const picked = (await option.innerText()).trim();
  await option.tap();
  await expect(currency).toHaveAttribute('aria-expanded', 'false');
  await expect(currency).toContainText(picked);

  const amount = byId(page, 'record-amount');
  await amount.tap();
  await amount.selectText();
  await page.keyboard.insertText('2500.5');
  await expect(amount).toHaveValue('2500.5');
  await byId(page, 'record-discount').tap();
  await expect(amount, 'formatted on leaving').toHaveValue('2,500.50');

  const company = byId(page, 'record-company');
  await company.tap();
  await company.selectText();
  await page.keyboard.insertText('a');
  // The first row takes what was typed as it is; the suggestions come under it.
  const suggested = page.locator('[data-part="combobox-list"] [role="option"]').filter({ hasNotText: '“a”' }).first();
  await expect(suggested, 'typing with no key still suggests').toBeVisible();
  const words = (await suggested.innerText()).trim().split('\n')[0];
  await suggested.tap();
  await expect(company).toHaveValue(words);

  const renews = byId(page, 'record-renews');
  const was = await renews.isChecked();
  await renews.tap();
  await expect(renews).toBeChecked({ checked: !was });
  expect(errors).toEqual([]);
});

test('a tap outside reaches the newest layer alone, on the page of a dialog and on its backdrop, two dialogs deep', async ({ page }) => {
  const errors = collectErrors(page);
  await openScreen(page, 'layers-lab');
  await byId(page, 'open-dialog').tap();
  await byId(page, 'dialog').locator('[data-layer="open-upper"]').tap();
  const upper = byId(page, 'upper');
  await expect(upper).toBeVisible();
  const layer = (name) => upper.locator(`[data-layer="${name}"]`);
  const words = layer('words');
  /** On a phone a dialog is a sheet at the screen's foot: above it is its backdrop. */
  const tapAbove = () => page.touchscreen.tap(20, 12);
  const isOpen = (name) => {
    const at = { popover: layer(name), select: layer(name).locator('[aria-haspopup]') }[name] ?? layer(name).locator('summary');
    return at.evaluate((element) => element.closest('details')?.open ?? element.getAttribute('aria-expanded') === 'true');
  };
  for (const name of ['select', 'popover', 'details-menu', 'theme-menu']) {
    const trigger = { popover: layer(name), select: layer(name).locator('[aria-haspopup]') }[name] ?? layer(name).locator('summary');
    for (const [where, tap] of [
      ['in the dialog', () => words.tap()],
      ['on its backdrop', tapAbove],
    ]) {
      await trigger.tap();
      await expect.poll(() => isOpen(name), `${name} opened`).toBe(true);
      await tap();
      await expect.poll(() => isOpen(name), `${name}, a tap ${where}`).toBe(false);
      await expect(upper, `${name}, a tap ${where}`).toBeVisible();
    }
  }
  await tapAbove();
  await expect(upper).toBeHidden();
  await expect(byId(page, 'dialog')).toBeVisible();
  await tapAbove();
  await expect(byId(page, 'dialog')).toBeHidden();
  expect(errors).toEqual([]);
});
