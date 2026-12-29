/**
 * The pickers and the menu where only a browser can tell: a menu's links followed by a press, a key, a modified press and the middle
 * button; a right-click menu that stays open as the button is let go, and one host's menu inside another's; a list whose width holds
 * while a search narrows it; a touch screen whose keyboard is not raised; a list that could not be loaded; keys that come faster than
 * the page draws, in every box a person types in; parts that open over one another, one Escape for each; and an axe pass over each.
 */
import { expect, test } from '@playwright/test';
import { DEMO, axe, collectErrors, openPart, settled } from './lane.mjs';

const byId = (page, id) => page.locator(`[data-testid="${id}"]`);
const lab = async (page) => {
  await page.goto(`${DEMO}/pickers-lab`);
  await page.locator('[data-demo-part="pickers-lab"]').waitFor();
};
const focused = (page) => page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? null);

test.describe("a menu's links", () => {
  for (const [id, address] of [
    ['page', '/select?from=menu'],
    ['address', '/menu?from=menu'],
  ]) {
    test(`${id}: a press, Enter and Space open it`, async ({ page }) => {
      const errors = collectErrors(page);
      for (const press of [
        (row) => row.click(),
        (row) => row.focus().then(() => page.keyboard.press('Enter')),
        (row) => row.focus().then(() => page.keyboard.press('Space')),
      ]) {
        await lab(page);
        await byId(page, 'links').click();
        await press(byId(page, `links-option-${id}`));
        await expect(page).toHaveURL(DEMO + address);
      }
      expect(errors).toEqual([]);
    });

    test(`${id}: a modified press and the middle button open it in a tab of its own, this page staying`, async ({
      page,
      context,
      browserName,
    }) => {
      await lab(page);
      // Playwright's WebKit follows the middle button in the same tab, on any link.
      const presses = [{ modifiers: ['ControlOrMeta'] }, ...(browserName === 'webkit' ? [] : [{ button: 'middle' }])];
      for (const options of presses) {
        if (!(await byId(page, 'links-panel').isVisible())) await byId(page, 'links').click();
        const [tab] = await Promise.all([context.waitForEvent('page'), byId(page, `links-option-${id}`).click(options)]);
        await expect(tab).toHaveURL(DEMO + address);
        await tab.close();
        await expect(page).toHaveURL(`${DEMO}/pickers-lab`);
      }
    });
  }

  test('the arrows walk past the rule and through the heading, and a letter goes to its row', async ({ page }) => {
    await lab(page);
    await byId(page, 'links').focus();
    await page.keyboard.press('ArrowDown');
    await expect(byId(page, 'links-option-rename')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(byId(page, 'links-option-page')).toBeFocused();
    await page.keyboard.type('the m');
    await expect(byId(page, 'links-option-address')).toBeFocused();
  });
});

test('Space on a choice changes it with the menu open and focus on it; the arrow opens a submenu onto a row under its heading', async ({
  page,
}) => {
  await lab(page);
  await byId(page, 'choices').focus();
  await page.keyboard.press('ArrowDown');
  const wrap = byId(page, 'choices-option-wrap');
  await expect(wrap).toBeFocused();
  await page.keyboard.press('Space');
  await expect(wrap).toHaveAttribute('aria-checked', 'true');
  await expect(wrap).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await expect(byId(page, 'choices-option-grid')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(byId(page, 'said')).toHaveText('grid');
  await expect(byId(page, 'choices')).toBeFocused();
});

test('a right-click menu stays open as the button is let go, wherever the browser opens it; the next press outside closes it', async ({
  page,
}) => {
  await lab(page);
  const card = byId(page, 'card');
  const box = await card.boundingBox();
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down({ button: 'right' });
  await page.mouse.up({ button: 'right' });
  await expect(byId(page, 'card-menu-panel')).toBeVisible();
  await expect(byId(page, 'board-menu-panel'), "the outer host's menu stays shut").toHaveCount(0);
  await page.mouse.click(700, 5);
  await expect(byId(page, 'card-menu-panel')).toHaveCount(0);
  // The order macOS and Linux send: the menu's event on the press, the release after it.
  await card.evaluate((element) => {
    const at = { bubbles: true, cancelable: true, button: 2, clientX: 60, clientY: 60 };
    element.dispatchEvent(new window.PointerEvent('pointerdown', at));
    element.dispatchEvent(new window.MouseEvent('contextmenu', at));
  });
  await expect(byId(page, 'card-menu-panel')).toBeVisible();
  await card.dispatchEvent('auxclick', { button: 2 });
  await expect(byId(page, 'card-menu-panel')).toBeVisible();
  await byId(page, 'card-menu-option-card-open').click();
  await expect(byId(page, 'said')).toHaveText('card-open');
});

test('a search box leaves a list as wide as it was, and the rows a search hides never narrow it', async ({ page }) => {
  await lab(page);
  const width = async (panel) => {
    await settled(page);
    return (await panel.boundingBox()).width;
  };
  await byId(page, 'short').click();
  const plain = await width(byId(page, 'short-panel'));
  await page.keyboard.press('Escape');
  await byId(page, 'short-searched').click();
  const panel = page.locator('[data-part="list-search-panel"]');
  expect(await width(panel), 'with the box and without').toBe(plain);
  await page.keyboard.press('Escape');
  for (const id of ['long', 'long-several']) {
    await byId(page, id).click();
    await expect(byId(page, `${id}-search`)).toBeFocused();
    const before = await width(panel);
    await page.keyboard.type('kenya');
    await expect(panel.getByRole('option')).toHaveCount(1);
    expect(await width(panel), id).toBe(before);
    await page.keyboard.press('Escape');
  }
});

test('on a touch screen a list with a search box opens with focus on the trigger; a tap in the box searches', async ({
  browser,
  browserName,
}) => {
  test.skip(browserName === 'firefox', 'Firefox has no touch emulation');
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await openAsIs(page, 'select');
  const trigger = page.locator('[data-example="select-search"] [data-part="select-trigger"]');
  await trigger.tap();
  const box = page.locator('[data-part="select-search"]');
  await expect(box).toBeVisible();
  await expect(box).not.toBeFocused();
  await box.tap();
  await expect(box).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.type('ken');
  await page.locator('[data-part="select-list"] [role="option"]').first().tap();
  await expect(trigger).toContainText('Kenya');
  // The box's larger type on a touch screen leaves a short list as wide as it is without one.
  await lab(page);
  await byId(page, 'short').tap();
  const plain = (await byId(page, 'short-panel').boundingBox()).width;
  await page.keyboard.press('Escape');
  await byId(page, 'short-searched').tap();
  await expect(byId(page, 'short-searched-search')).toBeVisible();
  expect((await page.locator('[data-part="list-search-panel"]').boundingBox()).width).toBe(plain);
  await context.close();
});

/** A part's page as it opens, its theme left as it is (on a phone the theme menu is not in reach). */
async function openAsIs(page, part) {
  await page.goto(`${DEMO}/${part}`);
  await page.locator(`[data-demo-part="${part}"]`).waitFor();
}

test('a customer found on the server by keyboard alone, and the stored one keeps its name through the search', async ({ page }) => {
  const errors = collectErrors(page);
  await openPart(page, 'select');
  const trigger = byId(page, 'customer');
  await expect(trigger).toContainText('Juniper Dental');
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(byId(page, 'customer-search')).toBeFocused();
  await page.keyboard.type('willow st');
  await expect(byId(page, 'customer-panel').getByRole('option')).toHaveText(['Willow Studio']);
  await expect(trigger).toContainText('Juniper Dental');
  await page.keyboard.press('Enter');
  await expect(trigger).toContainText('Willow Studio');
  await expect(trigger).toBeFocused();
  expect(errors).toEqual([]);
});

test('a list that could not be loaded says so; the arrows reach Retry, and Enter asks again', async ({ page }) => {
  await lab(page);
  await byId(page, 'fails').click();
  await expect(page.locator('[data-part="list-failed"]')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(byId(page, 'fails-panel').getByRole('option')).toHaveText(['On', 'Off']);
  await expect(byId(page, 'fails-search')).toBeFocused();
  await page.keyboard.press('Escape');

  const box = byId(page, 'fails-always');
  await box.click();
  await expect(page.locator('[data-part="list-failed"]')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(box).toHaveAttribute('aria-activedescendant', /-retry$/);
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-part="list-retry"]')).toBeVisible();
  expect(await focused(page)).toBe('fails-always');
});

test('axe finds nothing in a menu of links and choices, a list that could not be loaded, and a multi-select over a server', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'one browser is enough for what axe reads');
  await lab(page);
  await byId(page, 'links').click();
  await settled(page);
  expect(await axe(page), 'links').toEqual([]);
  await page.keyboard.press('Escape');
  await byId(page, 'choices').click();
  await settled(page);
  expect(await axe(page), 'choices').toEqual([]);
  await page.keyboard.press('Escape');
  await byId(page, 'fails-always').click();
  await expect(page.locator('[data-part="list-failed"]')).toBeVisible();
  expect(await axe(page), 'a failed list').toEqual([]);
  await openPart(page, 'multi-select');
  await byId(page, 'invited').click();
  await expect(byId(page, 'invited-panel').getByRole('option').first()).toBeVisible();
  expect(await axe(page), 'a list from a server').toEqual([]);
});

test('a search that leaves a select or a multi-select no option says so in a line its search box is described by, and axe finds nothing', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'one browser is enough for what axe reads');
  const errors = collectErrors(page);
  for (const [at, trigger, box, list] of [
    ['select', within('select-search', '[role="combobox"]'), part('select-search'), part('select-list')],
    ['multi-select', said('invited'), said('invited-search'), said('invited-panel')],
  ]) {
    await openPart(page, at);
    await trigger(page).click();
    await expect(box(page)).toBeFocused();
    await page.keyboard.type('no such option');
    await expect(list(page).locator('[data-part="list-empty"]'), at).toHaveText('No options');
    await expect(list(page).getByRole('option'), at).toHaveCount(0);
    await expect(box(page), at).toHaveAccessibleDescription('No options');
    expect(await axe(page), at).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(list(page), at).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

/** Holds every frame for 25 ms, so keys come faster than the page draws, as they do on a slow machine. */
async function drawLate(page) {
  await page.addInitScript(() => {
    const hold = () => {
      const from = window.performance.now();
      while (window.performance.now() - from < 25);
      window.requestAnimationFrame(hold);
    };
    window.requestAnimationFrame(hold);
  });
}

/** Opens a list from its trigger's keyboard. */
const byEnter = (trigger) => async (page) => {
  await trigger(page).focus();
  await page.keyboard.press('Enter');
};
/** Focuses a box and selects what it holds, so the typing replaces it. */
const inPlace = (box) => async (page) => {
  await box(page).focus();
  await page.keyboard.press('ControlOrMeta+a');
};
const within = (id, selector) => (page) => page.locator(`[data-example="${id}"] ${selector}`);
const part = (name) => (page) => page.locator(`[data-part="${name}"]`);
const said = (id) => (page) => byId(page, id);

/** Every box of the kit a person types text into: the page it is on, how it is reached, and what is typed. */
const BOXES = [
  ['a select over a server', 'select', said('customer-search'), byEnter(said('customer')), 'willow st'],
  ['a select', 'select', part('select-search'), byEnter(within('select-search', '[role="combobox"]')), 'ireland'],
  ['a multi-select over a server', 'multi-select', said('invited-search'), byEnter(said('invited')), 'elena sat'],
  ['a multi-select', 'multi-select', part('multi-select-search'), byEnter(within('multi-select-teams', '[role="combobox"]')), 'marketing'],
  ['a combobox over a server', 'combobox', said('assignee'), inPlace(said('assignee')), 'elena sat'],
  ['a combobox', 'combobox', within('combobox-patterns', 'input'), inPlace(within('combobox-patterns', 'input')), 'status:op'],
  ['a money box', 'money-box', within('money-box-price', 'input'), inPlace(within('money-box-price', 'input')), '1234567'],
  ['a number box', 'number-box', within('number-box-whole', 'input'), inPlace(within('number-box-whole', 'input')), '1234567'],
  ['a filter slot', 'table-working', said('working-search'), inPlace(said('working-search')), 'Order 001'],
  ["a tree's search", 'tree', part('tree-search'), inPlace(part('tree-search')), 'folder 3'],
];

for (const [name, at, box, reach, text] of BOXES) {
  test(`typed as fast as keys come, ${name} loses no letter`, async ({ page }) => {
    await drawLate(page);
    await openAsIs(page, at);
    for (let round = 1; round <= 12; round += 1) {
      await reach(page);
      await expect(box(page)).toBeFocused();
      await page.keyboard.type(text);
      await expect(box(page), `round ${round}`).toHaveValue(text);
      if (round === 12) break;
      await page.keyboard.press('Escape');
    }
    // In the middle of the text the caret stays where the person put it.
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Backspace');
    await page.keyboard.type('78');
    await expect(box(page), 'typed before the last letter').toHaveValue(`${text.slice(0, -2)}78${text.slice(-1)}`);
  });
}

test('tabbed into, a money box holds its amount selected, and what is typed takes its place', async ({ page }) => {
  await openAsIs(page, 'money-box');
  const box = within('money-box-price', 'input[data-part="money-box"]')(page);
  await expect(box).toHaveValue('1,234.50');
  // A box just before it, to tab from: a browser selects the text of a box a person tabs into.
  await box.evaluate((element) => {
    const before = document.createElement('input');
    before.setAttribute('aria-label', 'Before the price');
    element.closest('nas-money-box').before(before);
  });
  await page.getByLabel('Before the price').focus();
  await page.keyboard.press('Tab');
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('1234.5');
  await expect
    .poll(() => box.evaluate((element) => [element.selectionStart, element.selectionEnd]), { message: 'the whole amount is selected' })
    .toEqual([0, 6]);
  await page.keyboard.type('75');
  await expect(box).toHaveValue('75');
});

test("a click on a chip's remove button takes that option off, the list staying shut or open as it was, focus on the trigger", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openAsIs(page, 'multi-select');
  const trigger = within('multi-select-removable', '[data-part="multi-select-trigger"]')(page);
  const chips = trigger.locator('.badge');
  await expect(chips).toHaveText(['Admin', 'Editor', 'Reader']);
  await expect(trigger.locator('[data-part="multi-select-remove"]'), 'the locked option has none').toHaveCount(2);
  // Shut: the click is the chip's alone, and the list stays shut.
  await trigger.getByRole('button', { name: 'Remove Admin' }).click();
  await expect(chips).toHaveText(['Editor', 'Reader']);
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('[data-part="multi-select-list"]')).toHaveCount(0);
  await expect(trigger).toBeFocused();
  // Open: it stays open, and the option's row is cleared.
  await page.keyboard.press('ArrowDown');
  const list = page.locator('[data-part="multi-select-list"]');
  await expect(list).toBeVisible();
  await trigger.getByRole('button', { name: 'Remove Editor' }).click();
  await expect(chips).toHaveText(['Reader']);
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(list.getByRole('option', { name: 'Editor' })).toHaveAttribute('aria-selected', 'false');
  await expect(trigger).toBeFocused();
  expect(errors).toEqual([]);
});

