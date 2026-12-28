import {
  NAS_CONTENT_DARK,
  NAS_CONTENT_LIGHT,
  NAS_DATA_VIZ,
  NAS_DATA_VIZ_BANDS,
  NAS_DATA_VIZ_SOFT_BANDS,
  NAS_SCHEME_ANCHORS,
  NAS_SOFT_LADDER,
  type NasOklch,
  type NasScheme,
  type NasStatusRole,
} from './schemes';
import { effectiveScheme, type NasEngineThemeId, type NasHueSeed, type NasRoleSeed, type NasThemeDefinition } from './theme';

/** The colors of a theme in one mode. */
export interface NasPalette {
  readonly theme: NasEngineThemeId;
  readonly scheme: NasScheme;
  readonly base100: NasOklch;
  readonly base200: NasOklch;
  readonly base300: NasOklch;
  readonly baseContent: NasOklch;
  readonly neutral: NasOklch;
  readonly neutralContent: NasOklch;
  readonly primary: NasOklch;
  readonly primaryContent: NasOklch;
  readonly primaryInk: NasOklch;
  readonly secondary: NasOklch;
  readonly secondaryContent: NasOklch;
  readonly secondaryInk: NasOklch;
  readonly accent: NasOklch;
  readonly accentContent: NasOklch;
  readonly accentInk: NasOklch;
  readonly info: NasOklch;
  readonly infoContent: NasOklch;
  readonly infoInk: NasOklch;
  readonly success: NasOklch;
  readonly successContent: NasOklch;
  readonly successInk: NasOklch;
  readonly warning: NasOklch;
  readonly warningContent: NasOklch;
  readonly warningInk: NasOklch;
  readonly error: NasOklch;
  readonly errorContent: NasOklch;
  readonly errorInk: NasOklch;
  /** The eight chart colors. */
  readonly dv: readonly NasOklch[];
  /** The highlight, shadow and border color of a soft theme. */
  readonly softHi?: NasOklch;
  readonly softLo?: NasOklch;
  readonly softEdge?: NasOklch;
}

const norm = (h: number): number => ((h % 360) + 360) % 360;
const hueGap = (a: number, b: number): number => {
  const d = Math.abs(norm(a) - norm(b));
  return d > 180 ? 360 - d : d;
};
const round1 = (v: number): number => Math.round(v * 10) / 10;

// Slots 4 to 8's hues: the five Okabe and Ito hues farthest from the brand hues, in hue order, each turned toward the ground the
// shorter way round by at most `NAS_DATA_VIZ.harmonize` degrees. A hue exactly opposite the ground has no shorter way, and turns
// down.
/** Returns the hues of chart colors 4 to 8. */
export function dataVizHues(theme: NasThemeDefinition): number[] {
  const brand = [theme.voice.h, theme.second.h, theme.spark.h];
  return NAS_DATA_VIZ.okabeIto
    .map((h) => ({ h, gap: Math.min(...brand.map((b) => hueGap(b, h))) }))
    .sort((a, b) => b.gap - a.gap)
    .slice(0, 5)
    .sort((a, b) => a.h - b.h)
    .map(({ h }) => {
      const toward = ((theme.ground.h - h + 540) % 360) - 180;
      return round1(norm(h + Math.sign(toward) * Math.min(NAS_DATA_VIZ.harmonize, Math.abs(toward))));
    });
}

/** Returns the CSS variables that `engine.css` sets for a mode. */
export function cssAnchors(scheme: NasScheme): Readonly<Record<string, number>> {
  const s = NAS_SCHEME_ANCHORS[scheme];
  const band = NAS_DATA_VIZ_BANDS[scheme];
  const light = scheme === 'light';
  const anchors: Record<string, number> = {
    '--nas-sa-b1': s.b1,
    '--nas-sa-b2': s.b2,
    '--nas-sa-b3': s.b3,
    '--nas-sa-bc': s.bc,
    '--nas-sa-fill': s.fillL,
    '--nas-sa-info': s.statusL.info,
    '--nas-sa-success': s.statusL.success,
    '--nas-sa-warning': s.statusL.warning,
    '--nas-sa-error': s.statusL.error,
    '--nas-sa-cmul': s.cmul,
    '--nas-sa-gmul': s.gmul,
    '--nas-sa-ink': s.inkL,
    '--nas-sa-n': s.n,
    '--nas-sa-nc': s.nc,
    // A role's lightness offset applies in full in Light and at half otherwise; a brand role's content side, in Light only.
    '--nas-sa-dl': light ? 1 : 0.5,
    '--nas-sa-on': light ? 1 : 0,
    '--nas-sa-dv-lo': band.lo,
    '--nas-sa-dv-hi': band.hi,
    '--nas-sa-dv-c': NAS_DATA_VIZ.chroma,
    '--nas-sa-dv-cmin': NAS_DATA_VIZ.minChroma,
  };
  if (scheme !== 'darker') {
    const soft = NAS_SOFT_LADDER[scheme];
    const softBand = NAS_DATA_VIZ_SOFT_BANDS[scheme];
    Object.assign(anchors, {
      '--nas-sa-soft-b1': soft.b1,
      '--nas-sa-soft-b2': soft.b2,
      '--nas-sa-soft-b3': soft.b3,
      '--nas-sa-soft-bc': soft.bc,
      '--nas-sa-soft-ink': soft.inkL,
      '--nas-sa-soft-dv-lo': softBand.lo,
      '--nas-sa-soft-dv-hi': softBand.hi,
      '--nas-sa-soft-hi': soft.hiL,
      '--nas-sa-soft-lo': soft.loL,
      '--nas-sa-soft-edge': soft.edgeL,
    });
  }
  return anchors;
}

