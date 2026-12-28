/**
 * A button that says its state to a screen reader inside a group looks as it does without saying it. daisyUI draws `aria-pressed`,
 * `aria-checked` and `aria-current` on a button as its pressed look; in a group the host's own classes say which is picked. Every
 * look daisyUI has, at rest, hovered, focused by the keyboard and pressed: each computed style, with the attribute and without.
 */
import { expect, test } from '@playwright/test';
import { DEMO, collectErrors } from './lane.mjs';

const STATES = ['aria-pressed', 'aria-checked', 'aria-current'];

/**
 * Every computed property a browser paints a button by, its custom properties left out: they paint only through the others. A color
 * of no opacity is no color, whichever way a sheet writes it.
 */
const styleOf = (button) =>
  button.evaluate((element) => {
    const computed = getComputedStyle(element);
    const clear = /(?:rgba|oklch|oklab|color)\([^()]*[,/] 0\)/g;
    return Object.fromEntries(
      [...computed]
        .filter((name) => !name.startsWith('--'))
        .map((name) => [name, computed.getPropertyValue(name).replace(clear, 'transparent')]),
    );
  });

/** The properties that differ, by name, with both values. */
const between = (a, b) =>
  Object.keys(a)
    .filter((name) => a[name] !== b[name])
    .map((name) => `${name}: ${a[name]} | ${b[name]}`);

/** The styles of a button in one state, saying its own state and then not. */
async function pair(button) {
  const says = await styleOf(button);
  const said = await button.evaluate((element, names) => {
    const kept = names.map((name) => [name, element.getAttribute(name)]).filter(([, value]) => value !== null);
    for (const [name] of kept) element.removeAttribute(name);
    return kept;
  }, STATES);
  const silent = await styleOf(button);
  await button.evaluate((element, kept) => kept.forEach(([name, value]) => element.setAttribute(name, value)), said);
  return between(says, silent);
}

async function openLab(page) {
  await page.goto(`${DEMO}/classes-lab`);
  await page.locator('[data-demo-part="classes-lab"]').waitFor();
  await page.addStyleTag({ content: '* { transition: none !important; }' });
}

for (const where of ['group', 'radiogroup', 'links']) {
  test(`in a group (${where}): every look is the same with its state said and without, in every state`, async ({ page }) => {
    const errors = collectErrors(page);
    await openLab(page);
    const buttons = page.locator(`[data-in="${where}"]`);
    const count = await buttons.count();
    expect(count, 'the subject is real').toBeGreaterThan(10);
    const found = [];
    for (let i = 0; i < count; i++) {
      const button = buttons.nth(i);
      const look = await button.getAttribute('class');
      const check = async (state) => found.push(...(await pair(button)).map((line) => `${look}, ${state}: ${line}`));
      await page.mouse.move(0, 0);
      await check('at rest');
      await button.hover();
      await check('hovered');
      await page.mouse.down();
      await check('pressed');
      // Let go beside the button, so no link is followed.
      await page.mouse.move(0, 0);
      await page.mouse.up();
      // A key first, so the browser counts the focus as the keyboard's.
      await page.keyboard.press('Shift');
      await button.focus();
      expect(await button.evaluate((element) => element.matches(':focus-visible'))).toBe(true);
      await check('focused');
      await button.evaluate((element) => element.blur());
    }
    expect(found).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("the control: alone, a pressed button keeps daisyUI's pressed look", async ({ page }) => {
  await openLab(page);
  const alone = page.locator('[data-in="nothing"]').first();
  expect((await pair(alone)).some((line) => line.startsWith('background-color'))).toBe(true);
});
