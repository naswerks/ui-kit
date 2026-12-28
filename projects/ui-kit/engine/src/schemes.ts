/** The modes of a theme: `light`, `dark` and `darker`. */
export type NasScheme = 'light' | 'dark' | 'darker';
export const NAS_SCHEMES: readonly NasScheme[] = ['light', 'dark', 'darker'];
export const NAS_SCHEME_NAMES: Readonly<Record<NasScheme, string>> = { light: 'Light', dark: 'Dark', darker: 'Darker' };

/** A color as `[lightness, chroma, hue]`. */
export type NasOklch = readonly [number, number, number];

/** The status colors. */
export type NasStatusRole = 'info' | 'success' | 'warning' | 'error';
/** The brand colors: `voice` is primary, `second` is secondary and `spark` is accent. */
export type NasBrandRole = 'voice' | 'second' | 'spark';

/** The values that every theme shares in one mode. */
export interface NasSchemeAnchors {
  /** The lightness of base-100, base-200 and base-300. */
  readonly b1: number;
  readonly b2: number;
  readonly b3: number;
  /** The lightness of body text. */
  readonly bc: number;
  /** The lightness of the brand colors. */
  readonly fillL: number;
  /** The lightness of each status color. */
  readonly statusL: Readonly<Record<NasStatusRole, number>>;
  /** How much stronger or weaker the brand colors are in this mode. */
  readonly cmul: number;
  /** How much stronger or weaker the background color is in this mode. */
  readonly gmul: number;
  /** The lightness of colored text. */
  readonly inkL: number;
  /** The lightness of neutral and the text on it. */
  readonly n: number;
  readonly nc: number;
}

/** The values that every theme shares, for Light, Dark and Darker. */
export const NAS_SCHEME_ANCHORS: Readonly<Record<NasScheme, NasSchemeAnchors>> = {
  light: {
    b1: 0.988,
    b2: 0.967,
    b3: 0.934,
    bc: 0.255,
    fillL: 0.53,
    statusL: { info: 0.53, success: 0.72, warning: 0.8, error: 0.52 },
    cmul: 1,
    gmul: 1,
    inkL: 0.47,
    n: 0.3,
    nc: 0.965,
  },
  dark: {
    b1: 0.292,
    b2: 0.262,
    b3: 0.232,
    bc: 0.935,
    fillL: 0.72,
    statusL: { info: 0.74, success: 0.79, warning: 0.87, error: 0.64 },
    cmul: 0.86,
    gmul: 1.25,
    inkL: 0.8,
    n: 0.4,
    nc: 0.95,
  },
  darker: {
    b1: 0.222,
    b2: 0.198,
    b3: 0.172,
    bc: 0.925,
    fillL: 0.7,
    statusL: { info: 0.72, success: 0.8, warning: 0.84, error: 0.65 },
    cmul: 0.8,
    gmul: 1.1,
    inkL: 0.8,
    n: 0.33,
    nc: 0.94,
  },
};

/** The values for a soft theme in one mode. */
export interface NasSoftLadder {
  readonly b1: number;
  readonly b2: number;
  readonly b3: number;
  readonly bc: number;
  readonly inkL: number;
  /** The lightness of the border, highlight and shadow. */
  readonly edgeL: number;
  readonly hiL: number;
  readonly loL: number;
}

/** The values for soft themes. They only have Light and Dark. */
export const NAS_SOFT_LADDER: Readonly<Record<'light' | 'dark', NasSoftLadder>> = {
  light: { b1: 0.905, b2: 0.89, b3: 0.905, bc: 0.24, inkL: 0.44, edgeL: 0.58, hiL: 0.985, loL: 0.79 },
  dark: { b1: 0.315, b2: 0.295, b3: 0.315, bc: 0.94, inkL: 0.82, edgeL: 0.61, hiL: 0.385, loL: 0.215 },
};

/** The minimum for every check. */
export const NAS_GATE_FLOORS = {
  /** Body text on each base. */
  body: 4.5,
  /** Colored text on each base. */
  ink: 4.5,
  /** Text on a colored background. */
  fill: 4.5,
  /** How different brand colors are from status colors (OKLab ΔE). */
  sep: 0.08,
  /** How different the four status colors are for color-blind users (OKLab ΔE). */
  cvd: 0.05,
  /** The border of a soft theme on base-100. */
  edge: 3,
  /** The highlight of a soft theme next to its shadow. */
  softPair: 1.6,
  /** How different the eight chart colors are (OKLab ΔE). */
  dvPair: 0.08,
  /** How different the first five chart colors are for color-blind users (OKLab ΔE). */
  dvCvd: 0.04,
  /** Each chart color on base-100. */
  dvMark: 3,
} as const;

/** The text color on a colored background: light or dark. */
export const NAS_CONTENT_LIGHT = { l: 0.985, c: 0.012 } as const;
export const NAS_CONTENT_DARK = { l: 0.215, c: 0.03 } as const;

// The data-viz set: eight categorical colors per theme and scheme, for marks, never text. Slots 1 to 3 take the voice's, the
// second's and the spark's hues; slots 4 to 8 the five Okabe and Ito hues farthest from them, each turned toward the ground by
// at most `harmonize` degrees. Lightness separates them: a band per scheme and a rank per slot.
/** The values used to create the chart colors. */
export const NAS_DATA_VIZ = {
  /** The hues of seven colors chosen to be easy to tell apart, also for color-blind users (Okabe and Ito), in degrees. */
  okabeIto: [76.8, 236.2, 165.5, 105.0, 244.1, 47.5, 346.3],
  /** How far a hue may turn toward the theme's background, in degrees. */
  harmonize: 10,
  /** How strong chart colors 4 to 8 are, before the mode changes it. */
  chroma: 0.13,
  /** The weakest chart colors 1 to 3 can be. */
  minChroma: 0.09,
} as const;

/** The lightest and darkest chart color for each mode. */
export const NAS_DATA_VIZ_BANDS: Readonly<Record<NasScheme, { readonly lo: number; readonly hi: number }>> = {
  light: { lo: 0.36, hi: 0.62 },
  dark: { lo: 0.6, hi: 0.9 },
  darker: { lo: 0.56, hi: 0.88 },
};

/** The lightest and darkest chart color for soft themes. */
export const NAS_DATA_VIZ_SOFT_BANDS: Readonly<Record<'light' | 'dark', { readonly lo: number; readonly hi: number }>> = {
  light: { lo: 0.34, hi: 0.58 },
  dark: { lo: 0.62, hi: 0.9 },
};