test('tabbed into, a number box with a format holds its digits selected, and what is typed takes their place', async ({ page }) => {
  await openAsIs(page, 'number-box');
  const box = within('number-box-decimals', 'input[data-part="number-box"]')(page);
  await expect(box).toHaveValue('72.5 kg');
  // A box just before it, to tab from: a browser selects the text of a box a person tabs into.
  await box.evaluate((element) => {
    const before = document.createElement('input');
    before.setAttribute('aria-label', 'Before the weight');
    element.closest('nas-number-box').before(before);
  });
  await page.getByLabel('Before the weight').focus();
  await page.keyboard.press('Tab');
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('72.5');
  await expect
    .poll(() => box.evaluate((element) => [element.selectionStart, element.selectionEnd]), { message: 'the whole number is selected' })
    .toEqual([0, 4]);
  await page.keyboard.type('80');
  await expect(box).toHaveValue('80');
  await page.keyboard.press('Tab');
  await expect(box).toHaveValue('80 kg');
});

test('a number box tells its host why it refused a key, and what the host says of it goes with the next key the box takes', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openPart(page, 'number-box');
  const example = page.locator('[data-example="number-box-refused"]');
  const box = example.getByRole('spinbutton');
  const hint = example.locator('[data-part="field-hint"]');
  await box.click();
  await page.keyboard.press('End');
  await page.keyboard.type('x');
  await expect(hint).toHaveText('Type digits only.');
  await expect(example.getByRole('status')).toHaveText('Type digits only.');
  await expect(box).toHaveValue('72.5');
  await page.keyboard.type('5');
  await expect(hint).toHaveText('No more than 1 decimal place.');
  await expect(box).toHaveValue('72.5');
  await page.keyboard.press('Backspace');
  await expect(box).toHaveValue('72.');
  await expect(hint).toHaveText('Up to 999.9');
  expect(errors).toEqual([]);
});

