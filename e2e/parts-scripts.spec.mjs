/**
 * The general parts' named scripts, in Chromium: what jsdom cannot scroll, lay out, touch or time. A swipe that starts on a tab a
 * person may reorder; an Escape in a dialog open over a side panel; a toast that keeps its time while it has focus, and two that are
 * both said; a click in place of each drag; a tooltip while something else on the page scrolls, and as a dialog opens on its host; a row of tabs whose counts arrive
 * later; a tall tree filled as it is drawn; a followed list that is replaced
 * by a short one; the record view's Tab stops; the page header's trail; the steps on a phone and on a desktop.
 */
import { expect, test } from '@playwright/test';
import { DEMO, axe, collectErrors, openPart, settled } from './lane.mjs';

test.skip(({ browserName }) => browserName !== 'chromium', 'the named scripts run in Chromium; the floating check runs in all three');

const byId = (page, id) => page.locator(`[data-testid="${id}"]`);
const example = (page, id) => page.locator(`[data-example="${id}"]`);

test.describe('on a touch screen, a row of tabs a person may reorder', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 420 } });

  /** Opens the row, narrow enough that it scrolls, and answers it with a tab's middle. */
  async function openRow(page) {
    await openPart(page, 'reorder-list');
    const row = example(page, 'reorder-list-tabs').getByRole('tablist');
    await example(page, 'reorder-list-tabs')
      .locator('nas-tabs')
      .evaluate((element) => (element.style.width = '220px'));
    await expect.poll(() => row.evaluate((el) => el.scrollWidth > el.clientWidth + 1), 'the row holds more than it shows').toBe(true);
    await row.evaluate((element) => element.scrollIntoView({ block: 'center' }));
    const box = await row.getByRole('tab').first().boundingBox();
    return { row, x: box.x + box.width / 2, y: box.y + box.height / 2, cdp: await page.context().newCDPSession(page) };
  }

  const order = (page) =>
    example(page, 'reorder-list-tabs')
      .getByRole('tab')
      .evaluateAll((tabs) => tabs.map((tab) => tab.dataset.tab));

  /**
   * Waits until the page has stopped scrolling, and answers where. A swipe goes on by itself after the finger lifts: a finger that
   * lands while the page still moves is taken as more of that scroll, wherever it goes.
   */
  const atRest = (page) =>
    page.evaluate(
      () =>
        new Promise((done) => {
          let last = document.scrollingElement.scrollTop;
          let still = 0;
          const look = () => {
            const now = document.scrollingElement.scrollTop;
            still = now === last ? still + 1 : 0;
            last = now;
            if (still >= 10) done(now);
            else requestAnimationFrame(look);
          };
          requestAnimationFrame(look);
        }),
    );

  test('a swipe along the row scrolls it, a swipe up scrolls the page, and neither moves a tab', async ({ page }) => {
    const { row, x, y, cdp } = await openRow(page);
    /** A finger that goes down on the tab and moves at once, as a swipe does. */
    const swipe = async (dx, dy) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let step = 1; step <= 8; step += 1)
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: x + (dx * step) / 8, y: y + (dy * step) / 8 }],
        });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    const top = () => page.evaluate(() => document.scrollingElement.scrollTop);
    const before = await top();
    await swipe(0, before > 0 ? 90 : -90);
    await expect.poll(async () => Math.abs((await top()) - before), { message: 'the page scrolled' }).toBeGreaterThan(20);
    await atRest(page);
    await page.evaluate((to) => (document.scrollingElement.scrollTop = to), before);
    expect(Math.abs((await atRest(page)) - before), 'the page is back where the row was measured, and still').toBeLessThan(1);
    await swipe(-60, 0);
    await expect.poll(() => row.evaluate((element) => element.scrollLeft), { message: 'the row scrolled' }).toBeGreaterThan(10);
    expect(await order(page)).toEqual(['budget', 'roadmap', 'pricing', 'hiring']);
  });

  test('a finger that rests on a tab and does not move opens its menu of moves; moved after that, it drags nothing', async ({ page }) => {
    const { x, y, cdp } = await openRow(page);
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at === null ? [] : [{ x: at, y }] });
    await touch('touchStart', x);
    const menu = page.locator('[data-part="tab-moves"]');
    await expect(menu).toBeVisible();
    for (let moved = 10; moved <= 120; moved += 10) await touch('touchMove', x + moved);
    await touch('touchEnd', null);
    expect(await order(page), 'no tab was dragged').toEqual(['budget', 'roadmap', 'pricing', 'hiring']);
    await menu.getByRole('menuitem', { name: 'Move to end' }).tap();
    await expect.poll(() => order(page)).toEqual(['roadmap', 'pricing', 'hiring', 'budget']);
    await expect(menu).toHaveCount(0);
  });

  test('a finger that rests on a tab, then moves, drags it', async ({ page }) => {
    const { x, y, cdp } = await openRow(page);
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at === null ? [] : [{ x: at, y }] });
    await touch('touchStart', x);
    await page.waitForTimeout(400);
    for (let moved = 10; moved <= 120; moved += 10) await touch('touchMove', x + moved);
    await touch('touchEnd', null);
    await expect.poll(() => order(page).then((ids) => ids.indexOf('budget'))).toBeGreaterThan(0);
  });
});

