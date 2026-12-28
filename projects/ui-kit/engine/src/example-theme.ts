import type { NasThemeDefinition } from './theme';

// The kit's one example theme, opt-in: a teal voice on a cool gray ground, a quiet violet for the figures, and a magenta spark
// from the far side of the wheel, kept small. It passes every gate in Light, Dark and Darker, as an sRGB screen clips it and as a
// wide-gamut screen shows it. A host passes it to `provideThemes` and imports `@naswerks/ui-kit/styles/example-theme.css`, its
// seed; no other sheet carries it.
/** A sample theme. Its CSS is `@naswerks/ui-kit/styles/example-theme.css`. */
export const NAS_EXAMPLE_THEME: NasThemeDefinition = {
  id: 'nas-example',
  name: 'Example',
  tag: 'teal and magenta',
  harmony: 'a teal voice, a quiet violet second, a magenta spark',
  story: 'A cool gray ground, a teal voice of its own family, a quiet violet for the figures and one magenta spark.',
  ground: { h: 200, c: 0.014 },
  voice: { h: 185, c: 0.12 },
  second: { h: 310, c: 0.07 },
  spark: { h: 340, c: 0.17 },
  status: { error: { h: 20, c: 0.19 }, warning: { h: 72, c: 0.16 }, success: { h: 158, c: 0.14 }, info: { h: 250, c: 0.12 } },
  ranks: [0, 2, 4, 1, 3, 1, 1, 3],
};
