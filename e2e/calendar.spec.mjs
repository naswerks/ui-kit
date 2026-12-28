/**
 * The calendar where only a browser can tell, by real keys on real focus: the grid of days is one stop for Tab; the arrows, Home and
 * End, and the paging keys move focus, into another month too; Enter and Space are the day button's own click; right to left the
 * side arrows change places; a day that can't be picked is walked across; and a calendar in a popover takes focus as it opens and
 * hands it back as a pick closes it.
 */
import { expect, test } from '@playwright/test';
import { collectErrors, openPart } from './lane.mjs';

const example = (page, id) => page.locator(`[data-example="${id}"]`);
const byId = (page, id) => page.locator(`[data-testid="${id}"]`);
/** A day's button, by its calendar's test id and the day as `yyyy-mm-dd`. */
const day = (page, id, iso) => byId(page, `${id}-day-${iso}`);
const heading = (page, id) => example(page, id).locator('[data-part="calendar-heading"]');
const selected = (page, id) => example(page, id).locator('[data-part="calendar-day"][aria-selected="true"]');

test('the grid is one stop for Tab, on the picked day; the arrows move by a day and a week, Home and End to the ends of the week', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openPart(page, 'calendar');
  await byId(page, 'delivery-next').focus();
  await page.keyboard.press('Tab');
  await expect(day(page, 'delivery', '2026-03-17')).toBeFocused();
  for (const [key, iso] of [
    ['ArrowRight', '2026-03-18'],
    ['ArrowDown', '2026-03-25'],
    ['ArrowLeft', '2026-03-24'],
    ['ArrowUp', '2026-03-17'],
    ['Home', '2026-03-15'],
    ['End', '2026-03-21'],
  ]) {
    await page.keyboard.press(key);
    await expect(day(page, 'delivery', iso), key).toBeFocused();
  }
  await expect(selected(page, 'calendar-day'), 'a move picks nothing').toHaveCount(1);
  await expect(day(page, 'delivery', '2026-03-17')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Tab');
  expect(
    await page.evaluate(() => !!document.activeElement?.closest('[data-example="calendar-day"] [data-part="calendar"]')),
    'the next stop is past the calendar',
  ).toBe(false);
  await page.keyboard.press('Shift+Tab');
  await expect(day(page, 'delivery', '2026-03-21'), 'the stop is the day the keyboard was last on').toBeFocused();
  expect(errors).toEqual([]);
});

test('Page Down and Page Up change the month, and with Shift the year; focus stays in the grid, on the same day number', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openPart(page, 'calendar');
  await day(page, 'delivery', '2026-03-17').focus();
  for (const [key, month, iso] of [
    ['PageDown', 'April 2026', '2026-04-17'],
    ['Shift+PageDown', 'April 2027', '2027-04-17'],
    ['Shift+PageUp', 'April 2026', '2026-04-17'],
    ['PageUp', 'March 2026', '2026-03-17'],
  ]) {
    await page.keyboard.press(key);
    await expect(heading(page, 'calendar-day'), key).toHaveText(month);
    await expect(day(page, 'delivery', iso), key).toBeFocused();
  }
  expect(errors).toEqual([]);
});

