/**
 * An example that declares a sized frame as its poster fits that frame: a documentation page draws the frame first and mounts the
 * example in it when it scrolls near, so an example taller than its frame would push the page down as it arrives. Each one is drawn
 * on its part page at a documentation column's width (48rem, the preview's border and padding inside it) and at the two a phone
 * leaves it, and its drawn height, what it scrolls included, is held at or under its frame's. On those phones, too, no cell of a
 * table prints its words over the next.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { DEMO, PARTS, ROOT, openPart } from './lane.mjs';

const manifest = JSON.parse(readFileSync(join(ROOT, 'dist/ui-kit/examples-manifest.json'), 'utf8'));
const FRAMES = manifest.examples.filter((example) => example.poster?.kind === 'frame');
const REM = 16;

test('the manifest names the frames the examples declare', () => {
  expect(FRAMES.length, 'the subject is real: examples declare sized frames').toBeGreaterThan(0);
  for (const example of FRAMES) expect(example.poster.height, example.id).toMatch(/^\d+(\.\d+)?rem$/);
});

/** What a phone 390 and one 360 wide leave an example, inside a documentation page's margins and its preview's padding, in pixels. */
const PHONES = [
  { screen: 390, room: 284 },
  { screen: 360, room: 254 },
];
/** Opens a part on such a phone, a finger for its pointer, so its controls take their touch size. */
const openOnAPhone = async (browser, part, { screen, room }) => {
  const page = await browser.newPage({ viewport: { width: screen, height: 844 }, isMobile: true, hasTouch: true });
  await page.goto(`${DEMO}/${part}`);
  await page.locator(`[data-demo-part="${part}"]`).waitFor();
  await page.addStyleTag({ content: `[data-example-stage] { box-sizing: content-box !important; width: ${room}px; }` });
  return page;
};

/** How tall an example draws in its stage, what it scrolls included. */
const heightOf = (stage) =>
  stage.evaluate((element) => {
    const style = getComputedStyle(element);
    const inset = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const inner = [...element.children].reduce((sum, child) => sum + child.getBoundingClientRect().height, 0);
    return Math.max(inner, element.scrollHeight - inset);
  });

for (const example of FRAMES) {
  test(`${example.id} fits its ${example.poster.height} frame at a documentation column's width and on a phone`, async ({
    page,
    browser,
  }) => {
    const frame = parseFloat(example.poster.height) * REM;
    const stageOf = (on) => on.locator(`[data-example="${example.id}"] [data-example-stage]`);
    await openPart(page, example.part);
    await page.addStyleTag({ content: '[data-demo-part] { max-width: 48rem !important; width: 48rem; }' });
    await stageOf(page).waitFor();
    const drawn = { column: await heightOf(stageOf(page)) };
    for (const phone of PHONES) {
      const small = await openOnAPhone(browser, example.part, phone);
      await stageOf(small).waitFor();
      // A text area that grows measures its lines again once its width changes.
      await small.waitForTimeout(300);
      drawn[phone.screen] = await heightOf(stageOf(small));
      await small.close();
    }
    console.log(`poster frame: ${example.id} draws ${JSON.stringify(drawn)} in its ${example.poster.height} (${frame}px)`);
    for (const [where, height] of Object.entries(drawn)) expect(height, `${example.id}, ${where}`).toBeLessThanOrEqual(frame);
  });
}

test("on a phone no cell of an example's table prints its words over the next", async ({ browser }) => {
  test.setTimeout(240_000);
  const over = [];
  let cells = 0;
  for (const phone of PHONES) {
    for (const part of PARTS) {
      const page = await openOnAPhone(browser, part, phone);
      const found = await page.locator('[data-example] :is(td, th)').evaluateAll((all) =>
        all.map((cell) => {
          const words = document.createRange();
          words.selectNodeContents(cell);
          const past = Math.round(words.getBoundingClientRect().right - cell.getBoundingClientRect().right);
          const cut = getComputedStyle(cell).overflowX !== 'visible' || !!cell.querySelector('.truncate, .sr-only');
          return past > 0 && !cut ? `${cell.closest('[data-example]').dataset.example}: "${cell.textContent.trim()}" ${past}px` : null;
        }),
      );
      cells += found.length;
      over.push(...found.filter(Boolean).map((line) => `${phone.screen} ${line}`));
      await page.close();
    }
  }
  expect(cells, 'the subject is real: examples draw tables').toBeGreaterThan(100);
  expect(over).toEqual([]);
});
