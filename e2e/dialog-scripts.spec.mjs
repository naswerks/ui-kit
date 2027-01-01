/**
 * The named browser scripts of the dialogs, the fields and the frames, in Chromium, Firefox and WebKit: focus handed back as a dialog, a side panel and a
 * confirmation close; each new part's keyboard walk; the tooltip by hover and by focus, and as a key closes a popup beside it; a field's accessibility tree; a toast shown
 * in the application's first turn read aloud; a compact area; axe with a submenu, a right-click menu and a side panel open.
 */
import { expect, test } from '@playwright/test';
import { DEMO, THEMES, axe, collectErrors, openPart, settled } from './lane.mjs';

const byId = (page, id) => page.locator(`[data-testid="${id}"]`);
const example = (page, id) => page.locator(`[data-example="${id}"]`);
const lab = async (page) => {
  await page.goto(`${DEMO}/floating-lab`);
  await page.locator('[data-demo-part="floating-lab"]').waitFor();
};

test('a toast shown in the application first turn is read aloud', async ({ page }) => {
  await lab(page);
  await expect(page.locator('nas-toast-host [data-part="live-polite"]')).toHaveText('Welcome back');
});

test('focus goes back to the opener as a dialog, a side panel and a confirmation close', async ({ page }) => {
  const errors = collectErrors(page);
  await lab(page);
  await byId(page, 'open-dialog').focus();
  await page.keyboard.press('Enter');
  await expect(byId(page, 'lab-dialog')).toHaveAttribute('open', '');
  await page.keyboard.press('Escape');
  await expect(byId(page, 'open-dialog')).toBeFocused();

  await byId(page, 'open-panel').focus();
  await page.keyboard.press('Enter');
  await expect(byId(page, 'lab-panel')).toHaveAttribute('open', '');
  await byId(page, 'lab-panel-apply').click();
  await expect(byId(page, 'open-panel')).toBeFocused();

  await byId(page, 'open-confirm').focus();
  await page.keyboard.press('Enter');
  await expect(byId(page, 'archive')).toHaveAttribute('open', '');
  await page.keyboard.press('Escape');
  await expect(byId(page, 'said')).toHaveText('kept');
  await expect(byId(page, 'open-confirm')).toBeFocused();
  expect(errors).toEqual([]);
});

test('the dialog by keyboard: focus starts inside, Tab never reaches the page behind it, Escape closes', async ({ page }) => {
  await lab(page);
  await byId(page, 'open-dialog').click();
  // The dialog shows itself on its next render.
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('dialog[open]')), 'focus starts inside').toBe(true);
  // Past the dialog's last stop the browser takes focus to its own controls (the page reads it on body), then back into the dialog.
  const stops = [];
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press('Tab');
    stops.push(
      await page.evaluate(() => {
        const at = document.activeElement;
        if (!at || at === document.body) return 'browser';
        return at.closest('dialog[open]') ? 'dialog' : `behind: ${at.outerHTML.slice(0, 80)}`;
      }),
    );
  }
  expect(stops.filter((stop) => stop.startsWith('behind'))).toEqual([]);
  expect(stops.join(' '), 'each time focus leaves for the browser, the next Tab brings it back into the dialog').not.toContain(
    'browser browser',
  );
  expect(stops.filter((stop) => stop === 'dialog').length).toBeGreaterThan(stops.length / 2);
  await page.keyboard.press('Escape');
  await expect(byId(page, 'lab-dialog')).not.toHaveAttribute('open', '');
});

