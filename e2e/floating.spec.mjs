/**
 * The floating check, in Chromium, Firefox and WebKit: with a modal dialog open, a toast and a site banner are pressed, hovered,
 * focused and read; a select, a menu with its submenu and a tooltip opened inside the dialog work by mouse and keyboard; and Escape
 * closes an open tooltip before the dialog. The theme menu is worked by mouse too, since WebKit gives a pressed button no focus. A
 * real browser's: jsdom draws no top layer and makes nothing inert. WebKit has no `moveBefore`, so the toast host moves there by
 * insertion; the same path is forced once in Chromium.
 */
import { expect, test } from '@playwright/test';
import { DEMO, collectErrors, pickTheme } from './lane.mjs';

const lab = async (page) => {
  await page.goto(`${DEMO}/floating-lab`);
  await page.locator('[data-demo-part="floating-lab"]').waitFor();
};
const byId = (page, id) => page.locator(`[data-testid="${id}"]`);

/** Opens the lab's dialog and waits until the toast host sits inside it. */
async function openDialog(page) {
  await byId(page, 'open-dialog').click();
  await expect(byId(page, 'lab-dialog')).toHaveAttribute('open', '');
  await expect.poll(() => page.evaluate(() => !!document.querySelector('dialog[open] nas-toast-host'))).toBe(true);
}

/** Whether Chromium's own accessibility tree holds a node of this name, not ignored (the other engines have no instrument here). */
async function inTree(page, name, browserName) {
  if (browserName !== 'chromium') return 'no instrument';
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  return nodes.some((node) => node.name?.value === name && !node.ignored);
}

