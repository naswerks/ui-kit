import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { workspaceRoot } from '../../test-support/dom-golden';
import { rendered } from './color';
import { NAS_EXAMPLE_THEME } from './example-theme';
import {
  gateColorBlind,
  gateContrast,
  gateDataViz,
  gateHierarchy,
  gateSeparation,
  gateSoftEdges,
  measureGates,
  paletteTokens,
  runGates,
  type NasGateFinding,
} from './gates';
import { dataVizHues, derivePalette } from './palette';
import { rankDataViz } from './rank';
import { NAS_DATA_VIZ, type NasOklch } from './schemes';
import { themeSeedCss, themeSeeds } from './seed';
import { effectiveScheme, isEngineTheme, themeModes, type NasThemeDefinition } from './theme';
import { engineColorScheme, engineTokens } from './tokens';

const styles = (name: string) => readFileSync(join(workspaceRoot(), 'projects/ui-kit/styles', name), 'utf8');
const ENGINE = styles('engine.css');
const EXAMPLE = styles('example-theme.css');
const failing = (rows: readonly NasGateFinding[]) =>
  rows.filter((r) => !r.passed).map((r) => `${r.scheme}/${r.rendering} ${r.gate} ${r.pair}`);

/** An invented soft theme, and one with every optional seed (offsets, dark content sides): the engine's other paths. */
const SOFT: NasThemeDefinition = {
  id: 'nas-invented-soft',
  name: 'Invented soft',
  soft: true,
  ground: { h: 150, c: 0.012 },
  voice: { h: 320, c: 0.1 },
  second: { h: 150, c: 0.035 },
  spark: { h: 195, c: 0.1 },
  status: { error: { h: 27, c: 0.17 }, warning: { h: 70, c: 0.15 }, success: { h: 170, c: 0.14 }, info: { h: 250, c: 0.11 } },
  ranks: [4, 1, 2, 3, 0, 3, 0, 3],
};
const OFFSETS: NasThemeDefinition = {
  id: 'nas-invented-offsets',
  name: 'Invented offsets',
  ground: { h: 20, c: 0.014 },
  voice: { h: 205, c: 0.13 },
  second: { h: 330, c: 0.09, dl: 0.12, on: 'dark' },
  spark: { h: 125, c: 0.14, dl: 0.26, on: 'dark' },
  status: { error: { h: 18, c: 0.2 }, warning: { h: 68, c: 0.15 }, success: { h: 165, c: 0.15 }, info: { h: 260, c: 0.11 } },
  ranks: [1, 3, 0, 4, 2, 2, 0, 3],
};

it('the example theme keeps the corners of the smallest checkbox: a round one reads as a radio button', () => {
  const rem = (css: string, name: string) => Number(new RegExp(`${name}: ([\\d.]+)rem;`).exec(css)?.[1]);
  const smallest = rem(ENGINE, '--size-selector') * 4;
  expect(smallest, 'the subject is real: daisyUI draws checkbox-xs four selector sizes wide').toBe(1);
  expect(rem(EXAMPLE, '--radius-selector')).toBeLessThanOrEqual(smallest / 3);
});

