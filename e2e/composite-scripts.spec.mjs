/**
 * The composites' named browser scripts, in Chromium, Firefox and WebKit: what jsdom cannot lay out, focus or time. The splitter by a drag and by the
 * keys, right to left too; a row of tabs that holds more than it shows; the reorder list by keyboard with its place said; the growing
 * text area at its most rows, both ways; the tree's window and its partly ticked parents; a keyboard walk of each part's page; the
 * record editor keeping a keystroke through a pushed refresh; the list helpers' inertness beside a live element's; both doors of the
 * leave guard; a key pressed as a submenu opens; a search box's arrows; an autocomplete loading under axe. Each look the pages ask
 * for is shot for the evidence folder.
 */
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { DEMO, THEMES, axe, collectErrors, openPart, outFolder, pickTheme, settled } from './lane.mjs';

const byId = (page, id) => page.locator(`[data-testid="${id}"]`);
const example = (page, id) => page.locator(`[data-example="${id}"]`);
/** Where a test's shots go: a folder per browser, so two never write one file. */
const shots = () => outFolder('composites', test.info().project.name);

/** Opens a demo screen that is not a part's page (the record editor, the wizard lab). */
async function openScreen(page, screen, theme = 'light') {
  await page.goto(`${DEMO}/${screen}`);
  await page.locator(`[data-demo-part="${screen}"]`).waitFor();
  await pickTheme(page, theme);
  await page.mouse.move(0, 0);
  await settled(page);
}

test('the splitter by a drag and by the keys: its place moves and is said in aria-valuenow, within the least sizes', async ({ page }) => {
  const errors = collectErrors(page);
  // Storage is cleared once, on the first load: the reload below must find the share kept.
  await page.addInitScript(() => {
    if (window.sessionStorage.getItem('cleared')) return;
    localStorage.clear();
    window.sessionStorage.setItem('cleared', 'yes');
  });
  await openPart(page, 'splitter');
  const separator = example(page, 'splitter-panes').getByRole('separator');
  const now = async () => Number(await separator.getAttribute('aria-valuenow'));
  expect(await now()).toBe(35);
  const box = await separator.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  const dragged = await now();
  expect(dragged, 'a drag toward the end grows the start pane').toBeGreaterThan(40);
  await separator.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(now).toBe(Math.round(Math.min(Number(await separator.getAttribute('aria-valuemax')), dragged + 5)));
  await page.keyboard.press('Home');
  await expect.poll(now).toBe(Number(await separator.getAttribute('aria-valuemin')));
  const start = await example(page, 'splitter-panes').locator('[data-part="split-start"]').boundingBox();
  expect(start.width, 'Home leaves the start pane its least 160 px').toBeGreaterThanOrEqual(159);
  await page.keyboard.press('End');
  const end = await example(page, 'splitter-panes').locator('[data-part="split-end"]').boundingBox();
  expect(end.width, 'End leaves the end pane its least 200 px').toBeGreaterThanOrEqual(199);
  await page.reload();
  await page.locator('[data-demo-part="splitter"]').waitFor();
  await expect
    .poll(() => separator.getAttribute('aria-valuenow'), 'the share kept under its storage key')
    .toBe(String(Number(await separator.getAttribute('aria-valuemax'))));
  expect(errors).toEqual([]);
});

test('the splitter right to left: the start pane sits at the right, and the arrow toward the line end grows it', async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
  await openPart(page, 'splitter');
  await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
  const panes = example(page, 'splitter-panes');
  const separator = panes.getByRole('separator');
  const start = await panes.locator('[data-part="split-start"]').boundingBox();
  const end = await panes.locator('[data-part="split-end"]').boundingBox();
  expect(start.x, 'the start pane is the right one').toBeGreaterThan(end.x);
  await separator.focus();
  const before = Number(await separator.getAttribute('aria-valuenow'));
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => Number(await separator.getAttribute('aria-valuenow'))).toBe(before + 5);
  await page.screenshot({ path: join(shots(), 'splitter--rtl.png') });
});

