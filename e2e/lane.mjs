/**
 * What the browser lane's specs share: the five served builds, the demo's pages and themes, the evidence folder, an axe pass
 * and the walk that opens each example's popup.
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const base = Number(process.env.E2E_PORT_BASE ?? 4701);
export const PORTS = { demo: base, consumer: base + 1, zone: base + 2, ngxs: base + 3, examples: base + 4 };
export const DEMO = `http://127.0.0.1:${PORTS.demo}`;
export const CONSUMER = `http://127.0.0.1:${PORTS.consumer}`;
export const ZONE = `http://127.0.0.1:${PORTS.zone}`;
export const NGXS = `http://127.0.0.1:${PORTS.ngxs}`;
export const EXAMPLES = `http://127.0.0.1:${PORTS.examples}`;
export const THEMES = ['light', 'dark', 'stress', 'nas-example'];
/** The demo's four table screens, beside the part pages: a plain list, a working list, a permission table and a matching table. */
export const TABLE_SCREENS = ['table-plain', 'table-working', 'table-permissions', 'table-matching'];

/** Where the lane's shots go: `--out` through scripts/browser.mjs, else test-results/. */
export const OUT = resolve(process.env.E2E_OUT ?? join(ROOT, 'test-results'));

/** A folder under the evidence folder, made on first use. */
export function outFolder(...names) {
  const folder = join(OUT, ...names);
  mkdirSync(folder, { recursive: true });
  return folder;
}

/** The demo's part pages: one per entry of the examples, as the built manifest names them, in its order. */
export const PARTS = (() => {
  const manifest = join(ROOT, 'dist/ui-kit/examples-manifest.json');
  if (!existsSync(manifest))
    throw new Error('the browser lane reads the parts from dist/ui-kit/examples-manifest.json: build the package first');
  return [...new Set(JSON.parse(readFileSync(manifest, 'utf8')).examples.map((example) => example.part))];
})();

/** Waits until no color or size is mid-transition, so a measure reads the state a person settles on, not a frame between. */
export async function settled(page) {
  await page.waitForFunction(() => document.getAnimations().every((a) => !(a instanceof CSSTransition) || a.playState !== 'running'));
}

/** Picks a theme with the kit's theme menu in the demo's header, and leaves the menu closed. */
export async function pickTheme(page, theme) {
  const menu = page.locator('[data-demo-theme-menu]');
  await menu.locator('[data-part="theme-menu-trigger"]').click();
  await menu.locator(`[data-theme-choice="${theme}"]`).click();
  await page.waitForFunction((wanted) => document.documentElement.dataset['theme'] === wanted, theme);
  if (await menu.locator('details').evaluate((details) => details.open)) await page.keyboard.press('Escape');
}

/** Opens a demo page under a theme, picked with the kit's theme menu. */
export async function openPart(page, part, theme = 'light') {
  await page.goto(`${DEMO}/${part}`);
  await page.locator(`[data-demo-part="${part}"]`).waitFor();
  await pickTheme(page, theme);
  await page.mouse.move(0, 0);
  await settled(page);
}

/** Every page error and console error a page raises, collected from now on. */
export function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error' || /NG0\d{3,4}/.test(message.text())) errors.push(`console.${message.type()}: ${message.text()}`);
  });
  return errors;
}

/** An axe pass over the whole page against WCAG 2.2 A and AA; each violation as one line naming its rule and nodes. */
export async function axe(page) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const measure = (node) => {
    const data = node.any.find((check) => check.data?.contrastRatio)?.data;
    return data ? ` [${data.contrastRatio}:1, ${data.fgColor} on ${data.bgColor}, wants ${data.expectedContrastRatio}]` : '';
  };
  return result.violations.map(
    (violation) =>
      `${violation.id} (${violation.impact}): ${violation.nodes.map((node) => node.target.join(' ') + measure(node)).join(' | ')}`,
  );
}

/** The things in one example that open a popup: a trigger naming its popup, a disclosure's summary, a tip's button, a dialog. */
export const OPENERS =
  '[aria-haspopup]:not([aria-disabled="true"]):not(:disabled), details > summary, [data-part="tooltip-button"], dialog';