test('an arrow past the last day of a month goes on into the next month, and back', async ({ page }) => {
  await openPart(page, 'calendar');
  await day(page, 'delivery', '2026-03-31').focus();
  await page.keyboard.press('ArrowRight');
  await expect(heading(page, 'calendar-day')).toHaveText('April 2026');
  await expect(day(page, 'delivery', '2026-04-01')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(heading(page, 'calendar-day')).toHaveText('March 2026');
  await expect(day(page, 'delivery', '2026-03-31')).toBeFocused();
});

test('the paging keys, pressed as fast as keys come, lose no step and leave focus on the day', async ({ page }) => {
  await openPart(page, 'calendar');
  await day(page, 'delivery', '2026-03-17').focus();
  for (let step = 0; step < 6; step += 1) await page.keyboard.press('PageDown');
  await expect(heading(page, 'calendar-day')).toHaveText('September 2026');
  await expect(day(page, 'delivery', '2026-09-17')).toBeFocused();
});

for (const key of ['Enter', 'Space']) {
  test(`${key} picks the day that has focus, and focus stays on it`, async ({ page }) => {
    await openPart(page, 'calendar');
    await day(page, 'delivery', '2026-03-17').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press(key);
    await expect(day(page, 'delivery', '2026-03-18')).toHaveAttribute('aria-selected', 'true');
    await expect(selected(page, 'calendar-day')).toHaveCount(1);
    await expect(day(page, 'delivery', '2026-03-18')).toBeFocused();
  });
}

test('right to left, Left goes to the next day and Right to the day before', async ({ page }) => {
  await openPart(page, 'calendar');
  await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
  await day(page, 'delivery', '2026-03-17').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(day(page, 'delivery', '2026-03-18')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(day(page, 'delivery', '2026-03-16')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(day(page, 'delivery', '2026-03-23')).toBeFocused();
});

test('a day that can not be picked is walked across by the arrows and says it is disabled; Enter on it picks nothing', async ({ page }) => {
  await openPart(page, 'calendar');
  const closed = day(page, 'pickup', '2026-03-08');
  await day(page, 'pickup', '2026-03-10').focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(closed).toBeFocused();
  await expect(closed).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Enter');
  await expect(closed).toHaveAttribute('aria-selected', 'false');
  await expect(day(page, 'pickup', '2026-03-10')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowLeft');
  await expect(day(page, 'pickup', '2026-03-07')).toBeFocused();
  await page.keyboard.press('Space');
  await expect(day(page, 'pickup', '2026-03-07')).toHaveAttribute('aria-selected', 'true');
  await expect(byId(page, 'pickup-previous'), 'the month before is all before min').toBeDisabled();
  await expect(byId(page, 'pickup-next'), 'the month after is all after max').toBeDisabled();
});

test('a range by keyboard: Enter sets the start, the days up to the focus are tinted, and Space sets the end', async ({ page }) => {
  await openPart(page, 'calendar');
  await expect(selected(page, 'calendar-range')).toHaveCount(5);
  await day(page, 'stay', '2026-03-20').focus();
  await page.keyboard.press('Enter');
  await expect(selected(page, 'calendar-range')).toHaveCount(1);
  await page.keyboard.press('ArrowDown');
  await expect(day(page, 'stay', '2026-03-27')).toBeFocused();
  await expect(day(page, 'stay', '2026-03-24')).toHaveClass(/bg-primary\/10/);
  await page.keyboard.press('Space');
  await expect(selected(page, 'calendar-range')).toHaveCount(8);
  await expect(day(page, 'stay', '2026-03-27')).toBeFocused();
});

test('a range by pointer: a click sets the start, the days up to the pointer are tinted, and a click before the start starts again', async ({
  page,
}) => {
  await openPart(page, 'calendar');
  await day(page, 'stay', '2026-03-17').click();
  await day(page, 'stay', '2026-03-19').hover();
  await expect(day(page, 'stay', '2026-03-18')).toHaveClass(/bg-primary\/10/);
  await day(page, 'stay', '2026-03-03').click();
  await expect(selected(page, 'calendar-range')).toHaveCount(1);
  await expect(day(page, 'stay', '2026-03-03')).toHaveAttribute('aria-selected', 'true');
  await day(page, 'stay', '2026-03-05').click();
  await expect(selected(page, 'calendar-range')).toHaveCount(3);
});

test('a calendar in a popover takes focus on the picked day as it opens; a pick closes it, and focus goes back to the button', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openPart(page, 'calendar');
  const button = example(page, 'calendar-picker').locator('[aria-haspopup="dialog"]');
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(day(page, 'due', '2026-03-17')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(button).toBeFocused();
  await expect(button).toContainText('Mar 18');
  await page.keyboard.press('Space');
  await expect(day(page, 'due', '2026-03-18'), 'open again, on the day picked').toBeFocused();
  await page.keyboard.press('PageDown');
  await expect(day(page, 'due', '2026-04-18'), 'the popover stays open as the month changes').toBeFocused();
  await page.keyboard.press('Escape');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(button).toBeFocused();
  await expect(button).toContainText('Mar 18');
  expect(errors).toEqual([]);
});