test('a row of tabs that holds more than it shows: the buttons scroll it, and the keys reach the last tab in view', async ({ page }) => {
  await openPart(page, 'tabs');
  const docs = example(page, 'tabs-documents');
  const row = docs.getByRole('tablist');
  const on = docs.locator('[data-part="tabs-scroll-on"]');
  const back = docs.locator('[data-part="tabs-scroll-back"]');
  await expect(on).toBeVisible();
  await expect(back).toHaveClass(/invisible/);
  await expect(on).toHaveAttribute('aria-hidden', 'true');
  await expect(on).toHaveAttribute('tabindex', '-1');
  await on.click();
  await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  await expect(back).not.toHaveClass(/invisible/);
  await docs.getByRole('tab', { selected: true }).focus();
  await page.keyboard.press('End');
  const last = docs.getByRole('tab').last();
  await expect(last).toBeFocused();
  await expect
    .poll(async () => {
      const [tab, list] = [await last.boundingBox(), await row.boundingBox()];
      return tab.x >= list.x - 1 && tab.x + tab.width <= list.x + list.width + 1;
    }, 'the focused tab is inside the row')
    .toBe(true);
  await page.screenshot({ path: join(shots(), 'tabs--overflowing.png') });
});

test('a row that holds every tab is a plain row; with wrap a full row wraps onto more lines, every tab in sight', async ({ page }) => {
  await openPart(page, 'tabs');
  for (const id of ['tabs-border', 'tabs-lift']) {
    const fits = example(page, id);
    await expect(fits.getByRole('tab').first()).toBeVisible();
    await expect(fits.locator('[data-part^="tabs-scroll-"]'), `${id}: no scroll button`).toHaveCount(0);
    expect(await fits.getByRole('tablist').evaluate((el) => window.getComputedStyle(el).overflowX), `${id}: no scroll box`).toBe('visible');
  }
  const wrapped = example(page, 'tabs-wrap');
  await expect(wrapped.getByRole('tab').first()).toBeVisible();
  await expect(wrapped.locator('[data-part^="tabs-scroll-"]'), 'no scroll button').toHaveCount(0);
  const laid = await wrapped.getByRole('tablist').evaluate((list) => {
    const box = list.getBoundingClientRect();
    const tabs = [...list.querySelectorAll('[role="tab"]')].map((tab) => tab.getBoundingClientRect());
    return {
      lines: new Set(tabs.map((tab) => Math.round(tab.top))).size,
      outside: tabs.filter((tab) => tab.left < box.left - 1 || tab.right > box.right + 1).length,
    };
  });
  expect(laid, 'two lines, no tab past the row').toEqual({ lines: 2, outside: 0 });
  await wrapped.screenshot({ path: join(shots(), 'tabs--wrapped.png') });
});

test('the reorder list by keyboard: picked up, each place said as it moves, dropped where it was put', async ({ page }) => {
  const errors = collectErrors(page);
  await openPart(page, 'reorder-list');
  const list = example(page, 'reorder-list-columns');
  const said = list.locator('[data-part="reorder-said"]');
  const handle = byId(page, 'columns-handle-Team');
  await handle.focus();
  await page.keyboard.press('Space');
  await expect(said).toHaveText('Team picked up, position 2 of 4');
  await page.keyboard.press('ArrowDown');
  await expect(said).toHaveText('Position 3 of 4');
  await expect(handle).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(said).toHaveText('Position 4 of 4');
  await page.keyboard.press('Space');
  await expect(said).toHaveText('Team dropped, position 4 of 4');
  await expect(list.locator('[data-part="reorder-item"]')).toHaveText(['Name', 'Start date', 'Notes', 'Team']);
  expect(errors).toEqual([]);
});