test('Escape in a dialog open over a panel beside the page closes the dialog alone; the next one closes the panel', async ({ page }) => {
  await openPart(page, 'side-panel');
  await example(page, 'side-panel-filters').getByRole('button', { name: 'Filters beside the list' }).click();
  const panel = byId(page, 'filters-beside');
  await expect(panel).toHaveJSProperty('open', true);
  await panel.evaluate((element) => {
    const dialog = document.createElement('dialog');
    dialog.id = 'over';
    dialog.innerHTML = '<button type="button">Save</button>';
    element.querySelector('[data-part="side-panel-body"]').append(dialog);
    dialog.showModal();
  });
  await page.keyboard.press('Escape');
  await expect(page.locator('#over')).toHaveJSProperty('open', false);
  await expect(panel).toHaveJSProperty('open', true);
  await byId(page, 'filters-beside-close').focus();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveJSProperty('open', false);
});

test('a toast with focus stays while the pointer comes and goes, and closes once focus leaves', async ({ page }) => {
  await page.goto(`${DEMO}/floating-lab`);
  await byId(page, 'page-timed').click();
  const toast = byId(page, 'timed');
  await byId(page, 'timed-close').focus();
  await toast.hover();
  await page.mouse.move(2, 2);
  await page.waitForTimeout(6500);
  await expect(toast, 'the pointer left; focus did not').toBeVisible();
  await expect(byId(page, 'timed-close')).toBeFocused();
  await byId(page, 'page-timed').focus();
  await expect(toast).toHaveCount(0, { timeout: 8000 });
});

test('two toasts raised at once are both said', async ({ page }) => {
  await openPart(page, 'toast');
  await page.evaluate(() => {
    window.__said = [];
    const region = document.querySelector('nas-toast-host [data-part="live-polite"]');
    new window.MutationObserver(() => window.__said.push(region.textContent)).observe(region, { childList: true, subtree: true });
    for (const button of document.querySelectorAll('[data-example="toast-kinds"] button'))
      if (/Save|Export/.test(button.textContent)) button.click();
  });
  const said = () => page.evaluate(() => window.__said.join(' | '));
  await expect.poll(said).toContain('Report saved');
  await expect.poll(said).toContain('The export is ready');
});

test('an open tooltip stays while a log elsewhere on the page scrolls, and closes as its own host is scrolled', async ({ page }) => {
  await openPart(page, 'tooltip');
  const host = example(page, 'tooltip-badge').locator('.badge');
  const tooltip = page.locator('[data-part="tooltip"]');
  await page.evaluate(() => {
    const log = Object.assign(document.createElement('div'), { id: 'log', innerHTML: '<div style="height:2000px">a log</div>' });
    log.style.cssText = 'height:80px;overflow:auto';
    document.querySelector('[data-demo-part]').append(log);
    document.querySelector('[data-example="tooltip-badge"] [data-example-stage]').style.cssText =
      'height:80px;overflow:auto;padding-bottom:400px';
  });
  await host.hover();
  await expect(tooltip).toBeVisible();
  await page.evaluate(() => (document.querySelector('#log').scrollTop = 500));
  await page.waitForTimeout(200);
  await expect(tooltip, 'the log moved nothing under the pointer').toBeVisible();
  await page.evaluate(() => (document.querySelector('[data-example="tooltip-badge"] [data-example-stage]').scrollTop = 20));
  await expect(tooltip).toHaveCount(0);
});

