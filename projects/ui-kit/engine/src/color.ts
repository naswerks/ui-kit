import type { NasOklch } from './schemes';

/**
 * The color measures the gates use, as a screen shows a color: OKLCH to OKLab to linear sRGB (Björn Ottosson's matrices), WCAG
 * 2 contrast on relative luminance, OKLab ΔE, and color-vision deficiency by Machado, Oliveira and Fernandes (2009) at severity 1.
 */

/** A color with three channels, in linear sRGB or OKLab. */
export type NasTriple = readonly [number, number, number];

/** The type of screen: `clip` for normal screens and `wide` for screens with more colors. */
export type NasRendering = 'clip' | 'wide';
export const NAS_RENDERINGS: readonly NasRendering[] = ['clip', 'wide'];

const D = Math.PI / 180;

/** Converts a color to OKLab. */
export function oklchToOklab([L, C, H]: NasOklch): NasTriple {
  return [L, C * Math.cos(H * D), C * Math.sin(H * D)];
}

/** An OKLab color as linear sRGB, unclipped. */
export function oklabToLinear([L, a, b]: NasTriple): NasTriple {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** Linear sRGB as OKLab. */
export function linearToOklab([r, g, b]: NasTriple): NasTriple {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Returns the color as a screen shows it, in linear sRGB. */
export function rendered(color: NasOklch, rendering: NasRendering): NasTriple {
  return renderedLab(oklchToOklab(color), rendering);
}

/** The linear sRGB a screen shows for an OKLab color. */
export function renderedLab(lab: NasTriple, rendering: NasRendering): NasTriple {
  const lin = oklabToLinear(lab);
  return rendering === 'clip' ? [clamp01(lin[0]), clamp01(lin[1]), clamp01(lin[2])] : lin;
}

const luminance = ([r, g, b]: NasTriple): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** WCAG 2 contrast of two linear sRGB colors. */
export function contrastOfLinear(x: NasTriple, y: NasTriple): number {
  const a = luminance(x);
  const b = luminance(y);
  const [hi, lo] = a >= b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/** Returns the WCAG contrast between two colors. */
export function contrast(a: NasOklch, b: NasOklch, rendering: NasRendering): number {
  return contrastOfLinear(rendered(a, rendering), rendered(b, rendering));
}

const distance = (p: NasTriple, q: NasTriple): number => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

/** Returns how different two colors look (ΔE in OKLab). */
export function deltaE(a: NasOklch, b: NasOklch, rendering: NasRendering): number {
  return distance(linearToOklab(rendered(a, rendering)), linearToOklab(rendered(b, rendering)));
}

// From "A Physiologically-based Model for Simulation of Color Vision Deficiency" (Machado, Oliveira and Fernandes, 2009), at full severity.
/** The numbers used to work out how a color looks to someone who is color-blind. */
export const NAS_CVD: Readonly<Record<'protan' | 'deutan', readonly NasTriple[]>> = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
};

const simulate = (m: readonly NasTriple[], rgb: NasTriple): NasTriple => {
  const c: NasTriple = [clamp01(rgb[0]), clamp01(rgb[1]), clamp01(rgb[2])];
  const row = (i: number) => clamp01(m[i]![0] * c[0] + m[i]![1] * c[1] + m[i]![2] * c[2]);
  return [row(0), row(1), row(2)];
};

/** Returns how different two colors look to a color-blind user. */
export function deltaEUnder(cvd: keyof typeof NAS_CVD, a: NasOklch, b: NasOklch, rendering: NasRendering): number {
  return distance(
    linearToOklab(simulate(NAS_CVD[cvd], rendered(a, rendering))),
    linearToOklab(simulate(NAS_CVD[cvd], rendered(b, rendering))),
  );
}

/** Mixes two colors, like CSS `color-mix(in oklab, …)`. `share` is how much of the first color to use, from 0 to 1. */
export function mixInOklab(a: NasOklch, b: NasOklch, share: number): NasTriple {
  const p = oklchToOklab(a);
  const q = oklchToOklab(b);
  return [p[0] * share + q[0] * (1 - share), p[1] * share + q[1] * (1 - share), p[2] * share + q[2] * (1 - share)];
}