test('the reorder list mid-drag, by a pointer on a handle, is shot', async ({ page }) => {
  await openPart(page, 'reorder-list', 'nas-example');
  const handle = byId(page, 'columns-handle-Name');
  const box = await handle.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + 80, { steps: 8 });
  await page.screenshot({ path: join(shots(), 'reorder-list--mid-drag.png') });
  await page.mouse.up();
  await expect(example(page, 'reorder-list-columns').locator('[data-part="reorder-item"]').first()).not.toHaveText('Name');
});

/** Types twelve lines into the growing text area and reads its height, its most rows' height and whether it scrolls. */
async function growToMost(page) {
  await openPart(page, 'grow');
  const area = byId(page, 'note');
  await area.click();
  for (let i = 0; i < 12; i += 1) await page.keyboard.type(`Line ${i + 1}\n`);
  return area.evaluate((el) => {
    const style = getComputedStyle(el);
    const most =
      parseFloat(style.lineHeight) * 5 +
      ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((sum, side) => sum + parseFloat(style[side]), 0);
    return { height: el.getBoundingClientRect().height, most, scrolls: el.scrollHeight > el.clientHeight };
  });
}

test("the growing text area at its most rows, by the browser's own sizing: it stops growing and scrolls", async ({ page }) => {
  const { height, most, scrolls } = await growToMost(page);
  expect(await byId(page, 'note').evaluate((el) => getComputedStyle(el).getPropertyValue('field-sizing'))).toBe('content');
  expect(Math.abs(height - most), `${height} against ${most}`).toBeLessThanOrEqual(2);
  expect(scrolls).toBe(true);
});

test('the growing text area at its most rows, measured where the browser cannot size it: the same stop and the same scroll', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const supports = window.CSS.supports.bind(window.CSS);
    window.CSS.supports = (property, value) => (property === 'field-sizing' ? false : supports(property, value));
  });
  const { height, most, scrolls } = await growToMost(page);
  expect(await byId(page, 'note').evaluate((el) => el.style.height), 'the measured way sets its height').not.toBe('');
  expect(Math.abs(height - most), `${height} against ${most}`).toBeLessThanOrEqual(2);
  expect(scrolls).toBe(true);
});

test("the tree's window: a thousand rows, a few drawn; End reaches the last, drawn in view; a letter goes to its row", async ({ page }) => {
  const errors = collectErrors(page);
  await openPart(page, 'tree');
  const files = example(page, 'tree-folders');
  const tree = files.getByRole('tree');
  expect(await files.getByRole('treeitem').count(), 'a window of the 1,020 rows').toBeLessThan(80);
  await tree.focus();
  await page.keyboard.press('End');
  await expect.poll(() => tree.getAttribute('aria-activedescendant')).toBe(await byId(page, 'files-node-file-20-50').getAttribute('id'));
  await expect(byId(page, 'files-node-file-20-50')).toBeInViewport();
  await page.keyboard.press('Home');
  await page.keyboard.type('Folder 3');
  await expect
    .poll(() => tree.getAttribute('aria-activedescendant'), 'a space inside the typed words is a letter')
    .toMatch(/-node-folder-3$/);
  await page.keyboard.press('Enter');
  await expect(byId(page, 'files-opened')).toHaveText('Folder 3');
  await page.screenshot({ path: join(shots(), 'tree--window.png') });
  expect(errors).toEqual([]);
});

test('the tree by keyboard: Space ticks a child, its parent reads partly ticked, by the property', async ({ page }) => {
  await openPart(page, 'tree', 'dark');
  const tree = example(page, 'tree-permissions').getByRole('tree');
  await tree.focus();
  await page.keyboard.press('Home');
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown']) await page.keyboard.press(key);
  await expect
    .poll(() => tree.getAttribute('aria-activedescendant'))
    .toBe(await byId(page, 'permissions-node-billing.invoices').getAttribute('id'));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await expect(byId(page, 'permissions-value')).toHaveText('reports, billing.invoices');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Space');
  await expect(byId(page, 'permissions-value')).toHaveText('reports, billing.invoices.send');
  const invoices = byId(page, 'permissions-node-billing.invoices');
  await expect(invoices).toHaveAttribute('aria-checked', 'mixed');
  expect(
    await invoices.locator('input[type="checkbox"]').evaluate((box) => [box.indeterminate, box.hasAttribute('indeterminate')]),
  ).toEqual([true, false]);
  await page.screenshot({ path: join(shots(), 'tree--dark.png') });
});