for (const touch of [false, true]) {
  test.describe(touch ? 'on a touch screen' : 'with a mouse', () => {
    test.use(touch ? { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } } : {});

    test('a dialog that opens on a host with a tooltip opens no bubble, however it was opened; a Tab onto the host does', async ({
      page,
    }) => {
      await page.goto(`${DEMO}/floating-lab`);
      await page.locator('[data-demo-part="floating-lab"]').waitFor();
      // A page's own dialog, its first stop a badge with a tooltip, and the button that opens it.
      await page.evaluate(() => {
        const opener = Object.assign(document.createElement('button'), { id: 'opener', textContent: 'Open' });
        const dialog = Object.assign(document.createElement('dialog'), { id: 'terms', innerHTML: '<button id="after">After</button>' });
        dialog.prepend(document.querySelector('[data-testid="lab-tooltip"]'));
        opener.addEventListener('click', () => dialog.showModal());
        document.querySelector('[data-demo-part="floating-lab"]').prepend(opener, dialog);
      });
      const host = byId(page, 'lab-tooltip');
      const bubble = page.locator('[data-part="tooltip"]');
      const opener = page.locator('#opener');
      const ways = {
        'by Enter': async () => {
          await opener.focus();
          await page.keyboard.press('Enter');
        },
        'by a press': () => (touch ? opener.tap() : opener.click()),
        'by a script': () => page.evaluate(() => document.querySelector('#terms').showModal()),
      };
      for (const [way, open] of Object.entries(ways)) {
        await open();
        await expect(host, way).toBeFocused();
        await page.waitForTimeout(300);
        await expect(bubble, way).toHaveCount(0);
        await page.keyboard.press('Escape');
        await expect(page.locator('#terms'), way).toHaveJSProperty('open', false);
      }
      await ways['by Enter']();
      await page.keyboard.press('Tab');
      await expect(page.locator('#after')).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(host).toBeFocused();
      await expect(bubble, 'a key moved focus onto it').toBeVisible();
    });
  });
}

test('focus handed back to a host with a tooltip, as a dialog closes on Escape, opens no bubble', async ({ page }) => {
  await openPart(page, 'tooltip');
  const host = example(page, 'tooltip-badge').locator('.badge');
  await host.evaluate((element) => {
    element.setAttribute('tabindex', '0');
    element.focus();
    const dialog = Object.assign(document.createElement('dialog'), { id: 'over', innerHTML: '<button>Close</button>' });
    document.body.append(dialog);
    dialog.showModal();
  });
  await page.keyboard.press('Escape');
  await expect(host).toBeFocused();
  await page.waitForTimeout(300);
  await expect(page.locator('[data-part="tooltip"]')).toHaveCount(0);
});

/** Whether the whole of a row's open tab shows. */
const showsOpenTab = (row) =>
  row.evaluate((element) => {
    const [box, tab] = [element, element.querySelector('[aria-selected="true"]')].map((one) => one.getBoundingClientRect());
    return tab.left >= box.left - 1 && tab.right <= box.right + 1;
  });
/** The first two tabs widen, as they do when their counts arrive. */
const widenTabs = (row, px) =>
  row.evaluate((element, width) => {
    for (const tab of [...element.querySelectorAll('[role="tab"]')].slice(0, 2)) tab.style.minWidth = `${width}px`;
  }, px);

