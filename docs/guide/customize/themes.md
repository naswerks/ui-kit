---
title: 'Themes'
description: 'Use a daisyUI theme or create your own, with colors that are easy to read.'
order: 3
keywords:
  - 'theme'
  - 'theming'
  - 'colors'
  - 'light'
  - 'dark'
  - 'engine'
  - 'daisyui theme'
  - 'brand'
  - 'color'
  - 'contrast'
  - 'text color'
  - 'chart colors'
  - 'soft theme'
  - 'muted text'
  - 'ink'
  - 'checkPlainTheme'
  - 'accessibility'
  - 'color blind'
  - 'wcag'
  - 'gates'
  - 'runGates'
---

The components work with any daisyUI theme. If you already have one, you're done, and [daisyUI themes](#daisyui-themes) covers the few
things to know.

The kit also has its own theme engine. You pick a few colors, and it creates a full daisyUI theme with Light, Dark and Darker modes, text
colors that are easy to read, and eight colors for charts. It's all CSS.

## Define a theme

```ts
import type { NasThemeDefinition } from '@naswerks/ui-kit/engine';

export const NAS_EXAMPLE_THEME: NasThemeDefinition = {
  id: 'nas-example',
  name: 'Example',
  tag: 'teal and magenta',
  ground: { h: 200, c: 0.014 },
  voice: { h: 185, c: 0.12 },
  second: { h: 310, c: 0.07 },
  spark: { h: 340, c: 0.17 },
  status: { error: { h: 20, c: 0.19 }, warning: { h: 72, c: 0.16 }, success: { h: 158, c: 0.14 }, info: { h: 250, c: 0.12 } },
  ranks: [0, 2, 4, 1, 3, 1, 1, 3],
};
```