/** Opens one opener's popup; resolves with how to say what it opened, or throws when nothing opened. */
export async function openPopup(page, opener) {
  const tag = await opener.evaluate((element) => element.tagName.toLowerCase());
  if (tag === 'dialog') {
    await opener.evaluate((element) => element.open || element.showModal());
    await settled(page);
    return 'its dialog';
  }
  if (tag === 'summary') {
    await opener.click();
    await page.waitForFunction((element) => element.parentElement.open, await opener.elementHandle());
    await settled(page);
    return 'its disclosure';
  }
  await opener.click();
  const handle = await opener.elementHandle();
  const expanded = (timeout) =>
    page
      .waitForFunction((element) => element.getAttribute('aria-expanded') === 'true', handle, { timeout })
      .then(
        () => true,
        () => false,
      );
  // The click's effect lands in the engine's next turn: wait for it before the keyboard. Only an opener that declares a popup opens
  // on the arrow; on anything else the arrow scrolls the page, and a tip closes on a scroll.
  if (!(await expanded(1000)) && (await opener.getAttribute('aria-haspopup'))) {
    await opener.focus();
    await page.keyboard.press('ArrowDown');
  }
  if (!(await expanded(3000))) throw new Error('the opener opened nothing');
  await settled(page);
  return 'its popup';
}

/** Closes what `openPopup` opened. */
export async function closePopup(page, opener) {
  const tag = await opener.evaluate((element) => element.tagName.toLowerCase());
  if (tag === 'dialog') {
    await opener.evaluate((element) => element.close());
    return;
  }
  if (tag === 'summary') {
    await opener.evaluate((element) => (element.parentElement.open = false));
    return;
  }
  await page.keyboard.press('Escape');
  const handle = await opener.elementHandle();
  const collapsed = (timeout) =>
    page
      .waitForFunction((element) => element.getAttribute('aria-expanded') !== 'true', handle, { timeout })
      .then(
        () => true,
        () => false,
      );
  // Escape's effect lands in the engine's next turn, as a click's does: a click sent before it lands opens the popup again.
  if (!(await collapsed(1000))) {
    await opener.click();
    await collapsed(3000);
  }
  await page.mouse.move(0, 0);
  await settled(page);
}

/**
 * Where a glyph points, read from what the browser drew, never from its classes: a shot of the glyph's box, decoded in the page.
 * A chevron's tip sits on its middle row or its middle column, and its two arms cross the other line evenly, so the ink on the
 * middle row, against all the glyph's ink, leans the way it points: `right`, `left`, `down` or `up`, or `unclear`. Read at a
 * device scale of 4 or more (`test.use({ deviceScaleFactor: 4 })`): a 16 px glyph leans by about one pixel.
 */
export async function drawnDirection(page, glyph) {
  const png = (await glyph.screenshot({ animations: 'disabled' })).toString('base64');
  return page.evaluate(async (data) => {
    const image = document.createElement('img');
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    const { data: pixels, width, height } = context.getImageData(0, 0, image.width, image.height);
    const light = (x, y) => {
      const i = (y * width + x) * 4;
      return 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
    };
    const ground = light(0, 0);
    const inked = (x, y) => Math.abs(light(x, y) - ground) > 48;
    const middle = (n) => [Math.floor(n * 0.4), Math.ceil(n * 0.6)];
    const [top, bottom] = middle(height);
    const [start, end] = middle(width);
    const mean = (points, axis) => points.reduce((sum, point) => sum + point[axis], 0) / points.length;
    const ink = [];
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (inked(x, y)) ink.push([x, y]);
    const row = ink.filter(([, y]) => y >= top && y < bottom);
    const column = ink.filter(([x]) => x >= start && x < end);
    if (ink.length === 0 || row.length === 0 || column.length === 0) return 'unclear: no ink on the middle lines';
    const dx = mean(row, 0) - mean(ink, 0);
    const dy = mean(column, 1) - mean(ink, 1);
    if (Math.max(Math.abs(dx), Math.abs(dy)) < width * 0.05) return `unclear: it leans ${dx.toFixed(1)} across, ${dy.toFixed(1)} down`;
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
    return dy > 0 ? 'down' : 'up';
  }, png);
}
