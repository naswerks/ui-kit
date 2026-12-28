/**
 * Windows high contrast: under forced colors the browser replaces every background with the system's, so whatever marks the
 * keyboard's place must be an outline. Chromium draws it: the rows and handles whose place is a tint otherwise, each by name; then
 * every part page walked by Tab, each stop with an outline of its own while it has the focus.
 */
import { expect, test } from '@playwright/test';
import { PARTS, openPart, settled } from './lane.mjs';

// Reduced motion with it, so an outline that fades in or out is read at its end.
test.beforeEach(({ page }) => page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' }));

/** How many of the elements have a solid outline a person can see. */
const outlined = (locator) =>
  locator.evaluateAll(
    (elements) =>
      elements.filter((element) => {
        const style = getComputedStyle(element);
        return style.outlineStyle === 'solid' && parseFloat(style.outlineWidth) >= 2 && !/^rgba\(.*, 0\)$/.test(style.outlineColor);
      }).length,
  );

test('the option the keyboard is on is outlined, and no other', async ({ page }) => {
  await openPart(page, 'select');
  await page.locator('[data-example="select-field"] [data-part="select-trigger"]').focus();
  await page.keyboard.press('ArrowDown');
  const options = page.getByRole('option');
  await expect(options.first()).toBeVisible();
  await expect.poll(() => outlined(options)).toBe(1);
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => outlined(page.locator('[role="option"][data-highlighted]'))).toBe(1);
  expect(await outlined(options)).toBe(1);
});

test('the menu item the keyboard is on is outlined, and no other', async ({ page }) => {
  await openPart(page, 'menu');
  await page.locator('[data-example="menu-pill"] [data-part="menu-trigger"]').focus();
  await page.keyboard.press('ArrowDown');
  const items = page.getByRole('menuitem');
  await expect(items.first()).toBeFocused();
  expect(await outlined(items)).toBe(1);
  await page.keyboard.press('ArrowDown');
  await expect(items.first()).not.toBeFocused();
  expect(await outlined(items)).toBe(1);
});

test("the tree's row is outlined while the tree has focus, and only then", async ({ page }) => {
  await openPart(page, 'tree');
  const tree = page.getByRole('tree').first();
  const rows = tree.getByRole('treeitem');
  expect(await outlined(rows)).toBe(0);
  await page.keyboard.press('Shift');
  await tree.focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => outlined(rows)).toBe(1);
  await tree.evaluate((element) => element.blur());
  await expect.poll(() => outlined(rows)).toBe(0);
});

test("a column's handle and a splitter's are outlined by the keyboard; the splitter's line shows at rest", async ({ page }) => {
  await openPart(page, 'column-resize');
  const handle = page.locator('[data-part="column-resize-handle"]').first();
  await page.keyboard.press('Shift');
  await handle.focus();
  expect(await outlined(handle)).toBe(1);

  await openPart(page, 'splitter');
  const splitter = page.locator('[data-part="splitter"]').first();
  const line = await splitter.evaluate((element) => ({
    line: getComputedStyle(element.firstElementChild).backgroundColor,
    page: getComputedStyle(document.documentElement).backgroundColor,
    text: getComputedStyle(document.body).color,
  }));
  expect(line.line).toBe(line.text);
  expect(line.line).not.toBe(line.page);
  await page.keyboard.press('Shift');
  await splitter.focus();
  expect(await outlined(splitter)).toBe(1);
});

for (const part of PARTS) {
  test(`every stop of the keyboard on the ${part} page has an outline while it has the focus`, async ({ page }) => {
    await openPart(page, part);
    await page.locator('#main').evaluate((main) => {
      main.tabIndex = -1;
      main.focus();
    });
    const bare = [];
    let stops = 0;
    for (; stops < 80; stops++) {
      await page.keyboard.press('Tab');
      await settled(page);
      const stop = await page.evaluate(() => {
        const at = document.activeElement;
        if (!at?.closest('#main')) return null;
        // The control, or the box around it (a field's frame draws the ring of the text box inside it), or the row the keyboard is
        // on, where the control says one.
        const row = document.getElementById(at.getAttribute('aria-activedescendant') ?? '');
        const boxes = [at, at.parentElement, at.parentElement.parentElement, ...(row ? [row] : [])];
        // The outline a person sees, whole: forced colors draw a transparent one, so a card has one at rest and changes its color.
        const rings = () =>
          boxes.map((box) => {
            const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(box);
            const seen = outlineStyle !== 'none' && parseFloat(outlineWidth) >= 1 && !/^rgba\(.*, 0\)$/.test(outlineColor);
            return seen ? `${outlineStyle} ${outlineWidth} ${outlineColor}` : null;
          });
        const held = rings();
        at.blur();
        // A date box's own button, which the browser draws inside it, keeps the focus: there is nothing to compare with.
        const left = document.activeElement === at ? held.map(() => null) : rings();
        return { ring: held.some((ring, i) => ring && ring !== left[i]), html: at.outerHTML.slice(0, 160) };
      });
      if (!stop) break;
      if (!stop.ring) bare.push(stop.html);
    }
    expect(bare).toEqual([]);
    expect(stops, 'the walk left the page before it stopped counting').toBeLessThan(80);
  });
}
