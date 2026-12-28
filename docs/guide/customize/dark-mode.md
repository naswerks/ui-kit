---
title: 'Dark mode'
description: 'Follow the system setting, let users choose, and remember their choice.'
order: 4
keywords:
  - 'dark mode'
  - 'light mode'
  - 'color scheme'
  - 'theme switch'
  - 'local storage'
  - 'flash'
  - 'first paint'
---

Themes made with the [theme engine](themes.md) follow the user's system setting until they pick a mode. Their choice is saved in the browser and
stays in sync between tabs.

## Add a switch

First [register your themes](themes.md#register-the-theme). Modes only work with themes made with the theme engine. To switch between daisyUI's
`light` and `dark`, call `setTheme('dark')`.

The [theme menu](../../components/layout/theme-menu.md#theme-menu) lets users pick a theme and a mode. To build your own button, use `NasThemeState`:

```ts
import { Component, inject } from '@angular/core';
import { NasThemeState } from '@naswerks/ui-kit/theme';

@Component({
  selector: 'app-scheme-button',
  template: `<button type="button" class="btn btn-ghost btn-sm" (click)="state.toggleScheme()">{{ state.shownScheme() }}</button>`,
})
export class SchemeButton {
  protected readonly state = inject(NasThemeState);
}
```

| Member                               | What it does                                                     |
| ------------------------------------ | ---------------------------------------------------------------- |
| `shownTheme`, `shownScheme`          | The theme and mode on screen.                                    |
| `theme`, `scheme`                    | What the user picked, or `null` if they haven't.                 |
| `setTheme(theme)`, `setScheme(mode)` | Change the theme or mode. Pass `null` to go back to the default. |
| `toggleScheme()`                     | Switch between Light and Dark.                                   |

## React to the current mode

Use `injectShownScheme()` when your own code needs to know the mode, for example to draw a chart. With a daisyUI theme, it only follows the
user's pick or the system setting, so check `shownTheme` there.

```ts
import { Component, computed } from '@angular/core';
import { injectShownScheme } from '@naswerks/ui-kit/theme';

@Component({ selector: 'app-chart', templateUrl: './chart.html' })
export class Chart {
  private readonly scheme = injectShownScheme();
  protected readonly dark = computed(() => this.scheme() !== 'light');
}
```

## Prevent a flash on load

The saved theme is applied when your app starts, so users can see the default theme for a moment first. To avoid that, load the kit's small
`first-paint.js` script in your page's `<head>`.

Copy it with your build by adding this to `assets` in `angular.json`:

```json
{ "glob": "first-paint.js", "input": "node_modules/@naswerks/ui-kit", "output": "/" }
```

Then add the script to `index.html`, and put your default theme on the page:

```html
<html data-theme="nas-example"></html>
```

```html
<script src="first-paint.js" data-themes="nas-example nas-night:dark light dark" data-prefix="atlas:" integrity="sha256-…"></script>
```

- `data-themes` lists your theme IDs. If a theme doesn't have every mode, add the ones it has after a colon, such as `nas-night:dark` or
  `nas-soft:light,dark`.
- `data-prefix` is your storage prefix, if you set one.

If you use a content security policy, allow the script by its hash and add the same hash to `integrity`:

```text
script-src 'sha256-Ld6EBfL8WB2I/xaKeyU8Ggy4ysAbTSfdgDV0eDVEUyw='
```

## Change where the choice is saved

The theme and mode are saved in local storage as `nasLayout.theme` and `nasLayout.scheme`. If you have several apps on the same domain, give
each one a prefix:

```ts
import type { ApplicationConfig } from '@angular/core';
import { NAS_STORAGE_PREFIX } from '@naswerks/ui-kit/theme';

export const appConfig: ApplicationConfig = {
  providers: [{ provide: NAS_STORAGE_PREFIX, useValue: 'atlas:' }],
};
```

To save them somewhere else, provide your own `NasStorage`:

```ts
import { Injectable } from '@angular/core';
import { NasStorage } from '@naswerks/ui-kit/theme';

@Injectable()
export class SessionKeeping extends NasStorage {
  read(key: string): string | null {
    return globalThis.sessionStorage?.getItem(key) ?? null;
  }
  write(key: string, value: string): void {
    globalThis.sessionStorage?.setItem(key, value);
  }
}

// providers: [{ provide: NasStorage, useClass: SessionKeeping }]
```

If you use NGXS, [provideNgxsLayout](../../components/utilities/ngxs.md) keeps them in your store.

## Use a different theme in one area

Add `nasThemeRegion` to an element to give everything inside it another theme or mode:

```html
<section nasThemeRegion="nas-example" scheme="dark">…</section>
```

## Themes with one mode

If a theme only has Light or only has Dark, set it on the page so the first frame is right:

```html
<html data-theme="nas-night" data-scheme="dark"></html>
```