describe('the stylesheet computes what derivePalette says: every color, every scheme, the first paint', () => {
  it('the subject is real: the example theme measured over its three schemes, both renderings and the sheet', () => {
    const rows = measureGates(NAS_EXAMPLE_THEME, { css: ENGINE + EXAMPLE });
    expect(themeModes(NAS_EXAMPLE_THEME)).toEqual(['light', 'dark', 'darker']);
    // 35 colors in each of three schemes and the two first paints; the anchors and the seed on top.
    expect(rows.filter((r) => r.gate === 'stylesheet' && (r.pair.startsWith('--color') || r.pair.startsWith('--ink'))).length).toBe(35 * 5);
    expect(rows.filter((r) => r.gate === 'stylesheet' && r.pair.includes("nas-example's seed")).length).toBe(
      Object.keys(themeSeeds(NAS_EXAMPLE_THEME)).length,
    );
  });

  it("engine.css with the example theme's seed agrees with derivePalette on every color, and the seed with the registration", () => {
    expect(failing(measureGates(NAS_EXAMPLE_THEME, { css: ENGINE + EXAMPLE }).filter((r) => r.gate === 'stylesheet'))).toEqual([]);
  });

  it('an invented soft theme and an invented theme with every optional seed agree too, each from the seed writer', () => {
    for (const theme of [SOFT, OFFSETS]) {
      expect(failing(measureGates(theme, { css: ENGINE + themeSeedCss(theme) }).filter((r) => r.gate === 'stylesheet')), theme.id).toEqual(
        [],
      );
    }
    expect(Object.keys(engineTokens(ENGINE + themeSeedCss(SOFT), { theme: SOFT.id, scheme: 'dark' }))).toContain('--nas-soft-edge');
  });

  it("the planted controls: the composition's arithmetic changed, an anchor dropped and a seed changed are each named", () => {
    const arithmetic = ENGINE.replace('calc(0.215 + 0.77 * var(--nas-e-voice-on))', 'calc(0.215 + 0.76 * var(--nas-e-voice-on))');
    expect(arithmetic).not.toBe(ENGINE);
    const found = failing(measureGates(NAS_EXAMPLE_THEME, { css: arithmetic + EXAMPLE }).filter((r) => r.gate === 'stylesheet'));
    expect(found.some((f) => f.startsWith('light/null stylesheet --color-primary-content'))).toBe(true);
    expect(
      found.every((f) => f.includes('--color-primary-content')),
      found.join('\n'),
    ).toBe(true);

    const darker = /\[data-scheme='darker'\] \{[^}]*\}/.exec(ENGINE)![0];
    const dropped = ENGINE.replace(darker, darker.replace(/\s*--nas-sa-ink: 0\.8;/, ''));
    expect(failing(measureGates(NAS_EXAMPLE_THEME, { css: dropped + EXAMPLE }).filter((r) => r.gate === 'stylesheet'))).toContain(
      'darker/null stylesheet --nas-sa-ink in the [data-scheme="darker"] anchors',
    );

    const seed = EXAMPLE.replace('--nas-t-voice-h: 185;', '--nas-t-voice-h: 186;');
    expect(failing(measureGates(NAS_EXAMPLE_THEME, { css: ENGINE + seed }).filter((r) => r.gate === 'stylesheet'))).toContain(
      "null/null stylesheet --nas-t-voice-h in nas-example's seed",
    );
  });

  it('the evaluator reads the cascade: an unknown theme computes no color, and a scheme attribute picks its anchors', () => {
    expect(engineTokens(ENGINE + EXAMPLE, { theme: 'nas-unseeded', scheme: 'light' })['--color-primary']).toBeUndefined();
    const light = engineTokens(ENGINE + EXAMPLE, { theme: 'nas-example', scheme: 'light' })['--color-base-100']!;
    const dark = engineTokens(ENGINE + EXAMPLE, { theme: 'nas-example', scheme: null, os: 'dark' })['--color-base-100']!;
    expect([light[0], dark[0]]).toEqual([0.988, 0.292]);
  });
});

describe('a stylesheet as a host writes it', () => {
  it('a theme that renders in Dark alone passes: a page with no data-scheme on a light system is not one it draws', () => {
    const night: NasThemeDefinition = { ...NAS_EXAMPLE_THEME, id: 'nas-invented-night', name: 'Night', modes: ['dark', 'darker'] };
    const css = ENGINE + themeSeedCss(night);
    const rows = measureGates(night, { css }).filter((r) => r.gate === 'stylesheet' && r.pair.startsWith('--color-primary:'));
    expect(rows.map((r) => r.pair.split(', ').at(-1))).toEqual(['data-scheme="dark"', 'data-scheme="darker"', 'a dark system']);
    expect(failing(measureGates(night, { css }))).toEqual([]);
  });

  it('an @import or an @plugin statement before a rule leaves the rule its own selector', () => {
    const statements = `@charset "utf-8";\n@import url("a;b.css");\n@plugin 'daisyui';\n`;
    expect(failing(measureGates(NAS_EXAMPLE_THEME, { css: statements + ENGINE + statements + EXAMPLE }))).toEqual([]);
  });

  it("a seed a theme leaves out reads its default, in whichever order the sheets come, never a theme's around it", () => {
    for (const css of [ENGINE + EXAMPLE, EXAMPLE + ENGINE]) expect(failing(measureGates(NAS_EXAMPLE_THEME, { css }))).toEqual([]);
    const optional = new Set([SOFT, OFFSETS].flatMap((t) => Object.keys(themeSeeds(t))));
    for (const name of Object.keys(themeSeeds(NAS_EXAMPLE_THEME))) optional.delete(name);
    expect(optional.size, 'the subject is real').toBeGreaterThan(0);
    const defaults = /:where\(\[data-theme\^='nas-'\]\) \{([^}]*)\}/.exec(ENGINE)?.[1] ?? '';
    expect([...optional].filter((name) => !defaults.includes(`${name}:`))).toEqual([]);
  });

  it('a scheme a theme lacks renders as Dark, or as the first it has where it lacks Dark too', () => {
    const only = (...modes: NasThemeDefinition['modes'] & {}) => ({ ...NAS_EXAMPLE_THEME, modes });
    expect(effectiveScheme(only('light', 'dark'), 'darker')).toBe('dark');
    expect(effectiveScheme(only('dark'), 'light')).toBe('dark');
    expect(effectiveScheme(only('light'), 'dark')).toBe('light');
  });
});