test('a dialog that is not closable stays open on Escape and on a click outside it, and its own button closes it', async ({ page }) => {
  const errors = collectErrors(page);
  await openPart(page, 'dialog');
  const stage = example(page, 'dialog-answer');
  const opener = stage.getByRole('button', { name: 'Close the report' });
  await opener.click();
  const dialog = byId(page, 'save-changes');
  await expect(dialog).toHaveAttribute('open', '');
  await expect(byId(page, 'save-changes-close'), 'it draws no close button').toHaveCount(0);
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('dialog[open]')), 'focus starts inside').toBe(true);
  // A key held down asks more than once.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveAttribute('open', '');
  // The backdrop, clear of the box in the middle of the screen.
  await page.mouse.click(8, 8);
  await expect(dialog).toHaveAttribute('open', '');
  await settled(page);
  expect(await axe(page), 'with the dialog open').toEqual([]);
  await dialog.getByRole('button', { name: 'Discard' }).click();
  await expect(dialog).not.toHaveAttribute('open', '');
  await expect(stage.getByText('Discarded.'), 'the page heard the answer').toBeVisible();
  await expect(opener).toBeFocused();
  expect(errors).toEqual([]);
});

test('a dialog with closeOnOutsideClick off keeps what was typed on a click outside it, and still closes on Escape and its close button', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto(`${DEMO}/layers-lab`);
  const dialog = byId(page, 'typed');
  const box = byId(page, 'typed-box');
  for (const door of ['Escape', 'close']) {
    await byId(page, 'open-typed').click();
    await expect(dialog).toHaveAttribute('open', '');
    await box.fill('Ring twice');
    // The backdrop, clear of the box in the middle of the screen.
    await page.mouse.click(8, 8);
    await settled(page);
    await expect(dialog).toHaveAttribute('open', '');
    await expect(box).toHaveValue('Ring twice');
    if (door === 'Escape') await page.keyboard.press('Escape');
    else await byId(page, 'typed-close').click();
    await expect(dialog, door).not.toHaveAttribute('open', '');
  }
  expect(errors).toEqual([]);
});

test('a resizable side panel beside the page: a width is picked from its menu with the mouse, and the page behind stays usable', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto(`${DEMO}/layers-lab`);
  await byId(page, 'open-sized').click();
  const panel = byId(page, 'sized');
  await expect(panel).toHaveAttribute('open', '');
  await settled(page);
  const box = panel.locator('[data-part="side-panel"]');
  const width = async () => Math.round((await box.boundingBox()).width);
  for (const [name, wanted] of [
    ['Wide', 640],
    ['Narrow', 320],
  ]) {
    await byId(page, 'sized-resize').click();
    await byId(page, 'sized-resize-moves-panel').getByRole('menuitemradio', { name }).click();
    await expect.poll(width, name).toBe(wanted);
  }
  await byId(page, 'open-typed').click();
  await expect(byId(page, 'typed'), 'a button of the page').toHaveAttribute('open', '');
  expect(errors).toEqual([]);
});

test('a list of another library, marked as an overlay, is used from a popover without closing it', async ({ page }) => {
  await page.goto(`${DEMO}/layers-lab`);
  await byId(page, 'open-foreign').click();
  await byId(page, 'foreign-open').click();
  await byId(page, 'foreign-list').getByRole('button', { name: 'Blue' }).click();
  await expect(byId(page, 'foreign-list'), 'the list took the click').toHaveCount(0);
  await expect(byId(page, 'foreign')).toBeVisible();
  await page.mouse.click(8, 8);
  await expect(byId(page, 'foreign'), 'a click on the page closes it as before').toBeHidden();
});

test('a multi-select with a value that is no longer an option: Fix opens the list, and clearing the value takes Fix away', async ({
  page,
}) => {
  await page.goto(`${DEMO}/layers-lab`);
  const fix = byId(page, 'stale-plans-fix');
  await expect(fix).toBeVisible();
  expect(await axe(page), 'with Fix beside the control').toEqual([]);
  await fix.click();
  await expect(byId(page, 'stale-plans')).toBeFocused();
  await byId(page, 'stale-plans-option-legacy').click();
  await expect(fix).toHaveCount(0);
  await expect(byId(page, 'stale-plans')).toContainText('Plus');
});

