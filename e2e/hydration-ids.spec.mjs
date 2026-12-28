/**
 * The ids of a page rendered on a server, once the browser has hydrated it. On a phone the browser draws what the server did not, the
 * shell's menu, before the page: every id is still the server's, none is on the page twice, and each dialog is named by its own
 * heading and no other. Over the host app's two pages and the page of every example, at a phone's width and a desktop's.
 */
import { expect, test } from '@playwright/test';
import { CONSUMER, EXAMPLES, collectErrors } from './lane.mjs';

const REFERENCES = ['aria-labelledby', 'aria-describedby', 'aria-controls', 'for'];

/** Keeps each server node's id and what it refers to, before the first script of the application runs. */
function keepServerIds(references) {
  document.addEventListener('readystatechange', () => {
    if (document.readyState !== 'interactive') return;
    window.__server = [...document.querySelectorAll('body *')].map((element) => ({
      element,
      id: element.id,
      refers: Object.fromEntries(references.map((name) => [name, element.getAttribute(name)])),
    }));
  });
}

for (const [screen, viewport] of [
  ['a phone', { width: 390, height: 844 }],
  ['a desktop', { width: 1440, height: 900 }],
]) {
  for (const [name, address] of [
    ['the home page', `${CONSUMER}/`],
    ['the lazy page', `${CONSUMER}/lazy`],
    ['the page of every example', `${EXAMPLES}/`],
  ]) {
    test(`on ${screen}, ${name} keeps every id the server gave, each once, and each dialog its own heading`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize(viewport);
      await page.addInitScript(keepServerIds, REFERENCES);
      await page.goto(address);
      // Angular takes the server's annotations off as it hydrates; the last one gone, the whole page has.
      await expect.poll(() => page.locator('[ngh]').count()).toBe(0);
      const found = await page.evaluate((references) => {
        const kept = window.__server.filter(({ element }) => element.isConnected);
        const all = [...document.querySelectorAll('[id]')].map((element) => element.id);
        const say = (element) => element.localName + (element.dataset['part'] ? `[${element.dataset['part']}]` : '');
        const dialogs = [...document.querySelectorAll('dialog[aria-labelledby]')];
        return {
          given: kept.filter(({ id }) => id.startsWith('nas-')).length,
          menus: document.querySelectorAll('dialog[data-part="mobile-menu"]').length,
          dialogs: dialogs.length,
          moved: kept
            .filter(({ element, id }) => id && element.id !== id)
            .map(({ element, id }) => `${say(element)}: ${id} is ${element.id}`),
          refers: kept.flatMap(({ element, refers }) =>
            references
              .filter((name) => refers[name] && refers[name] !== element.getAttribute(name))
              .map((name) => `${say(element)} ${name}: ${refers[name]} is ${element.getAttribute(name)}`),
          ),
          twice: all.filter((id, i) => all.indexOf(id) !== i),
          misnamed: dialogs
            .filter((dialog) => {
              const named = dialog.getAttribute('aria-labelledby').split(/\s+/);
              return named.length !== 1 || document.getElementById(named[0])?.closest('dialog') !== dialog;
            })
            .map((dialog) => `${dialog.getAttribute('aria-labelledby')} names ${dialog.querySelector('h2, h3, h4')?.textContent.trim()}`),
        };
      }, REFERENCES);
      expect(found.given, 'the server gave ids').toBeGreaterThan(0);
      // The menu is what the server did not draw: only a phone has it.
      if (name !== 'the page of every example') expect(found.menus).toBe(screen === 'a phone' ? 1 : 0);
      if (name === 'the home page') expect(found.dialogs).toBeGreaterThanOrEqual(3);
      expect(found.misnamed).toEqual([]);
      expect(found.moved).toEqual([]);
      expect(found.refers).toEqual([]);
      expect(found.twice).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}