describe('color-scheme is set only under an engine theme', () => {
  it("an engine theme takes its scheme's; a plain daisyUI theme gets none from the engine, so its own holds", () => {
    expect(engineColorScheme(ENGINE + EXAMPLE, { theme: 'nas-example', scheme: 'darker' })).toBe('dark');
    expect(engineColorScheme(ENGINE + EXAMPLE, { theme: 'nas-example', scheme: null, os: 'light' })).toBe('light');
    expect(engineColorScheme(ENGINE + EXAMPLE, { theme: 'nas-example', scheme: null, os: 'dark' })).toBe('dark');
    expect(engineColorScheme(ENGINE, { theme: 'dark' as never, scheme: null, os: 'light' })).toBeNull();
  });

  it('the control: the scheme written on the anchors themselves, as a sheet once did, reaches a plain theme', () => {
    const onAnchors = ENGINE.replace(
      ":root:not([data-scheme]),\n[data-scheme='light'] {\n",
      ":root:not([data-scheme]),\n[data-scheme='light'] {\n  color-scheme: light;\n",
    );
    expect(onAnchors).not.toBe(ENGINE);
    expect(engineColorScheme(onAnchors, { theme: 'dark' as never, scheme: null, os: 'light' })).toBe('light');
  });
});

describe('the gates over the example theme, as a screen shows it', () => {
  const PALETTES = themeModes(NAS_EXAMPLE_THEME).map((s) => derivePalette(NAS_EXAMPLE_THEME, s));
  const p = derivePalette(NAS_EXAMPLE_THEME, 'light');

  it('the subject is real: three palettes, each measured two ways', () => {
    const rows = measureGates(NAS_EXAMPLE_THEME);
    expect(PALETTES.length).toBe(3);
    expect(rows.filter((r) => r.gate === 'contrast').length).toBe(3 * 2 * (3 + 7 * 4 + 1));
    expect(rows.filter((r) => r.gate === 'brand-apart').length).toBe(3 * 2 * 12);
    expect(rows.filter((r) => r.gate === 'voice').length).toBe(3);
    expect(rows.filter((r) => r.gate === 'status-apart').length).toBe(3 * 2 * 12);
    expect(rows.filter((r) => r.gate === 'data-viz').length).toBe(3 * 2 * (28 + 20 + 8));
    expect(rows.filter((r) => r.gate === 'soft-edge').length).toBe(0);
  });

  it('the renderings differ where a color leaves sRGB, and agree where it does not', () => {
    const outside: NasOklch = [0.47, 0.16, 82];
    expect(rendered(outside, 'clip').every((v) => v >= 0 && v <= 1)).toBe(true);
    expect(rendered(outside, 'wide').some((v) => v < 0 || v > 1)).toBe(true);
    expect(rendered([0.6, 0.05, 250], 'clip')).toEqual(rendered([0.6, 0.05, 250], 'wide'));
  });

  it('the example theme passes every gate in Light, Dark and Darker, clip and wide: runGates finds nothing', () => {
    expect(runGates(NAS_EXAMPLE_THEME)).toEqual([]);
  });

  it("one role's chroma pushed past its floor gets the finding it should: a second louder than the voice", () => {
    const louder: NasThemeDefinition = {
      ...NAS_EXAMPLE_THEME,
      second: { ...NAS_EXAMPLE_THEME.second, c: NAS_EXAMPLE_THEME.voice.c + 0.01 },
    };
    expect(runGates(louder).map((f) => `${f.scheme} ${f.gate} ${f.pair}`)).toContain('light voice voice chroma above second');
  });

  it('the planted palettes: each gate names the breach built for it', () => {
    expect(failing(gateContrast({ ...p, warningInk: [0.62, 0.16, 82] }, 'clip'))).toContain('light/clip contrast warning ink on base-100');
    expect(failing(gateContrast({ ...p, successContent: [0.985, 0.012, 158] }, 'clip'))).toContain(
      'light/clip contrast success-content on success',
    );
    expect(failing(gateSeparation({ ...p, accent: [p.warning[0], p.warning[1], p.warning[2] + 4] }, 'wide'))).toContain(
      'light/wide brand-apart accent apart from warning',
    );
    expect(failing(gateHierarchy({ ...p, secondary: [p.secondary[0], p.primary[1] + 0.01, p.secondary[2]] }))).toEqual([
      'light/null voice voice chroma above second',
    ]);
    expect(failing(gateColorBlind({ ...p, success: [p.error[0], 0.15, 158] }, 'clip')).some((f) => f.includes('success/error under'))).toBe(
      true,
    );
    expect(
      failing(gateDataViz({ ...p, dv: p.dv.map((c) => [p.dv[3]![0], c[1], c[2]] as NasOklch) }, 'clip')).some((f) =>
        f.includes('under deut'),
      ),
    ).toBe(true);
    expect(failing(gateContrast(p, 'clip'))).toEqual([]);
  });

  it("soft-edge holds a soft theme's edges, and names an edge drawn too light", () => {
    const soft = derivePalette(SOFT, 'light');
    expect(failing(gateSoftEdges(soft, 'clip'))).toEqual([]);
    expect(failing(gateSoftEdges({ ...soft, softEdge: [0.8, soft.softEdge![1], soft.softEdge![2]] }, 'clip'))).toEqual([
      'light/clip soft-edge a control edge against base-100',
    ]);
    expect(themeModes(SOFT)).toEqual(['light', 'dark']);
    expect(effectiveScheme(SOFT, 'darker')).toBe('dark');
  });
});