test.describe('the floating check', () => {
  test('a toast shown over an open dialog is pressed, hovered, reached by Tab and read', async ({ page, browserName }) => {
    const errors = collectErrors(page);
    await lab(page);
    await openDialog(page);
    await byId(page, 'show-stays').click();
    const toast = byId(page, 'stays');
    await expect(toast).toBeVisible();
    expect(await toast.evaluate((el) => !!el.closest('dialog[open]')), 'inside the dialog').toBe(true);
    expect(await inTree(page, 'Retry upload', browserName)).not.toBe(false);
    // Tab from inside the dialog reaches the toast's action.
    await byId(page, 'lab-dialog-done').focus();
    let reached = false;
    for (let i = 0; i < 12 && !reached; i++) {
      await page.keyboard.press('Tab');
      reached = await byId(page, 'stays-action').evaluate((el) => el === document.activeElement);
    }
    expect(reached, 'Tab reaches the action').toBe(true);
    // A real click: Playwright's click refuses an element that would not receive it.
    await byId(page, 'stays-action').click();
    await expect(byId(page, 'said')).toHaveText('retried');
    await byId(page, 'stays-close').click();
    await expect(toast).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('hovering a toast over an open dialog holds its time; it closes after the pointer leaves', async ({ page }) => {
    await lab(page);
    await openDialog(page);
    await byId(page, 'show-timed').click();
    const toast = byId(page, 'timed');
    await toast.hover();
    await page.waitForTimeout(6500);
    await expect(toast, 'still there while hovered').toBeVisible();
    await page.mouse.move(2, 2);
    await expect(toast).toHaveCount(0, { timeout: 8000 });
  });

  test('a site banner raised over an open dialog is pressed', async ({ page }) => {
    await lab(page);
    await openDialog(page);
    await byId(page, 'raise-banner').click();
    const retry = byId(page, 'site-banner-retry');
    await expect(retry).toBeVisible();
    expect(await retry.evaluate((el) => !!el.closest('dialog[open]')), 'inside the dialog').toBe(true);
    await retry.click();
    await expect(byId(page, 'said')).toHaveText('reconnected');
  });

  test('a select inside the dialog works by mouse and by keyboard', async ({ page }) => {
    await lab(page);
    await openDialog(page);
    const trigger = byId(page, 'lab-select');
    await trigger.click();
    await byId(page, 'lab-select-option-south').click();
    await expect(trigger).toContainText('South');
    await trigger.focus();
    await page.keyboard.press('ArrowDown');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toContainText('East');
    await expect(byId(page, 'lab-dialog')).toHaveAttribute('open', '');
  });

  test('a menu and its submenu inside the dialog work by mouse and by keyboard', async ({ page }) => {
    await lab(page);
    await openDialog(page);
    const trigger = byId(page, 'lab-menu');
    await trigger.click();
    const move = byId(page, 'lab-menu-option-move');
    const submenu = byId(page, 'lab-menu-panel-move');
    await expect(submenu, 'a closed submenu is not drawn').toBeHidden();
    await move.click();
    await expect(submenu).toBeVisible();
    const [item, beside] = [await move.boundingBox(), await submenu.boundingBox()];
    expect(beside.x >= item.x + item.width - 1 || beside.x + beside.width <= item.x + 1, 'the submenu sits beside its item').toBe(true);
    await byId(page, 'lab-menu-option-archive').click();
    await expect(byId(page, 'said')).toHaveText('archive');
    await expect(trigger).toBeFocused();
    // The keyboard walk, with the pointer away: a pointer resting where a submenu opens makes the row under it the active one.
    await page.mouse.move(2, 2);
    await page.keyboard.press('ArrowDown');
    await expect(byId(page, 'lab-menu-option-rename')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowRight');
    await expect(byId(page, 'lab-menu-option-inbox')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(byId(page, 'lab-menu-option-move')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await expect(byId(page, 'lab-dialog')).toHaveAttribute('open', '');
  });

  test('a tooltip inside the dialog opens on hover and on focus; Escape closes it before the dialog', async ({ page }) => {
    await lab(page);
    await openDialog(page);
    const host = byId(page, 'lab-tooltip');
    await host.hover();
    const bubble = page.locator('[data-part="tooltip"]');
    await expect(bubble).toBeVisible();
    await bubble.hover();
    await page.waitForTimeout(400);
    await expect(bubble, 'the pointer rests on the bubble').toBeVisible();
    await page.mouse.move(2, 2);
    await expect(bubble).toHaveCount(0);
    // Keyboard focus, from the control before it: focus a script moves after a press is not the keyboard's.
    await byId(page, 'lab-menu').focus();
    await page.keyboard.press('Tab');
    await expect(host).toBeFocused();
    await expect(bubble).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(bubble).toHaveCount(0);
    await expect(byId(page, 'lab-dialog'), 'the first Escape is the tooltip’s').toHaveAttribute('open', '');
    await page.keyboard.press('Escape');
    await expect(byId(page, 'lab-dialog')).not.toHaveAttribute('open', '');
  });

  test('a toast shown before the dialog keeps its time across the move; the insertion path where there is no moveBefore', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'WebKit takes the insertion path by itself; Chromium forces it once');
    await page.addInitScript(() => {
      window.Element.prototype.moveBefore = undefined;
    });
    await lab(page);
    await byId(page, 'page-timed').click();
    const shownAt = Date.now();
    await openDialog(page);
    await expect(byId(page, 'timed')).toBeVisible();
    await expect(byId(page, 'timed')).toHaveCount(0, { timeout: 9000 });
    expect(Date.now() - shownAt, 'closed on its own time, not restarted by the move').toBeLessThan(8000);
  });

  test('a theme and a scheme are picked from the theme menu by mouse', async ({ page }) => {
    await lab(page);
    await pickTheme(page, 'nas-example');
    const menu = page.locator('[data-demo-theme-menu]');
    await menu.locator('[data-part="theme-menu-trigger"]').click();
    await menu.locator('[data-scheme-choice="dark"]').click();
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset['scheme'])).toBe('dark');
    await expect(menu.locator('details'), 'a choice keeps it open').toHaveAttribute('open', '');
    await page.locator('h1').first().click();
    await expect(menu.locator('details')).not.toHaveAttribute('open', '');
  });
});