test('a combobox with a message for no match shows it once the typing pauses: no option, the description of its box, and nothing for axe', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openPart(page, 'combobox');
  const box = page.locator('[data-example="combobox-no-match"] [data-part="combobox-field"]');
  const list = page.locator('[data-part="combobox-list"]');
  await box.click();
  await expect(list.getByRole('option')).toHaveCount(4);
  await box.pressSequentially('Paris');
  await expect(list.locator('[data-part="list-empty"]')).toHaveText('No city matches');
  await expect(list.getByRole('option')).toHaveCount(0);
  await expect(box).toHaveAttribute('aria-expanded', 'true');
  await expect(box).toHaveAccessibleDescription('No city matches');
  expect(await axe(page), 'with the message showing').toEqual([]);
  await box.fill('Por');
  await expect(list.getByRole('option')).toHaveText(['Porto']);
  await expect(list.locator('[data-part="list-empty"]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('typed as fast as keys come, a date keeps every part', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', "the order a date box takes its parts in is each browser's own");
  await drawLate(page);
  await openAsIs(page, 'date-range');
  for (let round = 1; round <= 6; round += 1) {
    await byId(page, 'period-from').focus();
    await page.keyboard.type('03172026');
    await expect(byId(page, 'period-from'), `round ${round}`).toHaveValue('2026-03-17');
    await page.keyboard.press('Tab');
    await page.locator('body').click({ position: { x: 2, y: 2 } });
  }
});