test("a side panel's header: a width the host sets, its buttons before the close button, and a back button before the heading", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openPart(page, 'side-panel');
  await example(page, 'side-panel-record').getByRole('button', { name: 'Invoice 1042' }).click();
  const panel = byId(page, 'invoice');
  await expect(panel).toHaveAttribute('open', '');
  await settled(page);
  const across = (await panel.boundingBox()).width;
  const box = (await panel.locator('[data-part="side-panel"]').boundingBox()).width;
  expect(Math.abs(box / across - 0.4), 'the panel is 40% of the screen').toBeLessThan(0.01);
  const startOf = async (id) => (await byId(page, id).boundingBox()).x;
  expect(await startOf('invoice-copy')).toBeLessThan(await startOf('invoice-edit'));
  expect(await startOf('invoice-edit'), 'the close button is the last on the line').toBeLessThan(await startOf('invoice-close'));
  expect(await startOf('invoice-title')).toBeLessThan(await startOf('invoice-copy'));

  await panel.getByRole('button', { name: 'Hosting' }).click();
  const back = byId(page, 'invoice-back');
  await expect(byId(page, 'invoice-title')).toHaveText('Hosting');
  await expect(back, 'focus moves to the back button with the view').toBeFocused();
  expect(await startOf('invoice-back'), 'the back button leads the heading').toBeLessThan(await startOf('invoice-title'));
  await settled(page);
  expect(await axe(page), 'with a line open').toEqual([]);
  // Tab walks the header in the order it reads.
  const stops = [];
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Tab');
    stops.push(await page.evaluate(() => document.activeElement?.getAttribute('data-testid')));
  }
  expect(stops).toEqual(['invoice-copy', 'invoice-edit', 'invoice-close']);
  await back.focus();
  await page.keyboard.press('Enter');
  await expect(byId(page, 'invoice-title')).toHaveText('Invoice 1042');
  await expect(back).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Hosting' }), 'focus goes back to the line it left').toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel).not.toHaveAttribute('open', '');
  expect(errors).toEqual([]);
});

/** Opens the resizable panel of the side panel's page and answers its box's width and its separator. */
const resizablePanel = async (page) => {
  await example(page, 'side-panel-resizable').getByRole('button', { name: 'Notes' }).click();
  const panel = byId(page, 'notes');
  await expect(panel).toHaveAttribute('open', '');
  await settled(page);
  const box = panel.locator('[data-part="side-panel"]');
  return { panel, box, separator: byId(page, 'notes-resize'), width: async () => Math.round((await box.boundingBox()).width) };
};

test("a side panel resized by a drag of its inner edge, by the keys and from its menu: the width is the box's, is said, and is kept", async ({
  page,
}) => {
  const errors = collectErrors(page);
  // Storage is cleared once, on the first load: the reload below must find the width kept.
  await page.addInitScript(() => {
    if (window.sessionStorage.getItem('cleared')) return;
    localStorage.clear();
    window.sessionStorage.setItem('cleared', 'yes');
  });
  await openPart(page, 'side-panel');
  const { panel, box, separator, width } = await resizablePanel(page);
  const now = async () => Number(await separator.getAttribute('aria-valuenow'));
  expect(await width(), 'its own width until somebody resizes it').toBe(384);
  await expect.poll(now).toBe(384);
  const edge = await separator.boundingBox();
  expect(Math.abs(edge.x - (await box.boundingBox()).x), 'the separator is the edge that faces the page').toBeLessThan(1);
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2);
  await page.mouse.down();
  await page.mouse.move(edge.x + edge.width / 2 - 120, edge.y + edge.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect.poll(width, 'a drag toward the page widens it by as far as the pointer went').toBe(504);
  await expect.poll(now).toBe(504);
  await expect(byId(page, 'notes-resize-moves-panel'), 'the click that ends a drag opens no menu').toHaveCount(0);
  await expect(panel, 'and the panel is still open').toHaveAttribute('open', '');
  await separator.focus();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(width, 'an arrow moves the edge the way it points').toBe(544);
  await page.keyboard.press('Home');
  await expect.poll(width, 'Home is the least width').toBe(280);
  await page.keyboard.press('Enter');
  const menu = byId(page, 'notes-resize-moves-panel');
  await expect(menu).toBeVisible();
  await settled(page);
  expect(await axe(page), 'with the menu of widths open over the panel').toEqual([]);
  await menu.getByRole('menuitemradio', { name: 'Wide' }).click();
  await expect.poll(width, 'a width picked by its name').toBe(640);
  await expect(separator, 'focus is back on the separator').toBeFocused();
  await expect(panel.getByText('The panel is 640 px wide.'), 'the page is told the width').toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).not.toHaveAttribute('open', '');
  await page.reload();
  await page.locator('[data-demo-part="side-panel"]').waitFor();
  const again = await resizablePanel(page);
  await expect.poll(again.width, 'the width kept under its storage key').toBe(640);
  expect(errors).toEqual([]);
});

