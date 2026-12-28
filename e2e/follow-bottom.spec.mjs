import { expect, test } from '@playwright/test';
import { DEMO, collectErrors } from './lane.mjs';

/** Resolves after `n` of the page's frames. */
const frames = (page, n) =>
  page.evaluate(
    (count) =>
      new Promise((resolve) => {
        let left = count;
        const step = () => (--left > 0 ? requestAnimationFrame(step) : resolve());
        requestAnimationFrame(step);
      }),
    n,
  );

/** How far the followed list sits from its bottom, in pixels. */
const shortOfBottom = (page) =>
  page.locator('[data-demo-follow]').evaluate((list) => Math.round(list.scrollHeight - list.scrollTop - list.clientHeight));

test('follow-bottom: a row that lands between two frames and takes its height after its render is followed to the bottom', async ({
  page,
}) => {
  const errors = collectErrors(page);
  const rows = page.locator('[data-demo-follow] > li');
  await page.goto(`${DEMO}/follow-lab`);
  await page.locator('[data-demo-part="follow-lab"]').waitFor();
  await page.locator('[data-demo-follow]').evaluate((list) => (list.scrollTop = list.scrollHeight));
  await frames(page, 3);
  expect(await shortOfBottom(page), 'the subject is real: the list starts at its bottom').toBeLessThanOrEqual(1);
  for (const row of [1, 2, 3]) {
    await page.locator('[data-demo-add]').click();
    await expect(rows).toHaveCount(6 + row);
    await frames(page, 4);
    expect(await shortOfBottom(page), `after row ${row} landed, the list sits this many pixels short of its bottom`).toBeLessThanOrEqual(1);
  }
  expect(errors).toEqual([]);
});

test('follow-bottom: rows that grow as the browser holds the others in place never turn following off; only the reader does', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto(`${DEMO}/follow-lab`);
  const list = page.locator('[data-demo-follow]');
  const rows = list.locator('li');
  await expect(rows.last()).toHaveCSS('height', '96px');
  await list.evaluate((element) => (element.scrollTop = element.scrollHeight));
  await frames(page, 3);
  // The newest row grows, and the scroll moves down a little as it does when the browser holds the rows in place: moved here by the
  // script, so the scroll is always told before any size observer runs, while the end is out of reach.
  const first = await list.evaluate(
    (element) =>
      new Promise((resolve) => {
        element.addEventListener('scroll', () => resolve(element.scrollHeight - element.scrollTop - element.clientHeight), { once: true });
        element.lastElementChild.style.height = '400px';
        element.scrollTop += 10;
      }),
  );
  expect(first, 'the subject is real: the first scroll found the end past the slack').toBeGreaterThan(48);
  await frames(page, 3);
  expect(await shortOfBottom(page), 'the grown row is followed').toBeLessThanOrEqual(1);

  await list.hover();
  await page.mouse.wheel(0, -200);
  await expect.poll(() => shortOfBottom(page)).toBeGreaterThan(100);
  const left = await list.evaluate((element) => element.scrollTop);
  await page.locator('[data-demo-add]').click();
  await expect(rows).toHaveCount(7);
  await frames(page, 4);
  expect(await list.evaluate((element) => element.scrollTop), 'a reader who scrolled up stays where they are').toBe(left);
  await list.evaluate((element) => (element.scrollTop = element.scrollHeight));
  await frames(page, 3);
  await page.locator('[data-demo-add]').click();
  await expect(rows).toHaveCount(8);
  await frames(page, 4);
  expect(await shortOfBottom(page), 'back at the bottom, they follow again').toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});
