/**
 * Axe over every demo page in each theme, at rest and again with each example's popup open: a select's list, a menu, a popover's
 * card, a disclosure, a tip's bubble, a dialog. No page raises an error while it is walked.
 */
import { expect, test } from '@playwright/test';
import { DEMO, OPENERS, PARTS, TABLE_SCREENS, THEMES, axe, closePopup, collectErrors, openPart, openPopup } from './lane.mjs';

test('the demo lists every part page the lane walks, in order', async ({ page }) => {
  await page.goto(`${DEMO}/`);
  await page.locator('nav [data-part-link]').first().waitFor();
  const links = await page.locator('nav [data-part-link]').evaluateAll((elements) => elements.map((e) => e.getAttribute('data-part-link')));
  expect(links.filter((link) => link !== 'test-hooks' && link !== 'themes' && !TABLE_SCREENS.includes(link))).toEqual(PARTS);
});

for (const part of PARTS) {
  for (const theme of THEMES) {
    test(`axe: ${part} under ${theme}, at rest and with each popup open`, async ({ page }) => {
      const errors = collectErrors(page);
      await openPart(page, part, theme);
      const found = (await axe(page)).map((line) => `at rest: ${line}`);
      const examples = page.locator('[data-example]');
      const count = await examples.count();
      expect(count, `${part} draws no example`).toBeGreaterThan(0);
      for (let i = 0; i < count; i++) {
        const example = examples.nth(i);
        const id = await example.getAttribute('data-example');
        const openers = example.locator('[data-example-stage]').locator(OPENERS);
        const total = await openers.count();
        for (let j = 0; j < total; j++) {
          const opener = openers.nth(j);
          // An opener hidden at this width (a phone's menu button on a wide screen) is not one a person can press here.
          if (!(await opener.isVisible())) continue;
          let what;
          try {
            what = await openPopup(page, opener);
          } catch {
            found.push(`${id}: its opener ${j + 1} of ${total} opened nothing`);
            continue;
          }
          found.push(...(await axe(page)).map((line) => `${id} with ${what} open (${j + 1} of ${total}): ${line}`));
          await closePopup(page, opener);
        }
      }
      expect(found).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}