test('a resizable side panel right to left: it stands at the left, its separator at its right, and the arrow toward the page widens it', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.clear());
  await openPart(page, 'side-panel');
  await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
  const { box, separator, width } = await resizablePanel(page);
  const [panel, edge] = [await box.boundingBox(), await separator.boundingBox()];
  expect(panel.x, 'the end edge of the screen is its left').toBeLessThan(1);
  expect(Math.abs(edge.x + edge.width - (panel.x + panel.width)), 'the separator is the edge that faces the page').toBeLessThan(1);
  await separator.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(width).toBe(424);
});

/** Waits for an open dialog whose first control holds focus, and says how far opening scrolled it. */
const opensOnItsFirstControl = async (page, part) => {
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const at = document.activeElement;
          const dialog = at?.closest('dialog[open]');
          return dialog ? at === dialog.querySelector('a[href], button, input') : `on the page: ${at?.tagName}`;
        }),
      `${part}: focus is on its first control`,
    )
    .toBe(true);
  const scrolled = await page.evaluate(() => {
    const dialog = document.querySelector('dialog[open]');
    return [dialog.scrollLeft, dialog.scrollTop];
  });
  expect(scrolled, `${part}: nothing scrolled as it opened`).toEqual([0, 0]);
};

test('a record view closes in one step: its box is gone before the reader could see it empty', async ({ page }) => {
  await openPart(page, 'record-view');
  await example(page, 'record-view-closed').getByRole('button', { name: 'View Avery Lane' }).click();
  await expect(example(page, 'record-view-closed').locator('nas-detail-list')).toBeVisible();
  const heights = await example(page, 'record-view-closed')
    .locator('dialog')
    .evaluate(async (dialog) => {
      const box = dialog.querySelector('.modal-box');
      const full = box.offsetHeight;
      const seen = [];
      dialog.close();
      for (let frame = 0; frame < 12; frame++) {
        await new Promise(requestAnimationFrame);
        if (getComputedStyle(box).visibility === 'visible') seen.push(box.offsetHeight);
      }
      return seen.filter((height) => height !== full);
    });
  expect(heights, 'no frame shows the box at another height').toEqual([]);
});

test('every part on a dialog opens with focus on its first control, by a press', async ({ page }) => {
  await lab(page);
  for (const part of ['dialog', 'panel', 'confirm']) {
    await byId(page, `open-${part}`).click();
    await opensOnItsFirstControl(page, part);
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  }
  await openPart(page, 'record-view');
  await example(page, 'record-view-closed').getByRole('button', { name: 'View Avery Lane' }).click();
  await opensOnItsFirstControl(page, 'record view');
  await openPart(page, 'mobile-menu');
  await example(page, 'mobile-menu-sheet').getByRole('button', { name: 'Open the menu' }).click();
  await opensOnItsFirstControl(page, 'phone menu');
  await openPart(page, 'class-modal');
  await example(page, 'class-modal-sheet').getByRole('button', { name: 'Open the modal' }).click();
  await opensOnItsFirstControl(page, "a page's own modal");
  await openPart(page, 'side-panel');
  await example(page, 'side-panel-filters').getByRole('button', { name: 'Filters beside the list' }).click();
  await opensOnItsFirstControl(page, 'a panel beside the page');
});

