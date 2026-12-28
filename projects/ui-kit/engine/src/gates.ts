import { contrast, deltaE, deltaEUnder, NAS_RENDERINGS, type NasRendering } from './color';
import { parseRules } from './css';
import { cssAnchors, derivePalette, oklchCss, type NasPalette } from './palette';
import { NAS_GATE_FLOORS, type NasOklch, type NasScheme } from './schemes';
import { themeSeeds } from './seed';
import { themeModes, type NasEngineThemeId, type NasThemeDefinition } from './theme';
import { engineTokens } from './tokens';

// One measurement a gate takes: what it measured, where, the value and the floor it is held to, and whether it passed. A finding is
// a measurement that did not pass.
//
// - `contrast`: body text on each base; every ink on each base; every content color on its fill; neutral-content on neutral.
// - `brand-apart`: each brand fill apart from each status fill.
// - `voice`: the voice's chroma above the second's.
// - `status-apart`: the four status fills apart under protanopia and deuteranopia.
// - `stylesheet`: a stylesheet's anchors, a theme's committed seed and every color the stylesheet computes, against the engine's.
// - `soft-edge`: a soft theme's kept edge on base-100, and its highlight against its shadow.
// - `data-viz`: the eight apart, the first five apart under each simulation, each a mark on base-100.
/** One measurement of a theme check, and whether it passed. */
export interface NasGateFinding {
  readonly gate: 'contrast' | 'brand-apart' | 'voice' | 'status-apart' | 'stylesheet' | 'soft-edge' | 'data-viz';
  readonly theme: NasEngineThemeId;
  /** The mode that was checked, or null. */
  readonly scheme: NasScheme | null;
  /** The type of screen, or null if it makes no difference. */
  readonly rendering: NasRendering | null;
  /** What was measured, in words, such as `primary ink on base-100`. */
  readonly pair: string;
  readonly measured: number;
  /** The minimum value. For `stylesheet`, it's the expected value, or the largest difference allowed for a color. */
  readonly floor: number;
  readonly passed: boolean;
}

/** The options for the theme checks. */
export interface NasGateOptions {
  readonly schemes?: readonly NasScheme[];
  readonly renderings?: readonly NasRendering[];
  /** The text of `engine.css` and your theme's CSS together, to check that they match the theme. */
  readonly css?: string;
}

const ROLES = ['primary', 'secondary', 'accent', 'info', 'success', 'warning', 'error'] as const;
const BRAND = ['primary', 'secondary', 'accent'] as const;
const STATUS = ['info', 'success', 'warning', 'error'] as const;
const BASES = [
  ['base-100', 'base100'],
  ['base-200', 'base200'],
  ['base-300', 'base300'],
] as const;

type Row = Omit<NasGateFinding, 'theme' | 'scheme' | 'rendering' | 'passed'>;

function rows(p: NasPalette, rendering: NasRendering | null, list: readonly Row[]): NasGateFinding[] {
  return list.map((r) => ({ ...r, theme: p.theme, scheme: p.scheme, rendering, passed: r.measured >= r.floor - 1e-9 }));
}

/** Checks that text is easy to read. */
export function gateContrast(p: NasPalette, r: NasRendering): NasGateFinding[] {
  const list: Row[] = [];
  for (const [name, key] of BASES)
    list.push({
      gate: 'contrast',
      pair: `body text on ${name}`,
      measured: contrast(p.baseContent, p[key], r),
      floor: NAS_GATE_FLOORS.body,
    });
  for (const role of ROLES) {
    for (const [name, key] of BASES)
      list.push({
        gate: 'contrast',
        pair: `${role} ink on ${name}`,
        measured: contrast(p[`${role}Ink`], p[key], r),
        floor: NAS_GATE_FLOORS.ink,
      });
    list.push({
      gate: 'contrast',
      pair: `${role}-content on ${role}`,
      measured: contrast(p[`${role}Content`], p[role], r),
      floor: NAS_GATE_FLOORS.fill,
    });
  }
  list.push({
    gate: 'contrast',
    pair: 'neutral-content on neutral',
    measured: contrast(p.neutralContent, p.neutral, r),
    floor: NAS_GATE_FLOORS.fill,
  });
  return rows(p, r, list);
}

/** Checks that brand colors don't look like status colors. */
export function gateSeparation(p: NasPalette, r: NasRendering): NasGateFinding[] {
  return rows(
    p,
    r,
    BRAND.flatMap((brand) =>
      STATUS.map((status) => ({
        gate: 'brand-apart' as const,
        pair: `${brand} apart from ${status}`,
        measured: deltaE(p[brand], p[status], r),
        floor: NAS_GATE_FLOORS.sep,
      })),
    ),
  );
}

/** Checks that primary is stronger than secondary. */
export function gateHierarchy(p: NasPalette): NasGateFinding[] {
  return rows(p, null, [{ gate: 'voice', pair: 'voice chroma above second', measured: p.primary[1] - p.secondary[1], floor: 1e-6 }]);
}