test('the open tab stays whole in view as counts widen the row, until a person scrolls the row themselves', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPart(page, 'tabs');
  const docs = example(page, 'tabs-documents');
  const row = docs.getByRole('tablist');
  await docs.getByRole('tab').nth(2).click();
  const inView = () => showsOpenTab(row);
  await expect.poll(inView).toBe(true);
  await widenTabs(row, 180);
  await expect.poll(inView).toBe(true);
  await row.hover();
  await page.mouse.wheel(-2000, 0);
  await expect.poll(() => row.evaluate((element) => element.scrollLeft)).toBe(0);
  await widenTabs(row, 200);
  await page.waitForTimeout(300);
  expect(await row.evaluate((element) => element.scrollLeft), 'where the person left it').toBe(0);
  await docs.getByRole('tab').nth(1).focus();
  await page.keyboard.press('Enter');
  await expect.poll(inView, 'another tab opens').toBe(true);
});

test('a row set to wrap is one line on a phone, and keeps its open tab whole in view there too', async ({ page }) => {
  await openPart(page, 'tabs');
  const row = byId(page, 'wrapped');
  const beyond = () => row.evaluate((element) => element.scrollWidth - element.clientWidth);
  /** Opens a tab where it stands: nothing but the row brings it into view. */
  const open = (at) => row.evaluate((element, index) => [...element.querySelectorAll('[role="tab"]')].at(index).click(), at);
  await open(-1);
  expect(await beyond(), 'a wide screen: every tab in sight').toBe(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(beyond, 'a phone: more than the row shows').toBeGreaterThan(100);
  await expect.poll(() => showsOpenTab(row), 'the row narrowed').toBe(true);
  await widenTabs(row, 180);
  await expect.poll(() => showsOpenTab(row), 'counts arrived').toBe(true);
  await open(0);
  await expect.poll(() => showsOpenTab(row), 'the first tab opened').toBe(true);
  await open(-1);
  await expect.poll(() => showsOpenTab(row), 'the last tab opened').toBe(true);
});

test('a tree made taller is filled to its foot, with no scroll', async ({ page }) => {
  await openPart(page, 'tree');
  const scroller = example(page, 'tree-folders').locator('[data-part="tree-scroll"]');
  await scroller.evaluate((element) => (element.style.maxBlockSize = '1200px'));
  await expect
    .poll(() =>
      scroller.evaluate((element) => {
        const last = [...element.querySelectorAll('[data-part="tree-node"]')].at(-1).getBoundingClientRect();
        return last.bottom >= element.getBoundingClientRect().bottom;
      }),
    )
    .toBe(true);
});

test("the tree's focus ring is drawn, whole, inside the box its scroll area shows", async ({ page }) => {
  await openPart(page, 'tree');
  const files = example(page, 'tree-folders');
  await files.locator('[data-part="tree-search"]').focus();
  await page.keyboard.press('Tab');
  const tree = files.getByRole('tree');
  await expect(tree).toBeFocused();
  const ring = await tree.evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth), offset: parseFloat(style.outlineOffset) };
  });
  expect(ring.style).toBe('solid');
  expect(ring.width).toBeGreaterThanOrEqual(2);
  expect(ring.offset + ring.width, 'nothing of it outside the box').toBeLessThanOrEqual(0);
});