/** Presses Tab until the control has focus, at most a dozen times. */
async function tabUntil(page, control) {
  for (let i = 0; i < 12 && !(await control.evaluate((el) => el === document.activeElement)); i += 1) await page.keyboard.press('Tab');
  await expect(control).toBeFocused();
}

/** The parts walked by keyboard alone: each page's first control reached by Tab, and the keys that move it. */
test('a keyboard walk of the multi-select, the combobox, the date range, the money box and the bullet list', async ({ page }) => {
  const errors = collectErrors(page);
  await openPart(page, 'multi-select');
  const teams = example(page, 'multi-select-teams').locator('[data-part="multi-select-trigger"]');
  await teams.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-part="multi-select-search"]')).toBeFocused();
  await page.keyboard.type('mar');
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(teams).toBeFocused();
  await expect(teams).toHaveAttribute('aria-label', /Marketing/);

  await openPart(page, 'combobox');
  const assignee = byId(page, 'assignee');
  await assignee.focus();
  await page.keyboard.type('elen');
  await expect(page.locator('[data-part="combobox-list"] [role="option"]').filter({ hasText: 'Elena Sato' })).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(assignee).toHaveValue('Elena Sato');

  await openPart(page, 'date-range');
  await byId(page, 'period-from').focus();
  // A date box's own fields take Tab before the next control does, as the browser draws them.
  await tabUntil(page, byId(page, 'period-to'));
  await tabUntil(page, byId(page, 'period-preset-day'));
  await page.screenshot({ path: join(shots(), 'date-range.png') });

  await openPart(page, 'money-box');
  const price = example(page, 'money-box-price').locator('input');
  await price.focus();
  await expect(price).toHaveValue('1234.5');
  await page.keyboard.press('End');
  await page.keyboard.type('99');
  await expect(price, 'a third place is refused').toHaveValue('1234.59');
  await page.keyboard.press('Tab');
  await expect(price).toHaveValue('1,234.59');
  await page.screenshot({ path: join(shots(), 'money-box.png') });

  await openPart(page, 'bullet-list');
  const first = byId(page, 'notes-item-1');
  await first.focus();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('  Two spaces kept  ');
  await expect(byId(page, 'notes-item-2')).toHaveValue('  Two spaces kept  ');
  await page.keyboard.press('Alt+ArrowUp');
  await expect(byId(page, 'notes-item-1')).toHaveValue('  Two spaces kept  ');
  await expect(example(page, 'bullet-list-notes').locator('[data-part="bullet-said"]')).toHaveText('Moved to 1 of 3');
  await page.screenshot({ path: join(shots(), 'bullet-list.png') });
  expect(errors).toEqual([]);
});