/** Checks that color-blind users can tell the status colors apart. */
export function gateColorBlind(p: NasPalette, r: NasRendering): NasGateFinding[] {
  const list: Row[] = [];
  for (const cvd of ['deutan', 'protan'] as const) {
    for (let i = 0; i < STATUS.length; i++) {
      for (let j = i + 1; j < STATUS.length; j++) {
        list.push({
          gate: 'status-apart',
          pair: `${STATUS[i]}/${STATUS[j]} under ${cvd}opia`,
          measured: deltaEUnder(cvd, p[STATUS[i]!], p[STATUS[j]!], r),
          floor: NAS_GATE_FLOORS.cvd,
        });
      }
    }
  }
  return rows(p, r, list);
}

/** Checks that the borders and shadows of a soft theme are visible. */
export function gateSoftEdges(p: NasPalette, r: NasRendering): NasGateFinding[] {
  if (!p.softEdge || !p.softHi || !p.softLo) return [];
  return rows(p, r, [
    {
      gate: 'soft-edge',
      pair: 'a control edge against base-100',
      measured: contrast(p.softEdge, p.base100, r),
      floor: NAS_GATE_FLOORS.edge,
    },
    {
      gate: 'soft-edge',
      pair: 'the raised highlight against the shadow',
      measured: contrast(p.softHi, p.softLo, r),
      floor: NAS_GATE_FLOORS.softPair,
    },
  ]);
}

/** Checks that the chart colors are easy to tell apart. */
export function gateDataViz(p: NasPalette, r: NasRendering): NasGateFinding[] {
  const list: Row[] = [];
  for (let i = 0; i < p.dv.length; i++) {
    for (let j = i + 1; j < p.dv.length; j++)
      list.push({
        gate: 'data-viz',
        pair: `dv-${i + 1}/dv-${j + 1} apart`,
        measured: deltaE(p.dv[i]!, p.dv[j]!, r),
        floor: NAS_GATE_FLOORS.dvPair,
      });
  }
  for (const cvd of ['deutan', 'protan'] as const) {
    for (let i = 0; i < 5; i++) {
      for (let j = i + 1; j < 5; j++) {
        list.push({
          gate: 'data-viz',
          pair: `dv-${i + 1}/dv-${j + 1} under ${cvd}opia`,
          measured: deltaEUnder(cvd, p.dv[i]!, p.dv[j]!, r),
          floor: NAS_GATE_FLOORS.dvCvd,
        });
      }
    }
  }
  p.dv.forEach((c, i) =>
    list.push({ gate: 'data-viz', pair: `dv-${i + 1} on base-100`, measured: contrast(c, p.base100, r), floor: NAS_GATE_FLOORS.dvMark }),
  );
  return rows(p, r, list);
}

/** Returns the colors by CSS variable. */
export function paletteTokens(p: NasPalette): Readonly<Record<string, NasOklch>> {
  const out: Record<string, NasOklch> = {
    '--color-base-100': p.base100,
    '--color-base-200': p.base200,
    '--color-base-300': p.base300,
    '--color-base-content': p.baseContent,
    '--color-neutral': p.neutral,
    '--color-neutral-content': p.neutralContent,
  };
  for (const role of ROLES) {
    out[`--color-${role}`] = p[role];
    out[`--color-${role}-content`] = p[`${role}Content`];
    out[`--ink-${role}`] = p[`${role}Ink`];
  }
  p.dv.forEach((c, i) => (out[`--color-dv-${i + 1}`] = c));
  if (p.softHi && p.softLo && p.softEdge)
    Object.assign(out, { '--nas-soft-hi': p.softHi, '--nas-soft-lo': p.softLo, '--nas-soft-edge': p.softEdge });
  return out;
}

/** The largest difference between two OKLCH colors' components, the hue taken round the circle. */
function largestDifference(a: NasOklch, b: NasOklch): number {
  const dh = Math.abs(((((a[2] - b[2]) % 360) + 540) % 360) - 180);
  return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), dh);
}

/** Agreeing at three decimals: within half of the third decimal's unit. */
const AGREE = 0.0005;

