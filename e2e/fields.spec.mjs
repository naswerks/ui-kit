/**
 * The fields, by what only a browser does: a native date box holds a half-typed date outside its value, a paste comes from the
 * clipboard, a box around an input is colored by the input inside it, and a text area is laid out by its rows.
 */
import { expect, test } from '@playwright/test';
import { EXAMPLES, collectErrors, openPart, settled } from './lane.mjs';

const example = (page, id) => page.locator(`[data-example="${id}"]`);
const byId = (page, id) => page.locator(`[data-testid="${id}"]`);
const badInput = (locator) => locator.evaluate((element) => element.validity.badInput);

test('a date retyped part by part is never wiped: the parts still there stay, and the new date is whole', async ({ page }) => {
  const errors = collectErrors(page);
  await openPart(page, 'date-range');
  const from = byId(page, 'period-from');
  await expect(from).toHaveValue('2026-03-01');
  await from.focus();
  await page.keyboard.press('Backspace');
  await expect.poll(() => badInput(from), 'the month is gone, the day and the year are not').toBe(true);
  await expect(from, 'still typing: nothing is wrong yet').not.toHaveAttribute('aria-invalid', 'true');
  await page.keyboard.type('04');
  await expect(from).toHaveValue('2026-04-01');
  expect(errors).toEqual([]);
});

test('a date left half typed says so on its own box; finished, it does not', async ({ page }) => {
  await openPart(page, 'date-range');
  const from = byId(page, 'period-from');
  const to = byId(page, 'period-to');
  await from.fill('');
  await from.focus();
  await page.keyboard.type('05');
  expect(await badInput(from)).toBe(true);
  await from.blur();
  await expect(from).toHaveAttribute('aria-invalid', 'true');
  await expect(to).not.toHaveAttribute('aria-invalid', 'true');
  await byId(page, 'period-preset-week').click();
  await expect(from, 'a preset replaces the half').toHaveValue(/^\d{4}-\d\d-\d\d$/);
  await expect(from).not.toHaveAttribute('aria-invalid', 'true');
});

test("a press on a number box's button changes the number and leaves focus where it is", async ({ page }) => {
  await openPart(page, 'number-box');
  const guests = example(page, 'number-box-stepper');
  const box = guests.getByRole('spinbutton', { name: 'Guests' });
  const fewer = guests.getByRole('button', { name: 'Decrease' });
  await expect(box).toHaveValue('2');
  await guests.getByRole('button', { name: 'Increase' }).click();
  await expect(box).toHaveValue('3');
  await expect(box, 'the press took no focus').not.toBeFocused();
  await box.focus();
  await fewer.click();
  await fewer.click();
  await expect(box).toHaveValue('1');
  await expect(box, 'focus stays in the box').toBeFocused();
  await expect(fewer, 'at the least').toBeDisabled();
});

test('a grouped amount pastes into the money box, and a paste that is none changes nothing', async ({ page }) => {
  await openPart(page, 'money-box');
  const box = example(page, 'money-box-price').getByRole('textbox', { name: 'Price' });
  await page.evaluate(() => {
    const source = document.createElement('input');
    source.id = 'copied-from';
    document.body.append(source);
  });
  const paste = async (text) => {
    await page.locator('#copied-from').fill(text);
    await page.locator('#copied-from').press('ControlOrMeta+A');
    await page.locator('#copied-from').press('ControlOrMeta+C');
    await box.focus();
    await box.press('ControlOrMeta+A');
    await box.press('ControlOrMeta+V');
  };
  await paste('$9,876.50');
  await expect(box).toHaveValue('9876.50');
  await paste('a dozen');
  await expect(box, 'the amount as it is edited').toHaveValue('9876.5');
  await page.locator('#copied-from').focus();
  await expect(box).toHaveValue('9,876.50');
});