test('a keyboard walk of the tabs, the file drop and the frames: Tab reaches each control, and nothing that is not one', async ({
  page,
}) => {
  await openPart(page, 'steps');
  expect(await example(page, 'steps-approval').locator('button, a, [tabindex]').count(), 'steps take no focus').toBe(0);
  await openPart(page, 'file-drop');
  await byId(page, 'import').focus();
  await expect(byId(page, 'import')).toHaveAccessibleDescription('CSV or Excel, up to 50 MB');
  await openPart(page, 'tabs');
  const lift = example(page, 'tabs-lift');
  await lift.getByRole('tab', { selected: true }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(lift.getByRole('tab').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(lift.getByRole('tab').first()).toHaveAttribute('aria-selected', 'true');
  await openPart(page, 'editor-frame');
  await byId(page, 'invoice-section-invoice-lines').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#invoice-lines')).toBeFocused();
  await openPart(page, 'wizard-frame');
  await byId(page, 'project-next').focus();
  await page.keyboard.press('Enter');
  await expect(byId(page, 'project-body'), 'Next waits for a name').toHaveAttribute('aria-label', 'Name');
});

test('the record editor keeps a keystroke through a pushed refresh, and the push reports no change', async ({ page }) => {
  const errors = collectErrors(page);
  await openScreen(page, 'record-editor');
  const name = byId(page, 'record-name');
  const count = async () => Number(await byId(page, 'record-reported').innerText());
  const before = await count();
  await name.click();
  await page.keyboard.press('End');
  await page.keyboard.type(' for the warehouse');
  // The page draws the count on its next render, so the count before the push is read once every keystroke's report has
  // landed: above the count before typing, and the same across two reads 100 ms apart.
  let reported = before;
  await expect
    .poll(
      async () => {
        const first = await count();
        await page.waitForTimeout(100);
        reported = await count();
        return reported > before && reported === first;
      },
      { message: "the typing's reports settle before the push" },
    )
    .toBe(true);
  await page.evaluate(() => document.dispatchEvent(new window.Event('demo-push')));
  await expect(byId(page, 'record-pushes')).toHaveText('1');
  await expect(name, 'the field in use keeps what was typed').toHaveValue('Annual support plan for the warehouse');
  await expect(byId(page, 'record-reference'), 'the push wrote the fields not in use').toHaveValue('Ref 1002');
  expect(Number(await byId(page, 'record-reported').innerText()), 'a pushed value reports nothing').toBe(reported);
  await page.evaluate(() => document.dispatchEvent(new window.Event('demo-push')));
  await expect(byId(page, 'record-tier').locator('[data-part="select-stale"]'), 'the stale value shows as it is').toBeVisible();
  expect(errors).toEqual([]);
});

test('the record editor in each of the five states, and on a phone', { tag: '@once' }, async ({ page }) => {
  await openScreen(page, 'record-editor', 'nas-example');
  for (const look of ['editable', 'loading', 'preview', 'read-only', 'error']) {
    await page.locator(`[data-look="${look}"]`).click();
    await settled(page);
    if (look === 'error') await expect(page.locator('[data-part="field-error"]').first()).toBeVisible();
    if (look === 'preview') await expect(page.locator('[data-part="field-text"]').first()).toBeVisible();
    await page.screenshot({ path: join(shots(), `record-editor--${look}.png`), fullPage: true });
  }
  await page.locator('[data-look="editable"]').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await settled(page);
  const screen = page.locator('[data-demo-part="record-editor"]');
  await screen.screenshot({ path: join(shots(), 'record-editor--phone.png') });
  await pickTheme(page, 'dark');
  await screen.screenshot({ path: join(shots(), 'record-editor--phone-dark.png') });
});

test("the list helpers parse inert: a paste's image event never runs, where the same HTML in a live element runs at once", async ({
  page,
}) => {
  await openPart(page, 'bullet-list');
  const html = '<ul><li><img src="x" onerror="window.__ran = (window.__ran || 0) + 1">Planted</li></ul>';
  const box = byId(page, 'notes-item-1');
  await box.focus();
  await box.evaluate((el, markup) => {
    const event = new window.Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { getData: (type) => (type === 'text/html' ? markup : '') } });
    el.dispatchEvent(event);
  }, html);
  await expect(byId(page, 'notes-item-1'), "the item's words, pasted at the caret").toHaveValue(/Planted$/);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__ran ?? 0), 'the production path: nothing ran').toBe(0);
  await page.evaluate((markup) => {
    const live = document.createElement('div');
    live.innerHTML = markup;
    document.body.append(live);
  }, html);
  await expect.poll(() => page.evaluate(() => window.__ran ?? 0), 'the probe sees a live element run it').toBe(1);
});