test('a control inside a dialog marked autofocus holds focus as it opens', async ({ page }) => {
  await lab(page);
  await byId(page, 'lab-note-input').evaluate((input) => input.setAttribute('autofocus', ''));
  await byId(page, 'open-dialog').click();
  await expect(byId(page, 'lab-note-input')).toBeFocused();
});

test('the confirmation by keyboard: Enter on its act runs it inside, and it closes', async ({ page }) => {
  await openPart(page, 'confirm');
  await page.locator('[data-example="confirm-delete"] button').first().click();
  // The confirmation shows itself on its next render, and showing a modal moves focus inside it: focus the act once it is open.
  await expect(byId(page, 'delete-tag')).toHaveAttribute('open', '');
  const act = byId(page, 'delete-tag-confirm');
  await act.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-part="confirm-failure"]')).toContainText('The tag is in use by a rule.');
  await expect(act, 'focus stays on the act while it runs and after it fails').toBeFocused();
  await page.keyboard.press('Enter');
  await expect(byId(page, 'delete-tag')).toHaveCount(0, { timeout: 5000 });
});

test('the select search by keyboard: the box takes the letters, the arrows move, Enter picks', async ({ page }) => {
  await openPart(page, 'select');
  const trigger = page.locator('[data-example="select-search"] [data-part="select-trigger"]');
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  const box = page.locator('[data-part="select-search"]');
  await expect(box).toBeFocused();
  await page.keyboard.type('land');
  await expect(page.getByRole('option')).toHaveText(['Finland', 'Ireland']);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(trigger).toContainText(/Finland|Ireland/);
  await expect(trigger).toBeFocused();
});

/** Each thing that opens on the tooltip lab: the key that opens it, and what shows once it is open. */
const OPENERS = [
  ['select', 'Enter', '[data-testid="select-search"]'],
  ['multi-select', 'Enter', '[data-testid="multi-select-search"]'],
  ['combobox', 'ArrowDown', '[role="option"]'],
  ['menu', 'Enter', '[role="menuitem"]'],
  ['context-menu', 'Shift+F10', '[role="menuitem"]'],
  ['popover', 'Enter', '[data-testid="in-popover"]'],
  ['dialog', 'Enter', '[data-testid="named-close"]'],
];
const openTooltipLab = async (page) => {
  await page.goto(`${DEMO}/tooltip-lab`);
  await page.locator('[data-demo-part="tooltip-lab"]').waitFor();
};

for (const [name, key, shown] of OPENERS) {
  test(`${name}: Tab on from it opens the next control's tooltip, and Escape hands focus back with none`, async ({ page }) => {
    await openTooltipLab(page);
    const opener = byId(page, name);
    const next = byId(page, `after-${name}`);
    const bubble = page.locator('[data-part="tooltip"]');
    const open = async () => {
      await opener.focus();
      await page.keyboard.press(key);
      await expect(page.locator(shown).first()).toBeVisible();
      // A list's search box, a menu's first item and a dialog's first control take focus once they are drawn.
      if (!['combobox', 'popover'].includes(name)) await expect(opener).not.toBeFocused();
    };
    await open();
    if (name === 'popover') {
      await page.keyboard.press('Tab');
      await expect(byId(page, 'in-popover')).toBeFocused();
    }
    await page.keyboard.press('Escape');
    await expect(page.locator(shown)).toHaveCount(name === 'dialog' ? 1 : 0);
    await expect(opener).toBeFocused();
    await page.waitForTimeout(300);
    await expect(bubble, 'code gave focus back: nothing opens').toHaveCount(0);

    if (name === 'dialog') await page.keyboard.press('Tab');
    else {
      await open();
      await page.keyboard.press('Tab');
      if (name === 'popover') await page.keyboard.press('Tab');
    }
    await expect(next).toBeFocused();
    await expect(bubble, 'the next control has its words').toHaveText(/^Next to the /);
  });
}