/** The anchors a theme reads in a scheme: the scheme's, with the soft ladder's in their place for a soft theme. */
function anchorsFor(scheme: NasScheme, soft: boolean) {
  const s = NAS_SCHEME_ANCHORS[scheme];
  const ladder = soft && scheme !== 'darker' ? NAS_SOFT_LADDER[scheme] : null;
  const band = ladder ? NAS_DATA_VIZ_SOFT_BANDS[scheme as 'light' | 'dark'] : NAS_DATA_VIZ_BANDS[scheme];
  const light = scheme === 'light';
  return {
    b1: ladder?.b1 ?? s.b1,
    b2: ladder?.b2 ?? s.b2,
    b3: ladder?.b3 ?? s.b3,
    bc: ladder?.bc ?? s.bc,
    inkL: ladder?.inkL ?? s.inkL,
    fillL: s.fillL,
    statusL: s.statusL,
    cmul: s.cmul,
    gmul: s.gmul,
    n: s.n,
    nc: s.nc,
    dl: light ? 1 : 0.5,
    on: light ? 1 : 0,
    dvLo: band.lo,
    dvHi: band.hi,
    ladder,
  };
}

/** A content side's color for a fill of hue `h`: `on` 1 is light content, 0 dark. */
const contentOf = (on: number, h: number): NasOklch => [
  NAS_CONTENT_DARK.l + (NAS_CONTENT_LIGHT.l - NAS_CONTENT_DARK.l) * on,
  NAS_CONTENT_DARK.c - (NAS_CONTENT_DARK.c - NAS_CONTENT_LIGHT.c) * on,
  h,
];

// What `styles/engine.css` computes for a theme in a scheme (a scheme the theme lacks renders as `effectiveScheme` says): every
// color as an unfitted OKLCH triple. A screen maps each one; the gates measure it as an sRGB screen clips it and as a
// wide-gamut screen shows it.
/** Returns every color of a theme in one mode. */
export function derivePalette(theme: NasThemeDefinition, scheme: NasScheme): NasPalette {
  const mode = effectiveScheme(theme, scheme);
  const a = anchorsFor(mode, !!theme.soft);
  const gc = theme.ground.c * a.gmul;
  const gh = theme.ground.h;
  const fill = (r: NasRoleSeed): NasOklch => [Math.min(0.92, a.fillL + (r.dl ?? 0) * a.dl), r.c * a.cmul, r.h];
  const ink = (r: NasHueSeed): NasOklch => [a.inkL, Math.min(r.c * a.cmul, 0.16), r.h];
  const brandOn = (r: NasRoleSeed): number => (r.on === 'dark' ? 0 : 1) * a.on;
  const status = (k: NasStatusRole): NasOklch => [a.statusL[k], theme.status[k].c * a.cmul, theme.status[k].h];
  const statusOn: Record<NasStatusRole, number> = { info: a.on, success: 0, warning: 0, error: a.on };
  const dvL = (i: number): number => a.dvLo + ((a.dvHi - a.dvLo) * theme.ranks[i]!) / 4;
  const brandDvC = (c: number): number => Math.max(c * a.cmul, NAS_DATA_VIZ.minChroma);
  const dv: NasOklch[] = [
    [dvL(0), brandDvC(theme.voice.c), theme.voice.h],
    [dvL(1), brandDvC(theme.voice.c), theme.second.h],
    [dvL(2), brandDvC(theme.spark.c), theme.spark.h],
    ...dataVizHues(theme).map((h, i): NasOklch => [dvL(3 + i), NAS_DATA_VIZ.chroma * a.cmul, h]),
  ];
  return {
    theme: theme.id,
    scheme: mode,
    base100: [a.b1, gc, gh],
    base200: [a.b2, gc, gh],
    base300: [a.b3, gc, gh],
    baseContent: [a.bc, Math.min(gc * 1.4, 0.03), gh],
    neutral: [a.n, 0.016, gh],
    neutralContent: [a.nc, 0.01, gh],
    primary: fill(theme.voice),
    primaryContent: contentOf(brandOn(theme.voice), theme.voice.h),
    primaryInk: ink(theme.voice),
    secondary: fill(theme.second),
    secondaryContent: contentOf(brandOn(theme.second), theme.second.h),
    secondaryInk: ink(theme.second),
    accent: fill(theme.spark),
    accentContent: contentOf(brandOn(theme.spark), theme.spark.h),
    accentInk: ink(theme.spark),
    info: status('info'),
    infoContent: contentOf(statusOn.info, theme.status.info.h),
    infoInk: ink(theme.status.info),
    success: status('success'),
    successContent: contentOf(statusOn.success, theme.status.success.h),
    successInk: ink(theme.status.success),
    warning: status('warning'),
    warningContent: contentOf(statusOn.warning, theme.status.warning.h),
    warningInk: ink(theme.status.warning),
    error: status('error'),
    errorContent: contentOf(statusOn.error, theme.status.error.h),
    errorInk: ink(theme.status.error),
    dv,
    ...(a.ladder
      ? {
          softHi: [a.ladder.hiL, gc, gh] as NasOklch,
          softLo: [a.ladder.loL, gc, gh] as NasOklch,
          softEdge: [a.ladder.edgeL, gc, gh] as NasOklch,
        }
      : {}),
  };
}

/** Turns a color into CSS, such as `oklch(0.53 0.13 50)`. */
export function oklchCss([l, c, h]: NasOklch): string {
  const r = (v: number, d: number) => Number(v.toFixed(d));
  return `oklch(${r(l, 4)} ${r(c, 4)} ${r(norm(h), 2)})`;
}
