---
title: 'Theme menu'
description: 'Lets users choose a theme, and changes it from code.'
order: 4
keywords:
  - 'theme picker'
  - 'theme switcher'
  - 'dark mode'
  - 'scheme'
  - 'follow system'
  - 'themes'
  - 'provider'
  - 'registration'
  - 'default theme'
  - 'plain theme'
  - 'theme state'
  - 'storage'
  - 'signal'
  - 'theme'
  - 'region'
  - 'nested theme'
  - 'data-theme'
  - 'theme menu'
  - 'providethemes'
  - 'theme region'
api:
  - 'NasThemeMenu'
  - 'provideThemes'
  - 'NAS_THEMES'
  - 'NasThemeOptions'
  - 'NasThemeRegistry'
  - 'NasPlainTheme'
  - 'engineThemeOf'
  - 'themeNameOf'
  - 'NasThemeState'
  - 'NasThemeSignals'
  - 'NAS_THEME_KEYS'
  - 'NasStorage'
  - 'NAS_STORAGE_PREFIX'
  - 'readJson'
  - 'schemeOf'
  - 'shownSchemeOf'
  - 'injectShownScheme'
  - 'injectOsScheme'
  - 'NAS_OS_DARK_QUERY'
  - 'NasThemeRegion'
slots:
  - name: '[extra-rows]'
    desc: 'Theme menu: your own options at the end of the menu.'
parts:
  - name: 'theme-menu-details'
    desc: 'The `<details>` element.'
  - name: 'theme-menu-trigger'
    desc: 'The button.'
  - name: 'theme-menu'
    desc: 'The menu.'
  - name: 'scheme-row'
    desc: 'The Light, Dark and Darker buttons.'
  - name: 'choice-reason'
    desc: "Why a mode isn't available for the current theme."
  - name: 'scheme-source'
    desc: 'The option to follow the system setting.'
  - name: 'themes-heading'
    desc: 'The heading above the themes.'
  - name: 'theme-row'
    desc: 'A theme.'
  - name: 'swatch'
    desc: 'The color dots of a theme.'
  - name: 'theme-check'
    desc: 'The check next to the current theme.'
testIds:
  - name: '{id}'
    desc: 'Theme menu: the button.'
  - name: '{id}-panel'
    desc: 'Theme menu: the menu.'
  - name: '{id}-scheme-{scheme}'
    desc: 'Theme menu: a mode, such as Dark.'
  - name: '{id}-system'
    desc: 'Theme menu: the option to follow the system setting.'
  - name: '{id}-theme-{theme id}'
    desc: 'Theme menu: a theme.'
kind: 'part'
since: '0.1.0'
card:
  example: 'theme-menu-rows'
---

## Theme menu

Lets users choose a theme and switch between light and dark.

It lists the themes you registered with [`provideThemes`](#providethemes). To build your own switch, see
[Dark mode](../../guide/customize/dark-mode.md).

```example
theme-menu-rows
```

Some themes don't have every mode. Those options are grayed out and say why when clicked. daisyUI's themes only have one mode each.

### Add your own options

```html
<nas-theme-menu>
  <li extra-rows>
    <button type="button" class="w-full rounded-field px-2 py-1.5 text-start hover:bg-primary/10">Reduce motion</button>
  </li>
</nas-theme-menu>
```

## provideThemes

Sets the themes your users can choose from.

Import it from `@naswerks/ui-kit/theme`. [Themes](../../guide/customize/themes.md) shows how to create a theme and add its CSS.

```ts
import type { ApplicationConfig } from '@angular/core';
import { NAS_EXAMPLE_THEME } from '@naswerks/ui-kit/engine';
import { provideThemes } from '@naswerks/ui-kit/theme';

export const appConfig: ApplicationConfig = {
  providers: [
    provideThemes([NAS_EXAMPLE_THEME], {
      plain: ['light', { id: 'dark', name: 'Night', tag: "daisyUI's dark" }],
      resolve: (saved) => (saved === 'nas-sea' ? 'nas-example' : null),
    }),
  ],
};
```

| Option         | What it does                                                                                              |
| -------------- | --------------------------------------------------------------------------------------------------------- |
| `plain`        | daisyUI themes to offer next to your own. Use a name, or an object with an `id`, `name` and `tag`.        |
| `defaultTheme` | The theme for new users. The default is the first in your list.                                           |
| `resolve`      | What to use if a saved theme no longer exists. Return the ID of another theme, or `null` for the default. |

The ID of your own theme has to start with `nas-`.

### Read the list of themes

```ts
import { inject } from '@angular/core';
import { engineThemeOf, NAS_THEMES, themeNameOf } from '@naswerks/ui-kit/theme';

const registry = inject(NAS_THEMES);
engineThemeOf(registry, 'nas-example'); // its definition; undefined for a plain theme or an id nobody registered
themeNameOf(registry, 'dark'); // 'Night': the menu's name, or the id
```

## Theme state

Reads and changes the current theme and mode from code.

[Dark mode](../../guide/customize/dark-mode.md) shows the common uses. Import it from `@naswerks/ui-kit/theme`.

`theme` and `scheme` are what the user picked, or `null`. `shownTheme` and `shownScheme` are what is on screen. With a daisyUI
theme, `shownScheme` is only the user's pick or the system setting.

```ts
import { inject } from '@angular/core';
import { injectOsScheme, injectShownScheme, NasThemeState } from '@naswerks/ui-kit/theme';

const state = inject(NasThemeState);
state.setTheme('nas-example');
state.setScheme(null); // follow the system again

const shown = injectShownScheme(); // Signal<'light' | 'dark' | 'darker'>
const os = injectOsScheme(); // Signal<'light' | 'dark'>, following NAS_OS_DARK_QUERY
```

### Change where the choice is saved

`NasStorage` uses local storage by default. Provide your own class with `read(key)` and `write(key, value)` to use something else, and add
`watch(key, changed)` to keep tabs in sync.

```ts
import { inject } from '@angular/core';
import { NasStorage, readJson, schemeOf } from '@naswerks/ui-kit/theme';

// providers: [{ provide: NasStorage, useClass: SessionKeeping }], a NasStorage of the host's own
const storage = inject(NasStorage);
schemeOf(readJson(storage, 'nasLayout.scheme')); // 'dark', or null for anything that is not a scheme
```

`shownSchemeOf` returns the mode a theme shows for a user's choice and system setting. If the theme doesn't have that mode, it's Dark, or the
first one it has.

## Theme region

Uses a different theme for one part of the page.

Set `nasThemeRegion` to the ID of a theme. Use `scheme` to choose light or dark, or leave it out to follow the page. daisyUI's own themes don't
need a `scheme`.

Change the theme of the page. Only the first card follows it.

```example
theme-region-dark
```

## Keyboard

Enter or Space opens the menu, and Tab moves through it. Escape closes it.

## Accessibility

**Theme menu.** Screen readers hear which mode and theme are selected. You can change the text with `words.themeMenu`.

**Theme region.** It only changes the colors. If the area is a `<section>` that users should be able to find, add an `aria-label`.
