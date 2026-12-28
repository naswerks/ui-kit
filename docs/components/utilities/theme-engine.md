---
title: 'Theme engine'
description: 'Functions for generating, checking and measuring themes.'
order: 2
keywords:
  - 'theme definition'
  - 'seed'
  - 'css variables'
  - 'scheme'
  - 'example theme'
  - 'gates'
  - 'contrast'
  - 'color blindness'
  - 'wcag'
  - 'ci'
  - 'daisyui'
  - 'plain theme'
  - 'ink'
  - 'share'
  - 'data viz'
  - 'chart colors'
  - 'categorical palette'
  - 'okabe ito'
  - 'ranks'
  - 'oklch'
  - 'oklab'
  - 'palette'
  - 'delta e'
  - 'color-mix'
  - 'themeseedcss'
  - 'rungates'
  - 'checkplaintheme'
  - 'rankdataviz'
  - 'theme engine functions'
api:
  - 'themeSeedCss'
  - 'themeSeeds'
  - 'NasThemeDefinition'
  - 'NasHueSeed'
  - 'NasRoleSeed'
  - 'NasThemeId'
  - 'NasEngineThemeId'
  - 'isEngineTheme'
  - 'themeModes'
  - 'effectiveScheme'
  - 'NAS_EXAMPLE_THEME'
  - 'NasScheme'
  - 'NAS_SCHEMES'
  - 'NAS_SCHEME_NAMES'
  - 'NasStatusRole'
  - 'NasBrandRole'
  - 'NasOklch'
  - 'runGates'
  - 'measureGates'
  - 'gateContrast'
  - 'gateSeparation'
  - 'gateHierarchy'
  - 'gateColorBlind'
  - 'gateMirror'
  - 'gateSoftEdges'
  - 'gateDataViz'
  - 'paletteTokens'
  - 'NasGateFinding'
  - 'NasGateOptions'
  - 'NAS_GATE_FLOORS'
  - 'NAS_RENDERINGS'
  - 'NasRendering'
  - 'NAS_CVD'
  - 'checkPlainTheme'
  - 'plainThemeColors'
  - 'NAS_INK_SHARE'
  - 'NAS_INK_ROLES'
  - 'NasInkRole'
  - 'NasPlainThemeColors'
  - 'NasPlainThemeFinding'
  - 'rankDataViz'
  - 'NasDataVizRanks'
  - 'dataVizHues'
  - 'NAS_DATA_VIZ'
  - 'NAS_DATA_VIZ_BANDS'
  - 'NAS_DATA_VIZ_SOFT_BANDS'
  - 'derivePalette'
  - 'NasPalette'
  - 'cssAnchors'
  - 'oklchCss'
  - 'NAS_SCHEME_ANCHORS'
  - 'NasSchemeAnchors'
  - 'NAS_SOFT_LADDER'
  - 'NasSoftLadder'
  - 'NAS_CONTENT_LIGHT'
  - 'NAS_CONTENT_DARK'
  - 'engineTokens'
  - 'engineColorScheme'
  - 'NasTokenContext'
  - 'NAS_COMPOSED_TOKENS'
  - 'NAS_SOFT_TOKENS'
  - 'contrast'
  - 'deltaE'
  - 'deltaEUnder'
  - 'mixInOklab'
  - 'oklchToOklab'
  - 'rendered'
  - 'NasTriple'
kind: 'api'
since: '0.1.0'
---

## themeSeedCss

Generates the CSS for a theme.

[Themes](../../guide/customize/themes.md) explains how to create a theme and where to put this CSS. Import it from `@naswerks/ui-kit/engine`.

`themeSeedCss(theme)` returns a block of CSS to save in your stylesheet. `themeSeeds(theme)` returns the same values as an object.

```ts
import { NAS_EXAMPLE_THEME, themeSeedCss } from '@naswerks/ui-kit/engine';

themeSeedCss(NAS_EXAMPLE_THEME);
// [data-theme="nas-example"] {
//   --nas-t-ground-h: 200;
//   --nas-t-ground-c: 0.014;
//   …
// }
```