describe('the data-viz set: the hues by rule, the ranks by search', () => {
  it("slots 4 to 8 are the rule's output, written a second way", () => {
    const gap = (a: number, b: number) => {
      const d = Math.abs((((a - b) % 360) + 360) % 360);
      return d > 180 ? 360 - d : d;
    };
    const turned = (o: number, ground: number) => {
      const step = Math.min(NAS_DATA_VIZ.harmonize, gap(o, ground));
      const cw = (o + step + 360) % 360;
      const ccw = (o - step + 360) % 360;
      return Math.round((gap(cw, ground) < gap(ccw, ground) ? cw : ccw) * 10) / 10;
    };
    for (const t of [NAS_EXAMPLE_THEME, SOFT, OFFSETS]) {
      const brand = [t.voice.h, t.second.h, t.spark.h];
      const fromBrand = (o: number) => Math.min(...brand.map((b) => gap(b, o)));
      const kept = [...NAS_DATA_VIZ.okabeIto]
        .sort((x, y) => fromBrand(y) - fromBrand(x))
        .slice(0, 5)
        .sort((x, y) => x - y);
      expect(dataVizHues(t), t.id).toEqual(kept.map((o) => turned(o, t.ground.h)));
    }
  });

  it("the example theme's committed ranks are the search's best, with every data-viz floor held", () => {
    const { ranks, ratio } = rankDataViz(NAS_EXAMPLE_THEME);
    expect(ranks).toEqual(NAS_EXAMPLE_THEME.ranks);
    expect(ratio).toBeGreaterThanOrEqual(1);
  });

  it("the control: a worse vector breaks a data-viz floor the search's does not", () => {
    const worse: NasThemeDefinition = { ...NAS_EXAMPLE_THEME, ranks: [0, 0, 0, 0, 0, 0, 0, 0] };
    expect(runGates(worse).some((f) => f.gate === 'data-viz')).toBe(true);
    expect(runGates(NAS_EXAMPLE_THEME).some((f) => f.gate === 'data-viz')).toBe(false);
  });
});

describe('the seed writer and the registration', () => {
  it("writes the theme's block, every seed by name, and the soft flag only for a soft theme", () => {
    const css = themeSeedCss(OFFSETS);
    expect(css.startsWith('[data-theme="nas-invented-offsets"] {\n')).toBe(true);
    expect(css).toContain('  --nas-t-second-dl: 0.12;\n');
    expect(css).toContain('  --nas-t-spark-on: 0;\n');
    expect(css).not.toContain('--nas-t-soft');
    expect(themeSeedCss(SOFT)).toContain('  --nas-t-soft: 1;\n');
  });

  it('refuses a theme without eight ranks', () => {
    expect(() => themeSeedCss({ ...NAS_EXAMPLE_THEME, ranks: [1, 2, 3] })).toThrow(/eight data-viz ranks/);
  });

  it('an engine theme is told from a plain one by its id', () => {
    expect([isEngineTheme('nas-example'), isEngineTheme('cupcake'), isEngineTheme(null), isEngineTheme('nas')]).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });

  it("the palette's colors are named by the custom properties the sheet sets", () => {
    expect(Object.keys(paletteTokens(derivePalette(NAS_EXAMPLE_THEME, 'dark'))).length).toBe(35);
    expect(Object.keys(paletteTokens(derivePalette(SOFT, 'dark'))).length).toBe(38);
  });
});