/** Checks that the stylesheet matches the theme. */
export function gateMirror(theme: NasThemeDefinition, css: string, schemes: readonly NasScheme[]): NasGateFinding[] {
  const out: NasGateFinding[] = [];
  const rules = parseRules(css);
  const finding = (scheme: NasScheme | null, pair: string, measured: number, floor: number, passed: boolean): NasGateFinding => ({
    gate: 'stylesheet',
    theme: theme.id,
    scheme,
    rendering: null,
    pair,
    measured,
    floor,
    passed,
  });
  const declared = (selector: string, media: string | null, prefix: string): Map<string, string> => {
    const merged = new Map<string, string>();
    for (const r of rules)
      if (r.media === media && r.selectors.includes(selector)) for (const [k, v] of r.decls) if (k.startsWith(prefix)) merged.set(k, v);
    return merged;
  };
  const compare = (scheme: NasScheme | null, where: string, got: Map<string, string>, wanted: Readonly<Record<string, number>>) => {
    for (const [name, value] of Object.entries(wanted)) {
      const raw = got.get(name);
      const num = raw === undefined ? Number.NaN : Number(raw);
      out.push(finding(scheme, `${name} in ${where}`, num, value, Math.abs(num - value) < 1e-9));
    }
    for (const [name, raw] of got)
      if (!(name in wanted))
        out.push(finding(scheme, `${name} in ${where}, which the engine does not declare`, Number(raw), Number.NaN, false));
  };

  const DARK = '(prefers-color-scheme: dark)';
  const anchorBlocks: [string, string | null, NasScheme][] = [
    ['[data-scheme="light"]', null, 'light'],
    [':root:not([data-scheme])', null, 'light'],
    ['[data-scheme="dark"]', null, 'dark'],
    [':root:not([data-scheme])', DARK, 'dark'],
    ['[data-scheme="darker"]', null, 'darker'],
  ];
  for (const [selector, media, scheme] of anchorBlocks) {
    const where = `the ${selector}${media ? ` ${media}` : ''} anchors`;
    const got = declared(selector, media, '--nas-sa-');
    // The one anchor that is a word: the `color-scheme` the composition gives an engine theme in this scheme.
    const word = got.get('--nas-sa-scheme');
    const wantedWord = scheme === 'light' ? 'light' : 'dark';
    got.delete('--nas-sa-scheme');
    out.push(
      finding(
        scheme,
        `--nas-sa-scheme in ${where} is ${word ?? 'unset'}, the engine's ${wantedWord}`,
        word === wantedWord ? 1 : 0,
        1,
        word === wantedWord,
      ),
    );
    compare(scheme, where, got, cssAnchors(scheme));
  }
  compare(null, `${theme.id}'s seed`, declared(`[data-theme="${theme.id}"]`, null, '--nas-t-'), themeSeeds(theme));

  const contexts: { scheme: NasScheme | null; os: 'light' | 'dark'; renders: NasScheme; where: string }[] = [
    ...schemes.map((scheme) => ({ scheme, os: 'light' as const, renders: scheme, where: `data-scheme="${scheme}"` })),
    // A page with no data-scheme draws the system's: measured where the theme renders it, since the page says its scheme elsewhere.
    ...(['light', 'dark'] as const)
      .filter((os) => themeModes(theme).includes(os))
      .map((os) => ({ scheme: null, os, renders: os, where: `no data-scheme, a ${os} system` })),
  ];
  for (const context of contexts) {
    const wanted = paletteTokens(derivePalette(theme, context.renders));
    let got: Readonly<Record<string, NasOklch>>;
    try {
      got = engineTokens(css, { theme: theme.id, scheme: context.scheme, os: context.os });
    } catch (error) {
      out.push(
        finding(context.renders, `the stylesheet does not compute (${(error as Error).message}), ${context.where}`, Number.NaN, 0, false),
      );
      continue;
    }
    for (const [name, color] of Object.entries(wanted)) {
      const computed = got[name];
      if (!computed) {
        out.push(finding(context.renders, `${name}: the stylesheet computes none, ${context.where}`, Number.NaN, 0, false));
        continue;
      }
      const diff = largestDifference(computed, color);
      out.push(
        finding(
          context.renders,
          `${name}: the stylesheet computes ${oklchCss(computed)}, the engine ${oklchCss(color)}, ${context.where}`,
          diff,
          AGREE,
          diff < AGREE,
        ),
      );
    }
  }
  return out;
}

/** Checks a theme and returns every measurement. */
export function measureGates(theme: NasThemeDefinition, options: NasGateOptions = {}): NasGateFinding[] {
  const schemes = (options.schemes ?? themeModes(theme)).filter((s) => themeModes(theme).includes(s));
  const renderings = options.renderings ?? NAS_RENDERINGS;
  const out: NasGateFinding[] = [];
  for (const scheme of schemes) {
    const p = derivePalette(theme, scheme);
    out.push(...gateHierarchy(p));
    for (const r of renderings)
      out.push(...gateContrast(p, r), ...gateSeparation(p, r), ...gateColorBlind(p, r), ...gateSoftEdges(p, r), ...gateDataViz(p, r));
  }
  if (options.css !== undefined) out.push(...gateMirror(theme, options.css, schemes));
  return out;
}

// The gates over a theme, as a host's CI runs them on its own theme: every measurement that fails its floor, empty when the theme
// passes. No test framework is in it; a spec or a script asserts the list is empty and prints what is not.
/** Checks a theme and returns the problems it finds. The list is empty if the theme passes. */
export function runGates(theme: NasThemeDefinition, options: NasGateOptions = {}): NasGateFinding[] {
  return measureGates(theme, options).filter((f) => !f.passed);
}