test('the text, an arrow and Enter, typed as fast as keys come, act on a row for that text', async ({ page }) => {
  await drawLate(page);
  await openAsIs(page, 'select');
  const country = within('select-search', '[role="combobox"]')(page);
  for (const [text, wanted] of [
    ['kenya', 'Kenya'],
    ['ire', 'Ireland'],
    ['au', 'Austria'],
    ['hun', 'Hungary'],
    ['can', 'Canada'],
    ['fin', 'Finland'],
  ]) {
    await country.focus();
    await page.keyboard.press('Enter');
    await expect(part('select-search')(page)).toBeFocused();
    await page.keyboard.type(text);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(country, text).toContainText(wanted);
    await expect(country).toBeFocused();
  }

  await openAsIs(page, 'combobox');
  const filter = within('combobox-patterns', 'input')(page);
  for (const [text, wanted] of [
    ['clo', 'status:closed'],
    ['own', 'owner:me'],
    ['ope', 'status:open'],
  ]) {
    await inPlace(within('combobox-patterns', 'input'))(page);
    await page.keyboard.type(text);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(filter, text).toHaveValue(wanted);
  }

  await openAsIs(page, 'multi-select');
  const teams = within('multi-select-teams', '[role="combobox"]')(page);
  await teams.focus();
  await page.keyboard.press('Enter');
  await expect(part('multi-select-search')(page)).toBeFocused();
  for (const [text, wanted] of [
    ['legal', /Legal/],
    ['sales', /Sales/],
    ['billing', /Billing/],
  ]) {
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type(text);
    // The select-all row, then the one match.
    for (const key of ['Home', 'ArrowDown', 'Enter']) await page.keyboard.press(key);
    await expect(teams, text).toHaveAttribute('aria-label', wanted);
  }
  await expect(teams, 'and nothing beside them').toHaveAttribute(
    'aria-label',
    'Teams: Billing, Design, Legal, Mobile, Research, Sales, Support',
  );
});