test('a followed list replaced by a short one is followed again as it grows, from a reader at its very top', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${DEMO}/follow-lab`);
  const list = page.locator('[data-demo-follow]');
  await list.locator('li').first().waitFor();
  await list.evaluate((element) => (element.scrollTop = 0));
  await page.waitForTimeout(100);
  // Every row but the first leaves, as a new conversation takes an old one's place: nothing is left to scroll.
  await list.evaluate((element) => [...element.children].slice(1).forEach((row) => (row.style.display = 'none')));
  await page.waitForTimeout(100);
  for (let row = 0; row < 8; row += 1) {
    await page.locator('[data-demo-add]').click();
    await page.waitForTimeout(60);
  }
  await expect
    .poll(() => list.evaluate((element) => Math.round(element.scrollHeight - element.scrollTop - element.clientHeight)))
    .toBeLessThanOrEqual(1);
  expect(await list.evaluate((element) => element.scrollTop), 'the subject is real: the list outgrew its box').toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('the record view opens by its button, its details drawn then, and Tab never stops on its backdrop', async ({ page }) => {
  await openPart(page, 'record-view');
  const shown = example(page, 'record-view-closed');
  await expect(shown.locator('dt')).toHaveCount(0);
  await shown.getByRole('button', { name: 'View Avery Lane' }).click();
  await expect(shown.getByRole('dialog', { name: 'Avery Lane' })).toBeVisible();
  await expect(shown.locator('dt').first()).toHaveText('Company');
  await settled(page);
  for (let i = 0; i < 8; i += 1) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('.modal-backdrop')), `stop ${i + 1}`).toBe(false);
  }
  await page.keyboard.press('Escape');
  await expect(shown.getByRole('button', { name: 'View Avery Lane' })).toBeFocused();
});

test('the trail is a landmark named Breadcrumb, its last crumb the current page', async ({ page }) => {
  await openPart(page, 'page-header');
  const header = example(page, 'page-header-breadcrumbs');
  const trail = header.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(trail).toHaveCount(1);
  await expect(trail.getByRole('link')).toHaveText(['Teams']);
  await expect(trail.locator('[aria-current="page"]')).toHaveText('Planner');
});

for (const [part, id] of [
  ['steps', 'steps-approval'],
  ['wizard-frame', 'wizard-frame-project'],
]) {
  test(`${id}: the steps go down the page on a phone, nothing to scroll sideways, and across it on a desktop`, async ({ page }) => {
    await openPart(page, part);
    const list = example(page, id).locator('[data-part="steps"]');
    /** Where the second step stands from the first, and how far the list scrolls sideways. */
    const drawn = () =>
      list.evaluate((element) => {
        const [first, second] = [...element.children].map((step) => step.getBoundingClientRect());
        const way = second.top >= first.bottom ? 'down' : second.left >= first.right ? 'across' : 'neither';
        return { way, beyond: element.scrollWidth - element.clientWidth };
      });
    expect(await drawn()).toEqual({ way: 'across', beyond: 0 });
    for (const width of [390, 360]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await drawn(), `${width} wide`).toEqual({ way: 'down', beyond: 0 });
    }
  });
}

test("the wizard's body shows whole on a phone, under the steps", async ({ page }) => {
  await openPart(page, 'wizard-frame');
  await page.setViewportSize({ width: 390, height: 844 });
  const cut = await byId(page, 'project-body').evaluate((element) => element.scrollHeight - element.clientHeight);
  expect(cut).toBe(0);
  const field = await byId(page, 'project-body').locator('input').boundingBox();
  const next = await byId(page, 'project-next').boundingBox();
  expect(next.y, 'Next stands under the field').toBeGreaterThanOrEqual(field.y + field.height);
});

test.describe('a click in place of a drag', () => {
  const names = (list) =>
    list
      .locator('[data-part="reorder-item"]')
      .allInnerTexts()
      .then((all) => all.map((text) => text.trim()));

  test('a reorder handle clicked opens its menu of moves; a pick moves the item, and focus goes with it', async ({ page }) => {
    const errors = collectErrors(page);
    await openPart(page, 'reorder-list');
    const list = example(page, 'reorder-list-columns');
    await byId(page, 'columns-handle-Name').click();
    const menu = byId(page, 'columns-moves-panel');
    await expect(menu.getByRole('menuitem')).toHaveText(['Move up', 'Move down', 'Move to top', 'Move to bottom']);
    await expect(menu.getByRole('menuitem', { name: 'Move up' })).toBeDisabled();
    expect(await axe(page), 'with the menu open').toEqual([]);
    await menu.getByRole('menuitem', { name: 'Move to bottom' }).click();
    await expect(menu).toHaveCount(0);
    // The list draws its new order on the frame after the menu closes.
    await expect.poll(() => names(list)).toEqual(['Team', 'Start date', 'Notes', 'Name']);
    await expect(byId(page, 'columns-handle-Name')).toBeFocused();
    await expect(list.locator('[data-part="reorder-said"]')).toHaveText('Name dropped, position 4 of 4');
    expect(errors).toEqual([]);
  });

  test('a drag on a reorder handle moves the item and opens no menu', async ({ page }) => {
    await openPart(page, 'reorder-list');
    const list = example(page, 'reorder-list-columns');
    const box = await byId(page, 'columns-handle-Name').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + 80, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => names(list).then((all) => all[0])).not.toBe('Name');
    await expect(byId(page, 'columns-moves-panel')).toHaveCount(0);
  });

  test('a right-click on a reorderable tab opens its menu of moves at the pointer', async ({ page }) => {
    await openPart(page, 'reorder-list');
    const tabs = example(page, 'reorder-list-tabs').getByRole('tab');
    await tabs.first().click({ button: 'right' });
    const menu = byId(page, 'ordered-moves-panel');
    await expect(menu.getByRole('menuitem')).toHaveText(['Move left', 'Move right', 'Move to start', 'Move to end']);
    expect(await axe(page), 'with the menu open').toEqual([]);
    await menu.getByRole('menuitem', { name: 'Move right' }).click();
    await expect
      .poll(() => tabs.evaluateAll((all) => all.map((tab) => tab.dataset.tab)))
      .toEqual(['roadmap', 'budget', 'pricing', 'hiring']);
    await expect(example(page, 'reorder-list-tabs').locator('[data-tab="budget"]')).toBeFocused();
  });

  test("a bullet list's handle clicked opens the same moves, and the moved item's box takes focus", async ({ page }) => {
    await openPart(page, 'bullet-list');
    const list = example(page, 'bullet-list-steps');
    const boxes = list.locator('[data-part="bullet-text"]');
    const texts = () => boxes.evaluateAll((all) => all.map((box) => box.value));
    const before = await texts();
    await list.locator('[data-part="bullet-handle"]').first().click();
    const menu = page.locator('[data-part="bullet-moves"]');
    await expect(menu.getByRole('menuitem')).toHaveText(['Move up', 'Move down', 'Move to top', 'Move to bottom']);
    expect(await axe(page), 'with the menu open').toEqual([]);
    await menu.getByRole('menuitem', { name: 'Move down' }).click();
    await expect.poll(texts).toEqual([before[1], before[0], ...before.slice(2)]);
    await expect(boxes.nth(1)).toBeFocused();
  });

  test('a splitter clicked opens its menu at the pointer: a step moves the divider and the menu stays, a named size closes it, a drag opens none', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openPart(page, 'splitter');
    const divider = byId(page, 'filter-panes');
    const now = () => divider.getAttribute('aria-valuenow').then(Number);
    await divider.scrollIntoViewIfNeeded();
    const before = await now();
    await divider.click();
    const menu = byId(page, 'filter-panes-moves-panel');
    await expect(menu.getByRole('menuitemradio')).toHaveText(['Narrow', 'Standard', 'Wide']);
    await expect(menu.getByRole('menuitemradio', { name: 'Standard' })).toBeChecked();
    expect(await axe(page), 'with the menu open').toEqual([]);
    await menu.getByRole('menuitem', { name: 'Move right' }).click();
    await expect.poll(now).toBe(before + 5);
    await expect(menu, 'a step keeps the menu open').toBeVisible();
    await menu.getByRole('menuitemradio', { name: 'Wide' }).click();
    await expect(menu).toHaveCount(0);
    await expect.poll(now).toBe(60);
    await expect(divider).toBeFocused();

    const box = await divider.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 80, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
    await expect.poll(now, 'the drag moved it').toBeLessThan(60);
    await expect(menu, 'and opened no menu').toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("a column's resize handle clicked opens a menu that makes the column wider a step at a time", async ({ page }) => {
    await openPart(page, 'column-resize');
    const table = example(page, 'column-resize-widths');
    const handle = table.locator('[data-part="column-resize-handle"]').first();
    const width = () => handle.getAttribute('aria-valuenow').then(Number);
    const before = await width();
    await handle.click();
    const menu = page.locator('[data-part="column-resize-moves"]');
    await expect(menu.getByRole('menuitem')).toHaveText(['Narrower', 'Wider']);
    expect(await axe(page), 'with the menu open').toEqual([]);
    await menu.getByRole('menuitem', { name: 'Wider' }).click();
    await menu.getByRole('menuitem', { name: 'Wider' }).click();
    await expect.poll(width).toBe(before + 32);
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(handle).toBeFocused();
  });
});
