import { contrastOfLinear, linearToOklab, mixInOklab, oklchToOklab, renderedLab, type NasRendering } from './color';
import { NAS_GATE_FLOORS, type NasOklch } from './schemes';

// The share of a role's own color in its ink, in percent, where no theme engine defines the ink: each ink is
// 25 % of the role in OKLab over `--color-base-content`. It is the smallest share, on a 5 % step, whose median
// ink over daisyUI's stock themes stands ΔE 0.08 (the separation floor) from its theme's body text: lower, and the ink stops
// reading as a color. A host sets `--nas-ink-share-{role}` for a role its theme needs darker; `checkPlainTheme` names them.
/** How much of a theme color its text version keeps by default, as a percentage. */
export const NAS_INK_SHARE = 25;

/** The colors that have a text version. */
export const NAS_INK_ROLES = ['primary', 'secondary', 'accent', 'info', 'success', 'warning', 'error'] as const;
export type NasInkRole = (typeof NAS_INK_ROLES)[number];

/** A color that is hard to read as text, and how to fix it. */
export interface NasPlainThemeFinding {
  readonly role: NasInkRole;
  /** The background where the color is hardest to read. */
  readonly ground: 'base-100' | 'base-200' | 'base-300';
  /** The contrast on that background. */
  readonly measured: number;
  readonly floor: number;
  /** The share of the color that was tested, as a percentage. */
  readonly share: number;
  /** The highest share that is easy to read on every background, or null if there isn't one. */
  readonly clearsAt: number | null;
}

/** The colors of a daisyUI theme. */
export type NasPlainThemeColors = Readonly<Record<string, NasOklch>>;

/** An OKLCH value as daisyUI writes it (`oklch(97.788% 0.004 56.375)`), or null for any other form. */
function parseOklch(value: string): NasOklch | null {
  const m = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?\s*(?:\/\s*[\d.]+%?\s*)?\)$/i.exec(value.trim());
  if (!m) return null;
  return [Number(m[1]) / (m[2] ? 100 : 1), Number(m[3]), Number(m[4])];
}

/** A hex color as a design system writes it (`#1f5fbf`, `#fff`), as OKLCH, or null for any other form. Its opacity, if it has one, is left out. */
function parseHex(value: string): NasOklch | null {
  const m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(value.trim());
  if (!m) return null;
  const digits = m[1]!.length <= 4 ? [...m[1]!].map((digit) => digit + digit).join('') : m[1]!;
  const linear = [0, 2, 4].map((at) => {
    const channel = Number.parseInt(digits.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const [L, a, b] = linearToOklab([linear[0]!, linear[1]!, linear[2]!]);
  return [L, Math.hypot(a, b), ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360];
}

/** Reads the colors from the CSS of a daisyUI theme, each written in `oklch()` or as a hex color. */
export function plainThemeColors(block: string): NasPlainThemeColors {
  const colors: Record<string, NasOklch> = {};
  for (const m of block.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/--color-([\w-]+)\s*:\s*([^;}]+)/g)) {
    const color = parseOklch(m[2]!) ?? parseHex(m[2]!);
    if (!color) throw new Error(`--color-${m[1]} is not an oklch() or a hex color: the runner reads a theme written in either`);
    colors[m[1]!] = color;
  }
  return colors;
}

const GROUNDS = ['base-100', 'base-200', 'base-300'] as const;

/** A role's ink at a share, measured on the three grounds: the worst ground and its contrast. */
function worstGround(colors: NasPlainThemeColors, role: NasInkRole, share: number, rendering: NasRendering) {
  const ink = renderedLab(mixInOklab(colors[role]!, colors['base-content']!, share / 100), rendering);
  let worst: { ground: (typeof GROUNDS)[number]; measured: number } | null = null;
  for (const ground of GROUNDS) {
    const measured = contrastOfLinear(ink, renderedLab(oklchToOklab(colors[ground]!), rendering));
    if (!worst || measured < worst.measured) worst = { ground, measured };
  }
  return worst!;
}

// The roles of a plain daisyUI theme whose ink, at the share, does not read 4.5:1 as text on each of its three grounds, as an sRGB
// screen shows it; each with the share that does, which the host sets as `--nas-ink-share-{role}`. Empty when every role reads.
// `block` is the theme's CSS (its `--color-*` declarations), or its colors by daisyUI's names.
/**
 * Finds the colors of a daisyUI theme that are hard to read as text, and tells you what to set `--nas-ink-share-{role}` to.
 * Returns an empty list if every color is easy to read.
 */
export function checkPlainTheme(block: string | NasPlainThemeColors, options: { readonly share?: number } = {}): NasPlainThemeFinding[] {
  const colors = typeof block === 'string' ? plainThemeColors(block) : block;
  for (const name of [...GROUNDS, 'base-content', ...NAS_INK_ROLES]) {
    if (!colors[name]) throw new Error(`the theme has no --color-${name}`);
  }
  const share = options.share ?? NAS_INK_SHARE;
  const findings: NasPlainThemeFinding[] = [];
  for (const role of NAS_INK_ROLES) {
    const worst = worstGround(colors, role, share, 'clip');
    if (worst.measured >= NAS_GATE_FLOORS.ink - 1e-9) continue;
    let clearsAt: number | null = null;
    for (let s = Math.floor(share); s >= 0; s--) {
      if (worstGround(colors, role, s, 'clip').measured >= NAS_GATE_FLOORS.ink - 1e-9) {
        clearsAt = s;
        break;
      }
    }
    findings.push({ role, ground: worst.ground, measured: worst.measured, floor: NAS_GATE_FLOORS.ink, share, clearsAt });
  }
  return findings;
}