test('options the page loads itself: a failed load says so with Retry, and the stored value waits for them unmarked', async ({ page }) => {
  await lab(page);
  const select = byId(page, 'page-loaded');
  await expect(select).toHaveAttribute('aria-label', 'Loaded by the page: design');
  await expect(page.locator('[data-part="select-stale"]')).toHaveCount(0);
  await select.focus();
  await page.keyboard.press('Enter');
  await expect(byId(page, 'page-loaded-panel').getByRole('option')).toHaveText(['Every team', 'Retry']);
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(byId(page, 'page-loaded-panel').getByRole('option')).toHaveText(['Every team', 'Design', 'Legal']);
  await expect(select).toHaveAttribute('aria-label', 'Loaded by the page: Design');
});

test('a long press on a control with a tooltip, inside a right-click host, shows the words and no menu', async ({
  browser,
  browserName,
}) => {
  test.skip(browserName === 'firefox', 'Firefox has no touch emulation');
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await lab(page);
  // The platform's own long press: a contextmenu event at the finger.
  await byId(page, 'held-button').dispatchEvent('contextmenu', { button: 0, clientX: 40, clientY: 400 });
  await expect(page.locator('[data-part="tooltip"]')).toHaveText('Sends the report again');
  await expect(byId(page, 'held-menu-panel')).toHaveCount(0);
  await context.close();
});