test('a tooltip in a side panel beside the page stays as the pointer moves onto it', async ({ page }) => {
  await openTooltipLab(page);
  await byId(page, 'panel').click();
  await expect(byId(page, 'notes')).toHaveJSProperty('open', true);
  await settled(page);
  await byId(page, 'in-panel').hover();
  const bubble = page.locator('[data-part="tooltip"]');
  await expect(bubble).toBeVisible();
  const box = await bubble.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
  await page.waitForTimeout(600);
  await expect(bubble, 'the pointer rests on it').toBeVisible();
  await page.mouse.move(5, 5);
  await expect(bubble).toHaveCount(0);
});

test('the tooltip by hover after its delay, and at once by keyboard focus', async ({ page }) => {
  await openPart(page, 'tooltip');
  const host = page.locator('[data-example="tooltip-badge"] .badge');
  await host.hover();
  await expect(page.locator('[data-part="tooltip"]')).toBeVisible();
  await page.mouse.move(2, 2);
  await expect(page.locator('[data-part="tooltip"]')).toHaveCount(0);
  // Tab onto it from the stop before it.
  await host.evaluate((el) => {
    el.setAttribute('tabindex', '0');
    const before = document.createElement('button');
    before.type = 'button';
    el.before(before);
    before.focus();
  });
  await page.keyboard.press('Tab');
  await expect(host).toBeFocused();
  await expect(page.locator('[data-part="tooltip"]')).toBeVisible();
});

test("a field's accessibility tree: the input described by its own help, the hint, and the error once shown", async ({ page }) => {
  await lab(page);
  await byId(page, 'open-dialog').click();
  const input = byId(page, 'lab-note-input');
  await expect(input).toHaveAccessibleName('Note');
  await expect(input).toHaveAccessibleDescription('Shown on the report One line');
  await input.fill('x');
  await input.fill('');
  await input.blur();
  await expect(input).toHaveAccessibleDescription('Shown on the report One line Required');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
});

