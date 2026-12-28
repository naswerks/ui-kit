/**
 * A strict content security policy over the host app's pages, rendered on a server: under `style-src 'self'` the browser refuses
 * each style attribute the server wrote, and once the page has hydrated every part it sizes stands as it does with no policy, since
 * the parts set their styles through each element's style object, which a policy allows.
 */
import { expect, test } from '@playwright/test';
import { CONSUMER, collectErrors } from './lane.mjs';

/** Opens a page under a policy, or none, its stylesheet linked and none of it inlined, as a host sets up its build for one. */
async function openUnder(page, path, policy) {
  await page.route(`${CONSUMER}${path}`, async (route) => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace(/<style>[\s\S]*?<\/style>/g, '')
      .replace(/<noscript>[\s\S]*?<\/noscript>/g, '')
      .replace(/ media="print"( (onload|data-beasties-media)="[^"]*")?/g, '');
    await route.fulfill({
      response,
      body,
      headers: { 'content-type': 'text/html', ...(policy ? { 'content-security-policy': policy } : {}) },
    });
  });
  await page.goto(`${CONSUMER}${path}`);
}

/** Every element that carries a style, with what each of its styles computes to. */
const styled = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('nas-shell [style]')].map((element) => {
      const computed = getComputedStyle(element);
      const names = [...element.style];
      return `${element.closest('[data-part]')?.getAttribute('data-part')}: ${names.map((name) => `${name} ${computed.getPropertyValue(name)}`).join(', ')}`;
    }),
  );

for (const [path, marks] of [
  ['/', ['tree-node', 'virtual-spacer']],
  ['/lazy', []],
]) {
  test(`the page at ${path} hydrates under style-src 'self' and is laid out as with no policy`, async ({ browser }) => {
    const plain = await (await browser.newContext()).newPage();
    await openUnder(plain, path, null);
    await plain.locator('[data-part$="select-trigger"]').first().click();
    const wanted = await styled(plain);
    for (const mark of marks) expect(wanted.join('\n'), 'the subject is real').toContain(mark);

    const strict = await (await browser.newContext()).newPage();
    const errors = collectErrors(strict);
    await openUnder(strict, path, "style-src 'self'");
    await strict.locator('[data-part$="select-trigger"]').first().click();
    await expect.poll(() => styled(strict)).toEqual(wanted);
    // The browser says each attribute it refused, and nothing else goes wrong: no mismatch, no script error.
    expect(errors.filter((line) => !/style-src/.test(line))).toEqual([]);
    if (marks.length) expect(errors.length).toBeGreaterThan(0);
    await plain.context().close();
    await strict.context().close();
  });
}
