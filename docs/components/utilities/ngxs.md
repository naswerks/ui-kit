---
title: 'NGXS'
kind: 'api'
description: 'Keeps the theme and sidebar state in your NGXS store.'
order: 3
keywords:
  - 'ngxs'
  - 'store'
  - 'state'
  - 'storage plugin'
  - 'theme state'
  - 'sidebar'
api:
  - 'provideNgxsLayout'
  - 'NasLayoutState'
  - 'NasLayoutModel'
  - 'NAS_LAYOUT_DEFAULTS'
  - 'NAS_LAYOUT_STORAGE_KEYS'
  - 'NasSetTheme'
  - 'NasSetScheme'
  - 'NasToggleScheme'
  - 'NasToggleSidebar'
  - 'NasShowMobileMenu'
since: '0.1.0'
---

> [!NOTE]
> You only need this if you already use NGXS. Import it from `@naswerks/ui-kit/ngxs`.

## Set it up

Add `provideNgxsLayout()` next to your `provideStore()`, and add `NAS_LAYOUT_STORAGE_KEYS` to the storage plugin to remember the user's choices:

<!-- code
// in '@ngxs/storage-plugin'
import type { NgxsModuleFeature } from '@ngxs/store';
import type { EnvironmentProviders } from '@angular/core';
export declare function withNgxsStoragePlugin(options: { keys: readonly unknown[] }): EnvironmentProviders;
// in './layout.state'
export declare class LayoutState {}
-->

```ts
import type { ApplicationConfig } from '@angular/core';
import { provideStore } from '@ngxs/store';
import { withNgxsStoragePlugin } from '@ngxs/storage-plugin';
import { NAS_EXAMPLE_THEME } from '@naswerks/ui-kit/engine';
import { NAS_LAYOUT_STORAGE_KEYS, provideNgxsLayout } from '@naswerks/ui-kit/ngxs';
import { provideThemes } from '@naswerks/ui-kit/theme';
import { LayoutState } from './layout.state';

export const appConfig: ApplicationConfig = {
  providers: [
    provideStore([LayoutState], withNgxsStoragePlugin({ keys: ['layout', ...NAS_LAYOUT_STORAGE_KEYS] })),
    provideNgxsLayout(),
    provideThemes([NAS_EXAMPLE_THEME]),
  ],
};
```

The state is called `nasLayout`. If you have several apps on the same domain, set a `namespace` on the plugin, such as `'atlas'`, and provide
`NAS_STORAGE_PREFIX` with the same name and a colon (`'atlas:'`).

## Use the state

`NasLayoutState` has a selector for `theme`, `scheme`, `showSideBar` and `showMobileMenu`. Use these actions to change them:

| Action                         | What it does                                          |
| ------------------------------ | ----------------------------------------------------- |
| `new NasSetTheme(theme)`       | Sets the theme. Pass `null` for the default.          |
| `new NasSetScheme(scheme)`     | Sets light or dark. Pass `null` to follow the system. |
| `new NasToggleScheme()`        | Switches between light and dark.                      |
| `new NasToggleSidebar()`       | Opens or collapses the sidebar.                       |
| `new NasShowMobileMenu(shown)` | Opens or closes the mobile menu.                      |

```ts
import { inject } from '@angular/core';
import { Store } from '@ngxs/store';
import { NasLayoutState, NasSetScheme } from '@naswerks/ui-kit/ngxs';

const store = inject(Store);
store.dispatch(new NasSetScheme('darker'));
const scheme = store.selectSignal(NasLayoutState.scheme);
```