`NAS_EXAMPLE_THEME` is a sample theme to try. Its CSS is in `styles/example-theme.css`.

### Check which modes a theme has

<!-- code
import type { NasThemeDefinition } from '@naswerks/ui-kit/engine';
declare const softTheme: NasThemeDefinition;
-->

```ts
import { effectiveScheme, isEngineTheme, NAS_EXAMPLE_THEME, themeModes } from '@naswerks/ui-kit/engine';

isEngineTheme('nas-example'); // true; false for 'cupcake' and for null
themeModes(NAS_EXAMPLE_THEME); // ['light', 'dark', 'darker']; ['light', 'dark'] for a soft theme with no modes
effectiveScheme(softTheme, 'darker'); // 'dark': a scheme the theme lacks renders as Dark
```

## runGates

Checks a theme for contrast and colors that look too similar.

[Theme checks](../../guide/customize/themes.md#theme-checks) explains each check and has a test you can copy. Import it from `@naswerks/ui-kit/engine`.

`runGates(theme, options)` returns the problems it finds, or an empty list. `measureGates` returns every measurement.

```ts
import { readFileSync } from 'node:fs';
import { measureGates, NAS_EXAMPLE_THEME, runGates } from '@naswerks/ui-kit/engine';

const css = readFileSync('engine.css', 'utf8') + readFileSync('example-theme.css', 'utf8');
runGates(NAS_EXAMPLE_THEME, { css }); // []
measureGates(NAS_EXAMPLE_THEME, { schemes: ['dark'], renderings: ['clip'] }).length;
```

### Run one check

Each check is also a function of its own. Most of them take a palette from [`derivePalette`](#theme-engine-functions) and the type of screen, `'clip'`
or `'wide'`:

```ts
import { derivePalette, gateContrast, NAS_EXAMPLE_THEME } from '@naswerks/ui-kit/engine';

const failing = gateContrast(derivePalette(NAS_EXAMPLE_THEME, 'darker'), 'wide').filter((f) => !f.passed);
```

| Function         | What it checks                                   |
| ---------------- | ------------------------------------------------ |
| `gateContrast`   | Text is easy to read.                            |
| `gateSeparation` | Brand colors don't look like status colors.      |
| `gateHierarchy`  | Primary is stronger than secondary.              |
| `gateColorBlind` | Status colors work for color-blind users.        |
| `gateSoftEdges`  | Borders and shadows of a soft theme are visible. |
| `gateDataViz`    | Chart colors are easy to tell apart.             |
| `gateMirror`     | The stylesheet matches the theme.                |

`NAS_GATE_FLOORS` has the minimum for each check. `paletteTokens(palette)` returns the colors by CSS variable.

`NAS_CVD` holds the numbers that `gateColorBlind` uses to work out how a color looks to someone who is color-blind. You only need it to
write a check of your own.

## checkPlainTheme

Finds colors in a daisyUI theme that are hard to read as text.

Import it from `@naswerks/ui-kit/engine`. It doesn't use Angular, so it also runs in a script.
[daisyUI themes](../../guide/customize/themes.md#daisyui-themes) explains what to do with the result.

Pass the CSS of your theme, with its colors in `oklch()` or as hex colors, or an object with the colors.

```ts
import { readFileSync } from 'node:fs';
import { checkPlainTheme, plainThemeColors } from '@naswerks/ui-kit/engine';

const block = readFileSync('src/theme.css', 'utf8');
checkPlainTheme(block); // at NAS_INK_SHARE, 25 %
checkPlainTheme(block, { share: 21 }); // at a share of the host's own
plainThemeColors(block)['base-content']; // [L, C, H]
```

It returns an empty list if everything is easy to read. Otherwise you get a result for each color with a contrast below 4.5:1:

| Property   | What it is                                                            |
| ---------- | --------------------------------------------------------------------- |
| `role`     | The color, such as `warning`.                                         |
| `ground`   | The background where it's hardest to read.                            |
| `measured` | The contrast there.                                                   |
| `floor`    | The minimum contrast.                                                 |
| `share`    | The share of the color that was tested, as a percentage.              |
| `clearsAt` | The highest share that is easy to read, or `null` if there isn't one. |

## rankDataViz

Picks the lightness of each chart color, so they're easy to tell apart.

Run it once when you create a theme, and copy the result into the theme's `ranks`. Import it from `@naswerks/ui-kit/engine`.

```ts
import { dataVizHues, NAS_EXAMPLE_THEME, rankDataViz } from '@naswerks/ui-kit/engine';

rankDataViz(NAS_EXAMPLE_THEME).ranks; // [0, 2, 4, 1, 3, 1, 1, 3]
dataVizHues(NAS_EXAMPLE_THEME); // [57.5, 86.8, 115, 226.2, 234.1]
```

`ranks` has a number from 0 (darkest) to 4 (lightest) for each of the eight colors. If `ratio` is 1 or more, the colors pass the
`data-viz` [theme check](../../guide/customize/themes.md#theme-checks). `dataVizHues` returns the hues of colors 4 to 8.

The first three chart colors come from your theme. The others are based on the Okabe-Ito palette, which was made for color-blind people.
`NAS_DATA_VIZ`, `NAS_DATA_VIZ_BANDS` and `NAS_DATA_VIZ_SOFT_BANDS` have the values it uses.

## Theme engine functions

Functions for building your own theme tools.

Most apps don't need these. To create a theme, see [Themes](../../guide/customize/themes.md). To check one, use [`runGates`](#rungates).
Import them from `@naswerks/ui-kit/engine`. They don't use Angular. They're
still `experimental`, so they may change, and so is [`rankDataViz`](#rankdataviz).

### Get the colors of a theme

`derivePalette(theme, scheme)` returns every color of a theme in one mode, including text and chart colors. `oklchCss(color)` turns a color into
CSS.

```ts
import { derivePalette, NAS_EXAMPLE_THEME, oklchCss } from '@naswerks/ui-kit/engine';

const dark = derivePalette(NAS_EXAMPLE_THEME, 'dark');
oklchCss(dark.primary); // 'oklch(0.72 0.1032 185)'
```

### Read colors from a stylesheet

`engineTokens(css, context)` returns the colors a stylesheet sets on the page, and `engineColorScheme(css, context)` returns its `color-scheme`. The
context says which theme and mode to use, and what the system setting is.

```ts
import { readFileSync } from 'node:fs';
import { engineColorScheme, engineTokens } from '@naswerks/ui-kit/engine';

const css = readFileSync('engine.css', 'utf8') + readFileSync('example-theme.css', 'utf8');
engineTokens(css, { theme: 'nas-example', scheme: null, os: 'dark' })['--color-primary']; // Dark's primary, as the first paint draws it
engineColorScheme(css, { theme: 'nas-example', scheme: 'darker' }); // 'dark'
```

### Measure colors

| Function                            | What it returns                                                 |
| ----------------------------------- | --------------------------------------------------------------- |
| `contrast(a, b, rendering)`         | The WCAG contrast between two colors.                           |
| `deltaE(a, b, rendering)`           | How different two colors look.                                  |
| `deltaEUnder(cvd, a, b, rendering)` | The same for a color-blind user, with `'protan'` or `'deutan'`. |
| `mixInOklab(a, b, share)`           | Two colors mixed, like CSS `color-mix`.                         |
| `oklchToOklab(color)`               | A color converted to OKLab.                                     |
| `rendered(color, rendering)`        | A color as a screen shows it.                                   |

`rendering` is `'clip'` for normal screens or `'wide'` for screens with more colors.

```ts
import { contrast, derivePalette, NAS_EXAMPLE_THEME } from '@naswerks/ui-kit/engine';

const light = derivePalette(NAS_EXAMPLE_THEME, 'light');
contrast(light.warningInk, light.base300, 'clip'); // 4.5 or more
```

### Default values

`NAS_SCHEME_ANCHORS` has the lightness values for each mode, and `NAS_SOFT_LADDER` has the ones for soft themes. `cssAnchors(scheme)` returns them
as CSS variables. `NAS_COMPOSED_TOKENS` and `NAS_SOFT_TOKENS` list the names of the generated colors.