| Property                   | What it is                                                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `id`                       | The value of `data-theme`. It has to start with `nas-`.                                                                         |
| `name`, `tag`              | The name and short description shown in the theme menu.                                                                         |
| `ground`                   | The background color.                                                                                                           |
| `voice`, `second`, `spark` | daisyUI's `primary`, `secondary` and `accent` colors.                                                                           |
| `status`                   | The `info`, `success`, `warning` and `error` colors.                                                                            |
| `ranks`                    | How light each chart color is. [`rankDataViz`](../../components/utilities/theme-engine.md#rankdataviz) works these out for you. |
| `modes`                    | Which of Light, Dark and Darker the theme has. The default is all three.                                                        |
| `soft`                     | Gives cards the page's color and a soft shadow. See [Colors](#soft-themes).                                                     |

Each color is a hue (`h`) and a strength (`c`). The engine picks the lightness, which keeps the text readable in every mode. If you want a
brand color a little lighter or darker, add `dl`. For dark text on a brand color in Light mode, add `on: 'dark'`.

## Add the theme to your styles

Each theme needs a small block of CSS, called a seed. Generate it from your theme with a script, and run the script again when the theme
changes:

<!-- code
// in './src/app/themes'
import type { NasThemeDefinition } from '@naswerks/ui-kit/engine';
export declare const THEMES: readonly NasThemeDefinition[];
-->

```ts
import { writeFileSync } from 'node:fs';
import { themeSeedCss } from '@naswerks/ui-kit/engine';
import { THEMES } from './src/app/themes';

writeFileSync('src/theme-seeds.css', THEMES.map(themeSeedCss).join('\n'));
```

If you save it as `theme-seeds.ts`, run it with `npx tsx theme-seeds.ts`. Then import the CSS after `engine.css`:

```css
@import 'tailwindcss';
@plugin "daisyui";
@import '@naswerks/ui-kit/styles/ui-kit.css';
@import '@naswerks/ui-kit/styles/engine.css';
@import './theme-seeds.css';
@import '@naswerks/ui-kit/styles/touch.css';
```

If you don't use daisyUI's own themes, turn them off with `@plugin "daisyui" { themes: false; }`.

## Register the theme

List the themes your users can choose from. You can mix your own themes with daisyUI's:

```ts
import type { ApplicationConfig } from '@angular/core';
import { NAS_EXAMPLE_THEME } from '@naswerks/ui-kit/engine';
import { provideThemes } from '@naswerks/ui-kit/theme';

export const appConfig: ApplicationConfig = {
  providers: [provideThemes([NAS_EXAMPLE_THEME], { plain: ['light', 'dark'] })],
};
```

daisyUI only includes `light` and `dark` unless you ask for more, so turn on every theme you list:

```css
@plugin "daisyui" {
  themes: light, dark, cupcake;
}
```

Add the [theme menu](../../components/layout/theme-menu.md) to let users pick one.

## Change the shape

Your theme uses the engine's radius and sizes. To change them, add a rule after `engine.css`:

```css
[data-theme='nas-sea'] {
  --radius-selector: 0.25rem;
}
```

## CSS variables

| Variable                                            | What it is                                                                  |
| --------------------------------------------------- | --------------------------------------------------------------------------- |
| `--ink-{role}`                                      | The text version of a color, such as `--ink-primary`.                       |
| `--color-dv-1` to `--color-dv-8`                    | The chart colors.                                                           |
| `--nas-ink-share-{role}`                            | How much color the text keeps in a plain daisyUI theme. The default is 25%. |
| `--nas-soft-hi`, `--nas-soft-lo`, `--nas-soft-edge` | The highlight, shadow and border color of a soft theme.                     |
| `--nas-t-*`                                         | The values in a theme's seed.                                               |

Variables that start with `--nas-sa-` or `--nas-e-` are internal and can change in any release.

## Colors

### Color roles

The components use daisyUI's color names:

- **Primary, secondary and accent** are your brand colors. Primary is for main actions and links.
- **Info, success, warning and error** show a status.
- **Neutral and base** are for backgrounds, borders and body text.

### Colored text

Text is easy to read at a contrast of 4.5:1 or more against its background. A theme's colors are picked for buttons and badges, and some fall
below that as text: in the example theme's light mode, `warning` on the page background is 1.9:1 and `success` is 2.3:1. So every color has a
second version for text, called its ink. The same warning as ink is 6.9:1. Every ink is at least 4.5:1 on all three base colors in the kit's
own themes, and in most of daisyUI's.

Use these classes in your own markup:

- `nas-text-{role}` for colored text, such as `nas-text-warning`.
- `nas-btn-ink` for the text of an outline button.

If your theme's colors are already dark enough, set `--ink-{role}: var(--color-{role})` to use them as they are.

With `engine.css`, Tailwind's own `text-{role}` classes use the ink color too. Backgrounds and borders always keep the original color.

### Chart colors

Themes made with the theme engine include eight chart colors, `dv-1` to `dv-8`. Use them with any Tailwind color class, such as `bg-dv-1` or
`fill-dv-2`:

```html
<svg viewBox="0 0 28 20" role="img" aria-label="Jobs by week">
  <rect class="fill-dv-1" x="0" y="8" width="8" height="12" />
  <rect class="fill-dv-2" x="10" y="4" width="8" height="16" />
  <rect class="fill-dv-3" x="20" y="10" width="8" height="10" />
</svg>
```

If your chart should work for color-blind users, stay with the first five. daisyUI's own themes don't include chart colors.

### Soft themes

Set `soft: true` on a theme to give cards the same color as the page, with a soft shadow around them. Use these variables to give your own
elements the same look:

```css
.raised {
  box-shadow:
    0 -2px 4px var(--nas-soft-hi),
    0 2px 4px var(--nas-soft-lo);
}

.raised .input {
  border-color: var(--nas-soft-edge);
}
```

Soft themes have a Light and a Dark mode. If the user picks Darker, they see Dark.

### Muted text

Use `text-base-content/70` for less important text. It's still easy to read on every background. Avoid `opacity` on elements that contain
text, because it can make the text too faint.

## daisyUI themes

The components work with every daisyUI theme, including ones you made with `@plugin "daisyui/theme"`. There's nothing to set up.

### Readable text

Some daisyUI colors are hard to read as text. In the `dark` theme, for example, primary has a contrast of about 3.4:1. When a component shows
colored text, it mixes 25% of the color with your text color to make it readable. Your own `text-primary` classes and buttons
don't change, unless you add `engine.css` or `refinements.css`.

If a color is still too light, lower its share in your theme:

```css
[data-theme='winter'] {
  --nas-ink-share-info: 21%;
  --nas-ink-share-warning: 21%;
}
```

If your colors are already easy to read, set `--ink-{role}: var(--color-{role})` to use them without mixing.

### Check your theme

`checkPlainTheme` finds the colors that need a lower share and tells you what to set. Run it in a test or a script:

```ts
import { readFileSync } from 'node:fs';
import { checkPlainTheme } from '@naswerks/ui-kit/engine';

const findings = checkPlainTheme(readFileSync('src/theme.css', 'utf8'));
for (const f of findings)
  console.log(`${f.role}: ${f.measured.toFixed(2)}:1 on ${f.ground}; set --nas-ink-share-${f.role}: ${f.clearsAt}%`);
```

Pass the CSS of one theme at a time, with its colors in `oklch()`, as daisyUI writes them, or as hex colors.

### Adjust daisyUI's themes

Most of daisyUI's themes work as they are. These need a lower share for some colors:

| Theme   | Color     | Share |
| ------- | --------- | ----- |
| emerald | warning   | 22%   |
| retro   | primary   | 14%   |
| retro   | secondary | 10%   |
| retro   | accent    | 20%   |
| retro   | error     | 19%   |
| silk    | info      | 23%   |
| silk    | success   | 21%   |
| silk    | warning   | 22%   |
| winter  | info      | 21%   |
| winter  | warning   | 21%   |

The `valentine` theme can't reach a contrast of 4.5:1, because its own body text is too light on the darkest background.

### Combine with your own themes

You can offer daisyUI's themes next to themes made with the theme engine:

```ts
import { NAS_EXAMPLE_THEME } from '@naswerks/ui-kit/engine';
import { provideThemes } from '@naswerks/ui-kit/theme';

provideThemes([NAS_EXAMPLE_THEME], { plain: ['light', 'dark'] });
```

## Theme checks

If you create your own theme with the [theme engine](#define-a-theme), you can check it in a unit test. The checks measure contrast and make sure
colors are easy to tell apart, also for color-blind users. For a daisyUI theme, use
[`checkPlainTheme`](#check-your-theme) instead.

### Add a test

<!-- code
// in './themes'
import type { NasThemeDefinition } from '@naswerks/ui-kit/engine';
export declare const THEMES: readonly NasThemeDefinition[];
export declare const DRAFT: NasThemeDefinition;
-->

```ts
import { readFileSync } from 'node:fs';
import { runGates } from '@naswerks/ui-kit/engine';
import { THEMES } from './themes';

const css = readFileSync('node_modules/@naswerks/ui-kit/styles/engine.css', 'utf8') + readFileSync('src/theme-seeds.css', 'utf8');

describe('our themes', () => {
  for (const theme of THEMES) {
    it(`${theme.id} passes every gate`, () => {
      const failing = runGates(theme, { css }).map((f) => `${f.scheme}/${f.rendering} ${f.gate}: ${f.pair} (${f.measured})`);
      expect(failing).toEqual([]);
    });
  }
});
```

`runGates` returns a list of problems, which is empty when the theme passes. `measureGates` returns every measurement, if you want a full
report.

### What is checked

| Check          | What it looks for                                                                                                 | Minimum                  |
| -------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `contrast`     | Text is easy to read on every background and on every button color.                                               | 4.5:1                    |
| `brand-apart`  | Brand colors don't look like status colors.                                                                       | ΔE 0.08                  |
| `voice`        | Primary is stronger than secondary.                                                                               | Any difference           |
| `status-apart` | Color-blind users can tell the status colors apart.                                                               | ΔE 0.05                  |
| `data-viz`     | The chart colors look different and stand out from the page. The first five are also checked for color blindness. | ΔE 0.08, ΔE 0.04 and 3:1 |
| `soft-edge`    | In a soft theme, borders and shadows are visible.                                                                 | 3:1 and 1.6:1            |
| `stylesheet`   | The generated CSS matches your theme. Runs when you pass `css`.                                                   | Equal to three decimals  |

ΔE is how different two colors look, measured in OKLab.

### Options

- `schemes`: the modes to check. The default is every mode your theme has.
- `renderings`: `clip` for normal screens and `wide` for screens with more colors. The default is both.
- `css`: the text of `engine.css` and your seeds together, as in the test above. This turns on the `stylesheet` check.

### Read a result

Each result tells you which check it was (`gate`), the theme and mode, what was compared (`pair`), the value that was `measured` and the
minimum (`floor`).

### Pick the chart colors

`rankDataViz` finds the lightness for each chart color that keeps them easiest to tell apart:

<!-- code
// in './themes'
import type { NasThemeDefinition } from '@naswerks/ui-kit/engine';
export declare const THEMES: readonly NasThemeDefinition[];
export declare const DRAFT: NasThemeDefinition;
-->

```ts
import { rankDataViz } from '@naswerks/ui-kit/engine';
import { DRAFT } from './themes';

const { ranks, ratio } = rankDataViz(DRAFT);
console.log(`ranks: [${ranks.join(', ')}]`, ratio >= 1 ? 'every floor holds' : 'no vector clears the floors');
```

Copy the result into your theme's `ranks`, then generate its CSS again. If `ratio` is 1 or more, the theme passes the `data-viz` check.
