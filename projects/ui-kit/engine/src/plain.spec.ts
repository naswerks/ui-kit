import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { workspaceRoot } from '../../test-support/dom-golden';
import { NAS_INK_SHARE, checkPlainTheme, plainThemeColors } from './plain';

const root = workspaceRoot();
const STOCK = join(root, 'node_modules/daisyui/theme');
const stockThemes = () =>
  readdirSync(STOCK)
    .filter((f) => f.endsWith('.css'))
    .sort()
    .map((f) => ({ name: f.replace(/\.css$/, ''), css: readFileSync(join(STOCK, f), 'utf8') }));

/** The roles the runner names over daisyUI's stock themes at the default share, as `theme role clears-at`. */
const measured = () =>
  stockThemes().flatMap(({ name, css }) =>
    checkPlainTheme(css).map((f) => `${name} ${f.role} ${f.clearsAt === null ? 'none' : `${f.clearsAt}%`}`),
  );

/** The rows of the `| Theme | Color | Share |` table in a page, as `theme role share`. */
function tableIn(text: string): string[] {
  const start = text.indexOf('| Theme ');
  expect(start, 'the page holds the table').toBeGreaterThan(-1);
  const lines = text.slice(start).split(/\r?\n/).slice(2);
  const end = lines.findIndex((line) => !line.startsWith('|'));
  return lines.slice(0, end < 0 ? undefined : end).map((line) =>
    line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim())
      .join(' '),
  );
}

describe("the plain-theme inks over daisyUI's stock themes", () => {
  it('the subject is real: every stock theme file is read, each with its grounds, body text and seven roles', () => {
    const themes = stockThemes();
    expect(themes.length).toBeGreaterThanOrEqual(35);
    for (const { name, css } of themes) expect(Object.keys(plainThemeColors(css)).length, name).toBeGreaterThanOrEqual(11);
  });

  it("the guide's table and the words beside it are what the runner finds at the default share", () => {
    const found = measured();
    expect(found.length).toBeGreaterThan(0);
    const page = readFileSync(join(root, 'docs/guide/customize/themes.md'), 'utf8');
    expect(tableIn(page)).toEqual(found.filter((row) => !row.endsWith(' none')));
    // A theme no share helps is named in the page's words, beside the table.
    for (const row of found.filter((each) => each.endsWith(' none'))) expect(page).toContain(`The \`${row.split(' ')[0]}\` theme`);
  });

  it('each share the runner names clears its role on all three grounds, and one more does not', () => {
    for (const { name, css } of stockThemes()) {
      for (const f of checkPlainTheme(css)) {
        if (f.clearsAt === null) continue;
        expect(
          checkPlainTheme(css, { share: f.clearsAt }).some((g) => g.role === f.role),
          `${name} ${f.role} at ${f.clearsAt}`,
        ).toBe(false);
        expect(
          checkPlainTheme(css, { share: f.clearsAt + 1 }).some((g) => g.role === f.role),
          `${name} ${f.role} at ${f.clearsAt + 1}`,
        ).toBe(true);
      }
    }
  });

  it('a theme whose own body text fails clears at no share; a theme that reads gives no finding', () => {
    const valentine = checkPlainTheme(readFileSync(join(STOCK, 'valentine.css'), 'utf8'));
    expect(valentine.length).toBe(7);
    expect(valentine.every((f) => f.clearsAt === null)).toBe(true);
    expect(checkPlainTheme(readFileSync(join(STOCK, 'light.css'), 'utf8'))).toEqual([]);
  });

  it("the share moves the measure: a share of zero is the body text, and the role's full color fails where its fill does", () => {
    const dark = readFileSync(join(STOCK, 'dark.css'), 'utf8');
    expect(checkPlainTheme(dark, { share: 0 })).toEqual([]);
    expect(checkPlainTheme(dark, { share: 100 }).map((f) => f.role)).toContain('primary');
  });

  it('reads a theme written in hex colors as it reads one written in oklch()', () => {
    const colors = plainThemeColors(
      '[data-theme="x"] { --color-base-100: #fff; --color-base-content: #000000; --color-primary: #ff0000; }',
    );
    const rounded = (name: string) => colors[name]!.map((part, at) => Number(part.toFixed(at === 2 ? 0 : 2)));
    expect(rounded('base-100').slice(0, 2), 'white').toEqual([1, 0]);
    expect(rounded('base-content').slice(0, 2), 'black').toEqual([0, 0]);
    expect(rounded('primary'), 'red is oklch(62.8% 0.258 29.2)').toEqual([0.63, 0.26, 29]);
  });

  it('refuses a color it cannot read', () => {
    expect(() => checkPlainTheme('[data-theme="x"] { --color-primary: rgb(255 0 0); }')).toThrow(/oklch\(\) or a hex color/);
    expect(() => checkPlainTheme('[data-theme="x"] { --color-primary: oklch(50% 0.1 20); }')).toThrow(/no --color-base-100/);
  });
});

describe('one default share in every sheet', () => {
  const SHEETS = ['ui-kit.css', 'refinements.css', 'engine.css'];
  const shares = (css: string) =>
    [...css.matchAll(/var\(--nas-ink-share-([a-z]+),\s*(\d+)%\)/g)].map((m) => ({ role: m[1]!, share: Number(m[2]) }));
  const read = (name: string) => readFileSync(join(root, 'projects/ui-kit/styles', name), 'utf8');

  it('every fallback share in the sheets is NAS_INK_SHARE', () => {
    for (const sheet of SHEETS) {
      const found = shares(read(sheet));
      expect(found.length, `${sheet} reads the share`).toBeGreaterThanOrEqual(7);
      expect(
        found.filter((s) => s.share !== NAS_INK_SHARE),
        sheet,
      ).toEqual([]);
    }
  });

  it('the control: one sheet at another share is found', () => {
    const planted = read('ui-kit.css').replace('var(--nas-ink-share-primary, 25%)', 'var(--nas-ink-share-primary, 26%)');
    expect(shares(planted).filter((s) => s.share !== NAS_INK_SHARE)).toEqual([{ role: 'primary', share: 26 }]);
  });
});
