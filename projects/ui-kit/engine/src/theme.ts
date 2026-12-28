import { NAS_SCHEMES, type NasScheme, type NasStatusRole } from './schemes';

/** The ID of a theme made with the theme engine. It starts with `nas-`. */
export type NasEngineThemeId = `nas-${string}`;

/** A theme's ID, or the name of a daisyUI theme. */
export type NasThemeId = NasEngineThemeId | (string & {});

/** Whether an ID belongs to a theme made with the theme engine. */
export function isEngineTheme(id: string | null | undefined): id is NasEngineThemeId {
  return typeof id === 'string' && id.startsWith('nas-');
}

/** A color as a hue (`h`, in degrees) and a strength (`c`). */
export interface NasHueSeed {
  readonly h: number;
  readonly c: number;
}

// A brand role: its hue and chroma, an optional lightness offset (`dl`, in full in Light and at half in Dark and Darker), and its
// content side in Light: light content on its fill, unless `on` is `'dark'`. In Dark and Darker every fill takes dark content.
/** A brand color. Use `dl` to make it lighter or darker, and `on: 'dark'` for dark text on it in Light mode. */
export interface NasRoleSeed extends NasHueSeed {
  readonly dl?: number;
  readonly on?: 'dark';
}

// A theme, written once as roles: a ground (the surfaces and body text), a voice (`primary`), a second (`secondary`), a spark
// (`accent`) and the four statuses, with its data-viz ranks. The engine derives Light, Dark and Darker, every daisyUI color,
// the seven inks and the data-viz set from it. A host passes it to `provideThemes`, and writes its CSS seed with `themeSeedCss`.
/** A theme: a few colors that the theme engine turns into a full daisyUI theme. */
export interface NasThemeDefinition {
  /** The theme's ID, starting with `nas-`. */
  readonly id: NasEngineThemeId;
  /** The name in the theme menu. */
  readonly name: string;
  /** A short description for the theme menu. */
  readonly tag?: string;
  /** A note about how the colors relate. */
  readonly harmony?: string;
  /** A note about where the colors come from. */
  readonly story?: string;
  /** The modes the theme has. The default is all three, or Light and Dark for a `soft` theme. */
  readonly modes?: readonly NasScheme[];
  /** Gives cards the page's color and a soft shadow. Light and Dark only. */
  readonly soft?: boolean;
  readonly ground: NasHueSeed;
  readonly voice: NasRoleSeed;
  readonly second: NasRoleSeed;
  readonly spark: NasRoleSeed;
  readonly status: Readonly<Record<NasStatusRole, NasHueSeed>>;
  /** The lightness of each of the eight chart colors, from 0 to 4. `rankDataViz` finds these for you. */
  readonly ranks: readonly number[];
}

/** Returns the modes a theme has. */
export function themeModes(theme: NasThemeDefinition): readonly NasScheme[] {
  return theme.modes ?? (theme.soft ? ['light', 'dark'] : NAS_SCHEMES);
}

/** Returns the mode a theme shows. If it doesn't have the one you ask for, that's Dark or the first one it has. */
export function effectiveScheme(theme: NasThemeDefinition, scheme: NasScheme): NasScheme {
  const modes = themeModes(theme);
  return [scheme, 'dark' as const].find((s) => modes.includes(s)) ?? modes[0] ?? 'dark';
}