test('the menu by keyboard: Escape closes the innermost level alone, focus on the item that opened it, at any depth', async ({ page }) => {
  await openPart(page, 'menu');
  const example = page.locator('[data-example="menu-submenus"]');
  const trigger = example.locator('[data-part="menu-trigger"]');
  const row = (action) => page.locator(`[role="menuitem"][data-action="${action}"]`);
  await trigger.focus();
  // Each key once focus has landed from the one before: a submenu takes focus a moment after it is drawn.
  for (const [key, lands] of [
    ['ArrowDown', 'edit'],
    ['ArrowDown', 'copy'],
    ['ArrowDown', 'move'],
    ['ArrowRight', 'inbox'],
    ['ArrowDown', 'later'],
    ['ArrowRight', 'tomorrow'],
  ]) {
    await page.keyboard.press(key);
    await expect(row(lands)).toBeFocused();
  }
  await page.keyboard.press('Escape');
  await expect(row('later')).toBeFocused();
  await expect(row('move')).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(row('move')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('a compact area: a select whose size tokens the host lowered is shorter', async ({ page }) => {
  await openPart(page, 'select');
  const trigger = page.locator('[data-example="select-field"] [data-part="select-trigger"]');
  const before = (await trigger.boundingBox()).height;
  await page
    .locator('[data-example="select-field"] [data-example-stage]')
    .evaluate((el) => el.style.setProperty('--size-field', '0.18rem'));
  const after = (await trigger.boundingBox()).height;
  expect(after).toBeLessThan(before);
});

test('axe with a submenu open, a right-click menu open and a side panel open', { tag: '@once' }, async ({ page }) => {
  const found = [];
  await openPart(page, 'menu');
  await page.locator('[data-example="menu-submenus"] [data-part="menu-trigger"]').click();
  await page.locator('[data-action="move"]').first().click();
  await expect(page.locator('[data-part="menu-submenu"]').first()).toBeVisible();
  await settled(page);
  found.push(...(await axe(page)).map((line) => `submenu: ${line}`));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.locator('[data-example="menu-context"] .card').click({ button: 'right' });
  await expect(page.locator('[data-part="context-menu"]')).toBeVisible();
  await settled(page);
  found.push(...(await axe(page)).map((line) => `right-click: ${line}`));
  await page.keyboard.press('Escape');
  await openPart(page, 'side-panel');
  await page.locator('[data-example="side-panel-filters"] button').first().click();
  await expect(byId(page, 'filters')).toHaveAttribute('open', '');
  // The panel slides in: axe measures once no color is mid-transition, as a person reads it.
  await settled(page);
  found.push(...(await axe(page)).map((line) => `side panel: ${line}`));
  expect(found).toEqual([]);
});

/**
 * Each control and the words of a toast or a banner against the fill behind them, as the WCAG ratio, read through a canvas so any
 * color space draws as sRGB. axe cannot judge them: daisyUI's alert paints its fill as a background image, so axe leaves every one
 * as "needs review". A control with no fill of its own is read against the alert's.
 */
async function alertContrast(page, selector) {
  return page.evaluate((within) => {
    const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    const rgb = (color) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data];
    };
    const linear = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const luminance = ([r, g, b]) => 0.2126 * linear(r / 255) + 0.7152 * linear(g / 255) + 0.0722 * linear(b / 255);
    const fillOf = (element) => {
      for (let at = element; at; at = at.parentElement) {
        const fill = rgb(getComputedStyle(at).backgroundColor);
        if (fill[3] === 255) return fill;
      }
      return [255, 255, 255, 255];
    };
    return [...document.querySelectorAll(within)].flatMap((alert) =>
      [...alert.querySelectorAll('span, a, button')]
        .filter((element) => element.textContent.trim() || element.getAttribute('aria-label'))
        .map((element) => {
          const [hi, lo] = [luminance(rgb(getComputedStyle(element).color)), luminance(fillOf(element))].sort((a, b) => b - a);
          const ratio = (hi + 0.05) / (lo + 0.05);
          const name = element.getAttribute('data-part') ?? element.getAttribute('aria-label') ?? element.textContent.trim();
          return { name: `${alert.getAttribute('data-kind') ?? 'banner'} ${name}`, ratio: Math.round(ratio * 100) / 100 };
        }),
    );
  }, selector);
}

test(
  "every toast's words and controls, and a banner's close mark, read at 4.5:1 or more in each test theme",
  { tag: '@once' },
  async ({ page }) => {
    const low = [];
    for (const theme of THEMES) {
      await openPart(page, 'toast', theme);
      for (const name of ['Save', 'Upload', 'Export', 'Import'])
        await page.locator('[data-example="toast-kinds"]').getByRole('button', { name }).click();
      await page.mouse.move(0, 0);
      await settled(page);
      const toasts = await alertContrast(page, 'nas-toast-host [data-part="toast"]');
      expect(toasts.length, `${theme}: the toasts are read`).toBeGreaterThan(8);
      await page.locator('nas-toast-host [data-part="toast-close"]').first().hover();
      await settled(page);
      const hovered = (await alertContrast(page, 'nas-toast-host [data-part="toast"]')).filter((row) => row.name.endsWith('toast-close'));
      await openPart(page, 'alert-banner', theme);
      const banner = (await alertContrast(page, '[data-example="alert-banner-success"] .alert')).filter((row) =>
        row.name.endsWith('alert-close'),
      );
      expect(banner.length, `${theme}: the banner's close mark is read`).toBe(1);
      for (const row of [...toasts, ...hovered.map((row) => ({ ...row, name: `${row.name} (hovered)` })), ...banner])
        if (row.ratio < 4.5) low.push(`${theme}: ${row.name} ${row.ratio}:1`);
    }
    expect(low).toEqual([]);
  },
);

test(
  "every banner kind's words, details, retry and close mark, and a table's error row, read at 4.5:1 or more in each test theme",
  { tag: '@once' },
  async ({ page }) => {
    const low = [];
    for (const theme of THEMES) {
      await openPart(page, 'alerts-lab', theme);
      const banners = [];
      for (const kind of ['error', 'warning', 'info', 'success']) {
        const read = await alertContrast(page, `[data-alert-kind="${kind}"] .alert`);
        expect(read.length, `${theme}: the ${kind} banner's words, details, retry and close mark are read`).toBeGreaterThanOrEqual(4);
        banners.push(...read.map((row) => ({ ...row, name: row.name.replace(/^banner/, kind) })));
      }
      // The reader's own control: a banner painted its own fill must read about 1:1, or the reader reads nothing at all.
      const control = await page.evaluate(() => {
        const alert = document.querySelector('[data-demo-part="alerts-lab"] .alert');
        const copy = alert.cloneNode(true);
        copy.setAttribute('data-contrast-control', '');
        const fill = getComputedStyle(alert).backgroundColor;
        for (const element of copy.querySelectorAll('span, a, button')) {
          element.style.color = fill;
          element.style.backgroundColor = 'transparent';
        }
        alert.parentElement.append(copy);
        return fill;
      });
      const painted = await alertContrast(page, '[data-contrast-control]');
      expect(painted.length, `${theme}: the control is read`).toBeGreaterThanOrEqual(3);
      expect(
        painted.every((row) => row.ratio < 1.5),
        `${theme}: text painted ${control} on its own fill reads about 1:1`,
      ).toBe(true);
      await page.evaluate(() => document.querySelector('[data-contrast-control]').remove());

      await openPart(page, 'table-state', theme);
      const table = await alertContrast(page, '[data-example="table-state-kinds"] .alert');
      expect(table.length, `${theme}: the table's error row is read`).toBeGreaterThanOrEqual(2);
      for (const row of [...banners, ...table.map((row) => ({ ...row, name: `table ${row.name}` }))])
        if (row.ratio < 4.5) low.push(`${theme}: ${row.name} ${row.ratio}:1`);
    }
    expect(low).toEqual([]);
  },
);

test("on a phone a toast draws over the shell's dock and clear of it; on a desk, with no dock, it sits at the foot", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${DEMO}/dock-lab`);
  await page.locator('[data-demo-part="dock-lab"]').waitFor();
  const dock = page.locator('[data-part="dock"]');
  await expect(dock).toBeVisible();
  // By keyboard: on a phone the button can scroll to the screen's foot, under the dock a pointer cannot reach through.
  await byId(page, 'raise-toast').focus();
  await page.keyboard.press('Enter');
  const close = byId(page, 'over-dock-close');
  await expect(close).toBeVisible();
  await page.mouse.move(0, 0);
  await settled(page);
  const stack = page.locator('[data-part="toast-stack"]');
  const [box, dockBox, mark] = [await stack.boundingBox(), await dock.boundingBox(), await close.boundingBox()];
  const topmost = await page.evaluate(
    ([x, y]) => document.elementFromPoint(x, y)?.closest('[data-part]')?.getAttribute('data-part') ?? null,
    [mark.x + mark.width / 2, mark.y + mark.height / 2],
  );
  expect(topmost, "the topmost thing at the toast's close mark").toBe('toast-close');
  expect(box.y + box.height, "the stack's foot is above the dock's top").toBeLessThanOrEqual(dockBox.y + 0.5);
  await page.setViewportSize({ width: 1280, height: 800 });
  await settled(page);
  await expect(dock).toBeHidden();
  const desk = await stack.boundingBox();
  expect(800 - (desk.y + desk.height), 'on a desk the stack sits 1rem from the foot').toBeCloseTo(16, 0);
});
