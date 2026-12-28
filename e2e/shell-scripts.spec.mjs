/**
 * The shell's named browser scripts, over the demo's shell lab: where a routed page opens in the shell's scroll area, what a
 * printer gets of a long page, the icon rail's names and tooltips, and the report frame on a phone. jsdom lays nothing out, so none
 * of it is measured there.
 */
import { expect, test } from '@playwright/test';
import { DEMO, collectErrors } from './lane.mjs';

async function openLab(page, route) {
  await page.goto(`${DEMO}/shell-lab/${route}`);
  await page.locator('[data-demo-part="shell-lab"] main').waitFor();
}
const area = (page) => page.locator('[data-part="shell-content"]');
const top = (page) => area(page).evaluate((element) => Math.round(element.scrollTop));
const scrollTo = (page, to) => area(page).evaluate((element, place) => (element.scrollTop = place), to);
const follow = (page, name) => page.locator('nas-sidebar nas-nav-tree').getByRole('link', { name }).click();

test.describe("a routed page in the shell's scroll area", () => {
  test('a new page opens at its top; back and forward return to where each page was left', async ({ page }) => {
    const errors = collectErrors(page);
    await openLab(page, 'long');
    await scrollTo(page, 1500);
    await follow(page, 'Short page');
    await expect(page.locator('h1', { hasText: '60 lines' })).toBeVisible();
    expect(await top(page)).toBe(0);
    await scrollTo(page, 600);
    await page.goBack();
    await expect(page.locator('h1', { hasText: '120 lines' })).toHaveCount(1);
    await expect.poll(() => top(page)).toBe(1500);
    await page.goForward();
    await expect(page.locator('h1', { hasText: '60 lines' })).toHaveCount(1);
    await expect.poll(() => top(page)).toBe(600);
    expect(errors).toEqual([]);
  });

  test('back to a page whose lines come late: it is brought to its place as they come', async ({ page }) => {
    await openLab(page, 'late');
    await page.locator('[data-line="120"]').waitFor();
    await scrollTo(page, 1500);
    await follow(page, 'Short page');
    await expect(page.locator('h1', { hasText: '60 lines' })).toBeVisible();
    await page.goBack();
    await page.locator('[data-line="120"]').waitFor();
    await expect.poll(() => top(page)).toBe(1500);
  });
});

for (const engine of ['chromium', 'firefox', 'webkit']) {
  test(`a jump to a line moves the page's area alone, in ${engine}: the bar stays, with text for a screen reader far down the page`, async ({
    playwright,
  }) => {
    const browser = await playwright[engine].launch();
    const page = await browser.newPage();
    await openLab(page, 'long');
    // Hidden text is placed by the nearest positioned box, which is the frame: it reaches past the frame's end.
    const jumped = await page.evaluate(() => {
      const content = document.querySelector('[data-part="shell-content"]');
      const hidden = document.createElement('span');
      hidden.className = 'sr-only';
      hidden.textContent = 'Copied';
      content.querySelector('[data-line="120"]').after(hidden);
      const line = content.querySelector('[data-line="60"]');
      line.scrollIntoView({ block: 'start' });
      const frame = document.querySelector('[data-part="shell-frame"]');
      // The demo's own page scrolls too, so each place is read from the shell's.
      const from = (element, box) => Math.abs(Math.round(element.getBoundingClientRect().top - box.getBoundingClientRect().top));
      return {
        placedBy: hidden.offsetParent?.getAttribute('data-part'),
        column: from(document.querySelector('[data-part="shell-column"]'), frame),
        frame: frame.scrollTop,
        line: from(line, content),
      };
    });
    expect(jumped).toEqual({ placedBy: 'shell-frame', column: 0, frame: 0, line: 0 });
    await browser.close();
  });
}