test("the leave guard's two doors: a move inside the application asks in the kit's dialog, the browser's unload in its own", async ({
  page,
}) => {
  await openScreen(page, 'wizard-lab');
  await byId(page, 'lab-name').click();
  await page.keyboard.type('Atlas');
  await byId(page, 'wizard-away').click();
  await expect(byId(page, 'leave-title')).toHaveText(/Leave without saving\?/);
  await byId(page, 'leave-cancel').click();
  await expect(page.locator('[data-demo-part="wizard-lab"]'), 'Cancel stays').toBeVisible();
  let asked = '';
  page.once('dialog', async (dialog) => {
    asked = dialog.type();
    await dialog.dismiss();
  });
  await page.close({ runBeforeUnload: true });
  await expect.poll(() => asked).toBe('beforeunload');
});

test('the leave guard lets a finished wizard go with no question', async ({ page }) => {
  await openScreen(page, 'wizard-lab');
  await byId(page, 'lab-name').fill('Atlas');
  await byId(page, 'lab-next').click();
  await byId(page, 'lab-next').click();
  await byId(page, 'lab-next').click();
  await expect(byId(page, 'lab-result')).toHaveText('Created.');
  await byId(page, 'wizard-away').click();
  await expect(page.locator('[data-demo-part="tabs"]')).toBeVisible();
});

test('a key pressed in the moment a submenu opens goes to the submenu, never to the menu above', async ({ page }) => {
  await openPart(page, 'menu');
  const trigger = example(page, 'menu-submenus').locator('[data-part="menu-trigger"]');
  await trigger.click();
  const opener = page.locator('[role="menuitem"][aria-haspopup="true"]').first();
  await opener.focus();
  const landed = await opener.evaluate(
    (item) =>
      new Promise((done) => {
        const submenu = document.getElementById(item.getAttribute('aria-controls'));
        // The submenu's first draw writes its place; in that same turn, before anything else runs, the next key goes down.
        const watch = new window.MutationObserver(() => {
          watch.disconnect();
          document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
          window.setTimeout(() => done(document.activeElement?.textContent?.trim() ?? ''), 300);
        });
        watch.observe(submenu, { attributes: true, attributeFilter: ['style'] });
        item.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
      }),
  );
  const rows = await page
    .locator(`[id="${await opener.getAttribute('aria-controls')}"] > nas-menu-items > [role="menuitem"]`)
    .allInnerTexts();
  expect(landed, 'focus on the submenu second row').toBe(rows[1]?.trim());
});

test("the arrows typed in a select's search box move through its list", async ({ page }) => {
  await openPart(page, 'select');
  const trigger = example(page, 'select-search').locator('[data-part="select-trigger"]');
  await trigger.click();
  const search = page.locator('[data-part="select-search"]');
  await expect(search).toBeFocused();
  const first = await search.getAttribute('aria-activedescendant');
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => search.getAttribute('aria-activedescendant')).not.toBe(first);
  await page.keyboard.press('End');
  const last = page.locator('[data-part="select-list"] [role="option"]').last();
  await expect.poll(() => search.getAttribute('aria-activedescendant')).toBe(await last.getAttribute('id'));
});

test(
  'axe over an autocomplete while its suggestions load: a busy list holds no option yet, and says so',
  { tag: '@once' },
  async ({ page }) => {
    // The example's stand-in server answers after 400 ms: here it never does, so the scan always meets the list loading.
    await page.addInitScript(() => {
      const later = window.setTimeout.bind(window);
      window.setTimeout = (run, ms, ...rest) => (ms === 400 ? 0 : later(run, ms, ...rest));
    });
    await openPart(page, 'combobox');
    await byId(page, 'assignee').click();
    await expect(page.locator('[data-part="list-busy"]'), 'the list is loading').toBeVisible();
    expect(await axe(page)).toEqual([]);
    await expect(page.locator('[data-part="combobox-list"]')).toHaveAttribute('aria-busy', 'true');
  },
);

for (const screen of ['record-editor', 'wizard-lab']) {
  for (const theme of THEMES) {
    test(`axe: the ${screen} screen under ${theme}`, { tag: '@once' }, async ({ page }) => {
      const errors = collectErrors(page);
      await openScreen(page, screen, theme);
      expect(await axe(page)).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}