/**
 * What is open over the page is one list, in the order it opened: one Escape goes to one layer and one press outside reaches one, the
 * newest. Each holder of the kit's, a dialog opened over each, and a dialog and an overlay of the page's own hold the same parts.
 */
test.describe('one Escape closes one layer and one press reaches one, the newest first', () => {
  const LAYERS = [
    'select',
    'searched-select',
    'multi-select',
    'combobox',
    'menu',
    'right-click-menu',
    'popover',
    'details-menu',
    'theme-menu',
  ];

  /** Opens the holders, each over the one before it, and answers how to work the layers in the last. */
  async function holding(page, ...holders) {
    await page.goto(`${DEMO}/layers-lab`);
    await page.locator('[data-demo-part="layers-lab"]').waitFor();
    let inside = page.locator('main');
    for (const holder of holders) {
      await (holder === 'upper' ? inside.locator('[data-layer="open-upper"]') : byId(page, `open-${holder}`)).click();
      inside = byId(page, holder);
      await expect(inside).toBeVisible();
    }
    const layer = (name) => inside.locator(`[data-layer="${name}"]`);
    const trigger = (name) =>
      /-menu$/.test(name) && name !== 'right-click-menu'
        ? layer(name).locator('summary')
        : ['popover', 'right-click-menu'].includes(name)
          ? layer(name)
          : layer(name).locator('[aria-haspopup]').first();
    /** The holders on the page, the one underneath first. */
    const holds = async () => {
      const shown = [];
      for (const holder of holders) if (await byId(page, holder).isVisible()) shown.push(holder);
      return shown;
    };
    const isOpen = (name) =>
      name === 'right-click-menu'
        ? byId(page, 'row-panel').isVisible()
        : trigger(name).evaluate((at) => at.closest('details')?.open ?? at.getAttribute('aria-expanded') === 'true');
    /** Waits until a layer is open or closed, and says which holders are. */
    const settles = async (name, open, expected, why) => {
      await expect.poll(() => isOpen(name), `${name}: ${why}`).toBe(open);
      await expect.poll(holds, `${name}: ${why}, what holds it`).toEqual(expected);
    };
    const open = async (name, by = 'a key') => {
      if (by === 'a press') await trigger(name).click({ button: name === 'right-click-menu' ? 'right' : 'left' });
      else {
        await trigger(name).focus();
        await page.keyboard.press({ combobox: 'ArrowDown', menu: 'ArrowDown', 'right-click-menu': 'Shift+F10' }[name] ?? 'Enter');
      }
      await expect.poll(() => isOpen(name), `${name} opened`).toBe(true);
    };
    return { inside, layer, trigger, open, isOpen, holds, settles };
  }

  /** A press beside a dialog's box, on its backdrop, or on the empty page where there is none. */
  const pressBeyond = (page) => page.mouse.click(5, page.viewportSize().height - 5);

  const HOLDERS = ['dialog', 'modal', 'beside', 'view', 'outer', 'own', 'overlay'];
  for (const stack of HOLDERS.flatMap((holder) => [[holder], [holder, 'upper']])) {
    const where = stack.length > 1 ? `a dialog opened over ${stack[0]}` : stack[0];
    const under = stack.slice(0, -1);
    // What each browser does with a holder of each kind, and with two dialogs: the rest mix the same, and read the same in any browser.
    const tag = ['dialog,upper', 'beside', 'outer', 'own', 'overlay'].includes(String(stack)) ? {} : { tag: '@once' };

    test(`Escape in ${where}: each part that opens over it, then what holds it, then what is under that`, tag, async ({ page }) => {
      const errors = collectErrors(page);
      const { layer, trigger, open, settles, holds } = await holding(page, ...stack);
      // Enter on a button is a click too, and the page closes an overlay of its own by any click outside it, in a dialog over it too.
      const names = under[0] === 'overlay' ? LAYERS.filter((name) => !['popover', 'details-menu', 'theme-menu'].includes(name)) : LAYERS;
      for (const name of names) {
        await open(name);
        await page.keyboard.press('Escape');
        await settles(name, false, stack, 'one Escape');
        if (name !== 'details-menu') await expect(trigger(name), `focus back on ${name}`).toBeFocused();
      }
      // An overlay of the page's own, opened over what holds it with focus left on its button.
      const own = byId(page, 'own-overlay');
      if (under[0] !== 'overlay') {
        await layer('own-overlay').click();
        await expect(own).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(own).toHaveCount(0);
        expect(await holds(), "the page's own overlay closed alone").toEqual(stack);
      }
      await page.keyboard.press('Escape');
      await expect.poll(holds, 'the next Escape is what holds them').toEqual(under);
      await page.keyboard.press('Escape');
      await expect.poll(holds).toEqual([]);
      expect(errors).toEqual([]);
    });

    // The page closes its overlay by a press outside both.
    if (stack[0] === 'overlay') continue;

    test(
      `a press in ${where}: outside each part that opens over it, there and beyond it, then beyond what holds it`,
      tag,
      async ({ page }) => {
        const { layer, open, settles, holds } = await holding(page, ...stack);
        for (const name of LAYERS) {
          await open(name, 'a press');
          await layer('words').click();
          await settles(name, false, stack, 'a press beside it');
          await open(name, 'a press');
          await pressBeyond(page);
          await settles(name, false, stack, 'a press beyond what holds it');
        }
        await pressBeyond(page);
        // A panel beside the page closes by no press: the page is in use.
        await expect.poll(holds).toEqual(stack.at(-1) === 'beside' ? stack : under);
      },
    );

    test(`a confirmation asked from each part in ${where} takes the Escape and the press`, tag, async ({ page }) => {
      const { layer, trigger, open, isOpen, settles, holds } = await holding(page, ...stack);
      const sure = byId(page, 'sure');
      for (const [name, key] of [
        ['select', 'Enter'],
        ['multi-select', 'Enter'],
        ['menu', 'Space'],
      ]) {
        await open(name);
        await page.keyboard.press(key);
        await expect(sure, name).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(sure, name).toHaveCount(0);
        expect(await holds(), name).toEqual(stack);
      }
      expect(await isOpen('menu'), 'a menu held open stays').toBe(true);
      await page.keyboard.press('Escape');
      await settles('menu', false, stack, 'the next Escape');

      for (const name of ['popover', 'details-menu', 'theme-menu']) {
        const ask = name === 'popover' ? byId(page, 'card-ask').last() : layer(name).locator('[data-part="menu-ask"]');
        for (const leave of [
          () => page.keyboard.press('Escape'),
          () => sure.getByRole('button', { name: 'Cancel' }).click(),
          () => pressBeyond(page),
        ]) {
          if (!(await isOpen(name))) await open(name, 'a press');
          await ask.click();
          await expect(sure, name).toBeVisible();
          // The theme menu closes as focus moves on, into the confirmation; Safari's pressed button had none to move.
          const stays = await isOpen(name);
          if (name !== 'theme-menu') expect(stays, `${name} is open under the confirmation`).toBe(true);
          await leave();
          await expect(sure, name).toHaveCount(0);
          await settles(name, stays, stack, 'the confirmation closed alone');
        }
        if (await isOpen(name)) await page.keyboard.press('Escape');
        await settles(name, false, stack, 'the next Escape');
      }
      await expect(trigger('popover')).toBeVisible();
    });
  }

  test('two dialogs that open by themselves, with no press of a person: one Escape closes one', async ({ page }) => {
    await page.addInitScript(() => {
      const press = (selector) => document.querySelector(selector)?.click();
      const drawn = window.setInterval(() => {
        // The last dialog on the page is drawn, what it holds too.
        if (!document.querySelector('[data-testid="own"] [data-layer="details-menu"]')) return;
        window.clearInterval(drawn);
        press('[data-testid="open-dialog"]');
        press('[data-testid="dialog"] [data-layer="open-upper"]');
      }, 20);
    });
    await page.goto(`${DEMO}/layers-lab`);
    await expect(byId(page, 'upper')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(byId(page, 'upper')).toBeHidden();
    await expect(byId(page, 'dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(byId(page, 'dialog')).toBeHidden();
  });

  test('a dialog at work keeps the Escape and the press, for itself alone', async ({ page }) => {
    const { layer, open, settles, holds } = await holding(page, 'dialog', 'upper');
    await byId(page, 'work').click();
    await expect(byId(page, 'upper')).toHaveAttribute('aria-busy', 'true');
    await open('popover');
    await page.keyboard.press('Escape');
    await settles('popover', false, ['dialog', 'upper'], 'one Escape');
    for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
    await layer('words').click();
    await page.keyboard.press('Escape');
    await pressBeyond(page);
    expect(await holds()).toEqual(['dialog', 'upper']);
    await byId(page, 'work').click();
    await expect(byId(page, 'upper')).not.toHaveAttribute('aria-busy');
    await page.keyboard.press('Escape');
    await expect.poll(holds).toEqual(['dialog']);
  });

  test('an Escape held down closes one layer', async ({ page }) => {
    const { open, settles, holds } = await holding(page, 'dialog', 'upper');
    await open('popover');
    for (let i = 0; i < 4; i++) await page.keyboard.down('Escape');
    await page.keyboard.up('Escape');
    await settles('popover', false, ['dialog', 'upper'], 'held down');
    for (let i = 0; i < 4; i++) await page.keyboard.down('Escape');
    await page.keyboard.up('Escape');
    await expect.poll(holds).toEqual(['dialog']);
  });

  test('a press on a toast or in it, and one that begins in a layer and ends outside it, closes nothing', async ({ page }) => {
    const { layer, open, isOpen, settles } = await holding(page, 'dialog');
    await layer('toast').click();
    const toast = byId(page, 'saved');
    await expect(toast).toBeVisible();
    for (const name of ['popover', 'details-menu']) {
      await open(name);
      await toast.locator('[data-part="toast-message"]').click();
      const within = await (
        name === 'popover' ? byId(page, 'card-ask').last() : layer(name).locator('[data-part="menu-ask"]')
      ).boundingBox();
      const out = await layer('words').boundingBox();
      await page.mouse.move(within.x + 4, within.y + 4);
      await page.mouse.down();
      await page.mouse.move(out.x + 4, out.y + 4, { steps: 4 });
      await page.mouse.up();
      expect(await isOpen(name), name).toBe(true);
      await layer('words').click();
      await settles(name, false, ['dialog'], 'a press elsewhere');
    }
  });

  test('focus that a press outside leaves nowhere goes back to what opened the layer', async ({ page }) => {
    const { layer, trigger, open, settles } = await holding(page, 'dialog');
    for (const name of ['select', 'multi-select', 'menu', 'popover', 'theme-menu']) {
      await open(name);
      await layer('words').click();
      await settles(name, false, ['dialog'], 'a press outside');
      await expect(trigger(name), name).toBeFocused();
    }
  });

  test("what the page opens itself over the kit's layers has the Escape and the press first", async ({ page }) => {
    const { layer, open, settles } = await holding(page, 'dialog');
    await open('popover');
    const note = byId(page, 'note');
    await byId(page, 'card-note').last().click();
    await expect(note).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(note, "the browser's own popover").toBeHidden();
    await settles('popover', true, ['dialog'], 'under it');
    await byId(page, 'card-note').last().click();
    await expect(note).toBeVisible();
    await layer('words').click();
    await expect(note).toBeHidden();
    await settles('popover', true, ['dialog'], 'a press outside the note');

    const own = byId(page, 'own');
    await byId(page, 'card-own').last().click();
    await expect(own).toBeVisible();
    const inOwn = own.locator('[data-layer="popover"]');
    await inOwn.click();
    await expect(inOwn).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(inOwn).toHaveAttribute('aria-expanded', 'false');
    await expect(own).toBeVisible();
    await own.locator('[data-layer="words"]').click();
    await settles('popover', true, ['dialog'], "a press in the page's own dialog");
    await page.keyboard.press('Escape');
    await expect(own).toBeHidden();
    await settles('popover', true, ['dialog'], "the page's own dialog closed");
    await page.keyboard.press('Escape');
    await settles('popover', false, ['dialog'], 'the next Escape');
  });

  test('with reduced motion: the same', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { layer, open, settles, holds } = await holding(page, 'dialog', 'upper');
    for (const name of LAYERS) {
      await open(name);
      await page.keyboard.press('Escape');
      await settles(name, false, ['dialog', 'upper'], 'one Escape');
      await open(name);
      await layer('words').click();
      await settles(name, false, ['dialog', 'upper'], 'a press outside');
    }
    await page.keyboard.press('Escape');
    await expect.poll(holds).toEqual(['dialog']);
  });
});