test('a submit goes to the first field that is wrong, and a box with a suffix wears the error look of the input inside it', async ({
  page,
}) => {
  await openPart(page, 'field');
  const form = example(page, 'field-order');
  const weight = form.locator('input[type="number"]');
  const edge = () => weight.evaluate((element) => getComputedStyle(element.closest('.input')).borderTopColor);
  const rest = await edge();
  await form.getByRole('button', { name: 'Order' }).click();
  await expect(weight).toBeFocused();
  await expect(weight).toHaveAttribute('aria-invalid', 'true');
  const bare = await page.evaluate(() => {
    const input = document.createElement('input');
    input.className = 'input';
    input.setAttribute('aria-invalid', 'true');
    document.body.append(input);
    return getComputedStyle(input).borderTopColor;
  });
  await weight.blur();
  await page.mouse.move(0, 0);
  await settled(page);
  // A browser may end a transition a frame before the color it reads back is the last one: the edge is read until it is.
  await expect.poll(edge, 'the edge of a bare invalid box').toBe(bare);
  expect(await edge()).not.toBe(rest);
  await weight.fill('2');
  await weight.blur();
  await settled(page);
  await expect.poll(edge, 'right again, at rest again').toBe(rest);
});

test('radio buttons in a frame are one group: named by its label, described by its hint and its error', async ({ page }) => {
  await openPart(page, 'field');
  const form = example(page, 'field-order');
  const group = form.getByRole('radiogroup', { name: 'Delivery' });
  await expect(group).toHaveAccessibleDescription('Express arrives the next day');
  await form.getByRole('button', { name: 'Order' }).click();
  await expect(group).toHaveAttribute('aria-invalid', 'true');
  await expect(group).toHaveAccessibleDescription('Express arrives the next day Choose how it is sent');
  await group.getByRole('radio', { name: 'Express' }).check();
  await expect(group).not.toHaveAttribute('aria-invalid', 'true');
});

test('a growing text area opens at its rows, grows to its most and then scrolls', async ({ page }) => {
  await openPart(page, 'grow');
  const area = example(page, 'grow-answer').locator('textarea');
  const lines = () =>
    area.evaluate((element) => {
      const style = getComputedStyle(element);
      const edges = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce(
        (sum, side) => sum + parseFloat(style[side]),
        0,
      );
      return Math.round((element.getBoundingClientRect().height - edges) / parseFloat(style.lineHeight));
    });
  expect(await lines()).toBe(6);
  await area.fill(Array.from({ length: 9 }, (_, i) => `Line ${i + 1}`).join('\n'));
  await expect.poll(lines).toBe(9);
  await area.fill(Array.from({ length: 20 }, (_, i) => `Line ${i + 1}`).join('\n'));
  await expect.poll(lines).toBe(12);
  expect(await area.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
});

test.describe('the page a server sends, with no script run', () => {
  test.use({ javaScriptEnabled: false });

  test("a field's label and hint are tied to its control: a text box, a select and radio buttons", async ({ page }) => {
    await page.goto(`${EXAMPLES}/`);
    const states = page.locator('[data-example-host="field-states"]');
    const name = states.getByRole('textbox', { name: 'Name' });
    await expect(name).toHaveAccessibleDescription('As it prints on the report');
    await states.locator('[data-part="field-label"]', { hasText: 'Name' }).click();
    await expect(name, 'a press on the label goes to the box').toBeFocused();
    const region = states.getByRole('combobox', { name: 'Region' });
    expect(await region.evaluate((element) => element.labels.length), 'the select has its label').toBe(1);
    const order = page.locator('[data-example-host="field-order"]');
    await expect(order.getByRole('spinbutton', { name: 'Weight' })).toBeVisible();
    await expect(order.getByRole('radiogroup', { name: 'Delivery' })).toHaveAccessibleDescription('Express arrives the next day');
    await expect(order.getByRole('checkbox', { name: 'Terms I accept the terms' })).toBeVisible();
  });
});