test('a long page in the shell prints whole, with no menu, dock or skip link over it', async ({ page }) => {
  await openLab(page, 'long');
  // A4's width at 96 dots an inch, where Tailwind's md is not reached: the dock's own width.
  await page.setViewportSize({ width: 794, height: 1123 });
  await page.emulateMedia({ media: 'print' });
  const drawn = await page.evaluate(() => {
    const shell = document.querySelector('nas-shell');
    const hidden = (selector) => shell.querySelector(selector).getClientRects().length === 0;
    const content = shell.querySelector('main');
    return {
      cut: content.scrollHeight - content.clientHeight,
      last: shell.querySelector('[data-line="120"]').getBoundingClientRect().bottom - content.getBoundingClientRect().bottom,
      frame: getComputedStyle(shell.querySelector('[data-part="shell-frame"]')).overflow,
      hidden: ['nas-sidebar', '[data-part="dock"]', '[data-part="skip-link"]'].filter((selector) => !hidden(selector)),
    };
  });
  expect(drawn.cut, 'nothing scrolls out of the page').toBeLessThanOrEqual(0);
  expect(drawn.last, "the last line sits inside the page's area").toBeLessThanOrEqual(0);
  expect(drawn.frame).toBe('visible');
  expect(drawn.hidden, 'drawn in print').toEqual([]);
  // 120 lines of 40 pixels are more than four sheets.
  const pdf = (await page.pdf({ format: 'A4' })).toString('latin1');
  const sheets = [...pdf.matchAll(/\/Type\s*\/Page[^s]/g)].length;
  expect(sheets).toBeGreaterThan(4);
});

test('the icon rail: every link has a name, and the keyboard shows it on a tooltip', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await openLab(page, 'long');
  const links = page.locator('nas-sidebar nas-nav-tree a');
  expect(await links.evaluateAll((all) => all.map((link) => [link.getAttribute('aria-label'), link.innerText.trim().length]))).toEqual([
    ['Long page', 1],
    ['Late page', 1],
    ['Short page', 1],
    ['Report', 1],
  ]);
  await page.locator('[data-part="sidebar-toggle"]').focus();
  await page.keyboard.press('Tab');
  await expect(links.first()).toBeFocused();
  await expect(page.locator('[data-part="tooltip"]')).toHaveText('Long page');
});

/** The sidebar on a window between `md` and `xl`, folded to its rail, and the rail's one section with no page of its own. */
async function openRail(page) {
  await page.setViewportSize({ width: 1000, height: 800 });
  await openLab(page, 'long');
  const sidebar = page.locator('nas-sidebar > nav').first();
  await expect(sidebar).toHaveCSS('width', '64px');
  return { sidebar, section: page.locator('nas-sidebar nas-nav-tree button[aria-expanded]') };
}

/** The sidebar stands at full width, the section open in it and focused, its page one Tab away. */
async function openedOn(page, { sidebar, section }) {
  await expect(sidebar).toHaveCSS('width', '240px');
  await expect(section).toHaveAttribute('aria-expanded', 'true');
  await expect(section).toBeFocused();
  await expect(page.locator('nas-sidebar').getByRole('link', { name: 'Notes' })).toBeVisible();
}

test('the icon rail by keyboard: a section with no page of its own opens the sidebar on itself, and Tab reaches its page', async ({
  page,
}) => {
  const errors = collectErrors(page);
  const rail = await openRail(page);
  await rail.section.focus();
  await page.keyboard.press('Enter');
  await openedOn(page, rail);
  await page.keyboard.press('Tab');
  await expect(page.locator('nas-sidebar').getByRole('link', { name: 'Notes' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/shell-lab\/notes$/);
  await expect(rail.sidebar, 'it stays open').toHaveCSS('width', '240px');
  expect(errors).toEqual([]);
});

for (const engine of ['chromium', 'firefox', 'webkit']) {
  // WebKit gives a pressed button no focus of its own, so the rail's press is made in each engine.
  test(`the icon rail by mouse, in ${engine}: a section with no page of its own opens the sidebar on itself`, async ({ playwright }) => {
    const browser = await playwright[engine].launch();
    const page = await browser.newPage();
    const rail = await openRail(page);
    await rail.section.click();
    await openedOn(page, rail);
    await browser.close();
  });
}

test('a report on a phone beside a tall side column: every row can be reached, and nothing spills', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openLab(page, 'report');
  const frame = page.locator('nas-report-frame');
  const seen = await frame.evaluate((element) => {
    const body = element.querySelector('[data-part="frame-body"]');
    const side = element.querySelector('[data-part="frame-side"]');
    return {
      body: body.getBoundingClientRect().height / body.parentElement.getBoundingClientRect().height,
      under: side.getBoundingClientRect().top >= body.getBoundingClientRect().bottom,
      spills: element.scrollHeight - element.clientHeight,
    };
  });
  expect(seen.body, 'the body keeps half the height').toBeCloseTo(0.5, 1);
  expect(seen.under, 'the side column sits under the body').toBe(true);
  expect(seen.spills).toBeLessThanOrEqual(0);
  for (const at of ['[data-row="40"]', '[data-side]']) {
    await page.locator(at).scrollIntoViewIfNeeded();
    await expect(page.locator(at)).toBeInViewport();
  }
});
