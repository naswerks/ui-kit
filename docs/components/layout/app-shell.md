---
title: 'App shell'
description: 'The frame of your app, with a navbar, footer, mobile menu and scrolling content.'
order: 1
keywords:
  - 'shell'
  - 'layout'
  - 'app frame'
  - 'skip link'
  - 'scroll area'
  - 'safe area'
  - 'navigation'
  - 'menu'
  - 'config'
  - 'dock'
  - 'badges'
  - 'navbar'
  - 'top bar'
  - 'header'
  - 'app bar'
  - 'tabs'
  - 'footer'
  - 'links'
  - 'version'
  - 'build'
  - 'mobile menu'
  - 'drawer'
  - 'side sheet'
  - 'dialog'
  - 'phone'
  - 'shell state'
  - 'sidebar'
  - 'storage'
  - 'signal'
  - 'app shell'
  - 'providenasshell'
api:
  - 'NasShell'
  - 'NasShellGround'
  - 'provideNasShell'
  - 'NAS_SHELL'
  - 'NasShellConfig'
  - 'NasNavGroup'
  - 'NasNavItem'
  - 'NasShellLink'
  - 'NasBadgeTone'
  - 'NasNavTone'
  - 'badgeCount'
  - 'badgeTone'
  - 'dockItems'
  - 'dockOverflow'
  - 'NAS_DOCK_MAX'
  - 'menuHasIcons'
  - 'menuOf'
  - 'showEveryItem'
  - 'showsItem'
  - 'visibleMenu'
  - 'NasNavbar'
  - 'NasFooter'
  - 'NasMobileMenu'
  - 'NasShellState'
  - 'NasShellSignals'
  - 'NAS_SHELL_KEYS'
slots:
  - name: '*'
    desc: 'App shell: your pages. They go inside `<main>`.'
  - name: '[shell-backdrop]'
    desc: 'App shell: something behind the whole app, such as a picture.'
  - name: '[shell-sidebar]'
    desc: 'App shell: the sidebar.'
  - name: '[shell-navbar]'
    desc: 'App shell: the navbar.'
  - name: '[shell-footer]'
    desc: 'App shell: the footer. This is optional.'
  - name: '[navbar-center]'
    desc: 'Navbar: the middle of the bar, on larger screens.'
  - name: '[navbar-end]'
    desc: 'Navbar: the end of the bar, for the theme menu and your own buttons.'
parts:
  - name: 'shell'
    desc: 'The whole shell.'
  - name: 'skip-link'
    desc: 'The "Skip to content" link.'
  - name: 'shell-frame'
    desc: 'The area that fills the screen.'
  - name: 'shell-column'
    desc: 'The navbar, content and footer.'
  - name: 'shell-content'
    desc: 'The scrolling content.'
  - name: 'shell-logo'
    desc: "Navbar: your app's logo, on phones. Mobile menu: your app's logo."
  - name: 'navbar-center'
    desc: 'The middle of the bar.'
  - name: 'navbar-end'
    desc: 'The end of the bar.'
  - name: 'page-footer'
    desc: 'The footer under the page.'
  - name: 'sheet-footer'
    desc: 'Footer: the footer in the mobile menu. Mobile menu: the footer, if your app has a dock and the footer has content.'
  - name: 'footer-links'
    desc: 'Your links.'
  - name: 'footer-end'
    desc: 'Your own content at the end.'
  - name: 'mobile-menu'
    desc: 'The menu.'
testIds:
  - name: '{id}'
    desc: 'App shell: the shell. Navbar: the bar. Footer: the footer. Mobile menu: the menu.'
  - name: '{id}-skip'
    desc: 'App shell: the skip link.'
  - name: '{id}-content'
    desc: 'App shell: the scrolling content.'
  - name: '{id}-menu'
    desc: 'Navbar: the menu button on phones.'
  - name: '{id}-mobile-menu'
    desc: 'Navbar: the mobile menu.'
  - name: '{id}-link-{label}'
    desc: 'Footer: a link.'
  - name: '{id}-close'
    desc: 'Mobile menu: the close button.'
  - name: '{id}-tree'
    desc: 'Mobile menu: the navigation links.'
  - name: '{id}-footer'
    desc: 'Mobile menu: the footer.'
kind: 'part'
since: '0.1.0'
card:
  example: 'shell-frame'
  scale: 0.45
---

## Usage

Add [`provideNasShell`](#providenasshell) to your root component's providers, then use the shell as its template:

```html
<nas-shell>
  <nas-sidebar shell-sidebar />
  <nas-navbar shell-navbar>
    <nas-theme-menu navbar-end />
  </nas-navbar>
  <router-outlet />
  <nas-footer shell-footer />
</nas-shell>
```

Click the button at the top of the sidebar to collapse it.

```example
shell-frame
```

[Scaffold your app](../../guide/get-started/scaffold.md) builds a whole app around the shell: its routes, its menu file and its first
pages.

### Scrolling

Only the content scrolls, not the whole window. New pages open at the top, and Back returns to where the user was. The shell does this for you,
so Angular's `withInMemoryScrolling` isn't needed. To keep the scroll position when you navigate, pass `scroll: 'manual'`:

```ts
import { inject } from '@angular/core';
import { Router } from '@angular/router';

const router = inject(Router);
router.navigateByUrl('/orders/2', { scroll: 'manual' });
```

### Options

- `ground` sets the background: `'well'` for pages made of cards, or `'raised'` for a plain page.
- `contentId` sets the ID of `<main>`, if you want to link to it.
- `contentAttributes` adds your own attributes to `<main>`.

To let a page fill the whole width on phones, add `data-bleed` to its first element. When printing, the page prints whole, without the sidebar
and dock.

## provideNasShell

Sets up the app shell: name, logo, navigation and links.

Add it to the providers of your root component. Import it from `@naswerks/ui-kit/shell`.

Pass your settings, or a function that returns them if you need `inject()`:

<!-- code
// in './jobs'
import type { Signal } from '@angular/core';
export declare class Jobs {
  readonly failedCount: Signal<number>;
}
// in './session'
import type { Signal } from '@angular/core';
export declare class Session {
  readonly isAdmin: Signal<boolean>;
}
-->

```ts
import { Component, inject } from '@angular/core';
import { provideNasShell, type NasNavGroup } from '@naswerks/ui-kit/shell';
import { Jobs } from './jobs';
import { Session } from './session';

const MENU: NasNavGroup<'admin'>[] = [
  {
    label: 'Library',
    items: [
      { label: 'Sources', route: '/sources', icon: '/icons/sources.svg', dock: true },
      { label: 'Jobs', route: '/jobs', icon: '/icons/jobs.svg', badge: 'failed', tag: 'new', dock: true },
      { label: 'Reports', route: null, icon: '/icons/reports.svg', children: [{ label: 'Weekly', route: '/reports/weekly' }] },
    ],
  },
  { label: 'Settings', separator: true, items: [{ label: 'Members', route: '/members', access: 'admin' }] },
];

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  providers: [
    provideNasShell(() => {
      const session = inject(Session);
      return {
        appName: 'Atlas',
        logo: '/icons/atlas.svg',
        menu: MENU,
        links: [{ label: 'Guide', href: '/guide' }],
        badges: { failed: inject(Jobs).failedCount },
        canShow: (item) => item.access !== 'admin' || session.isAdmin(),
      };
    }),
  ],
})
export class App {}
```

| Option       | What it is                                                                      |
| ------------ | ------------------------------------------------------------------------------- |
| `appName`    | The name of your app.                                                           |
| `logo`       | The URL of your logo. If you set `icon`, your component gets it and draws it.   |
| `menu`       | The navigation, as a list of groups. Use a signal if it changes.                |
| `links`      | The links in the footer. Each has a `label`, an `href` and an optional `icon`.  |
| `footerEnd`  | A component at the end of the footer.                                           |
| `icon`       | Your own icon component. See [Sidebar](../navigation/sidebar.md#icons).         |
| `badges`     | A signal for each count shown in the menu.                                      |
| `badgeTones` | The color of each count: `'warning'` or `'info'`.                               |
| `canShow`    | A function that decides who sees an item. By default, everyone sees everything. |

### Groups

| Property          | What it is                                                                                               |
| ----------------- | -------------------------------------------------------------------------------------------------------- |
| `label`           | The name of the group.                                                                                   |
| `items`           | The items in the group.                                                                                  |
| `separator`       | Adds a line after the group.                                                                             |
| `collapsible`     | Lets users open and close the group. See [Navigation menu](../navigation/sidebar.md#collapsible-groups). |
| `icon` and `tone` | An icon for the group, and its color.                                                                    |

### Items

| Property   | What it is                                                        |
| ---------- | ----------------------------------------------------------------- |
| `label`    | The text of the item.                                             |
| `route`    | The page it opens. Use `null` for a section without its own page. |
| `href`     | A link to another site, with `route: null`.                       |
| `icon`     | The URL of an image, or a name for your icon component.           |
| `children` | The items inside a section.                                       |
| `badge`    | The key of a count in `badges`.                                   |
| `tag`      | A short label, such as "new".                                     |
| `access`   | Your own data about who can see it, for `canShow` to use.         |
| `dock`     | Shows the item in the dock on phones.                             |

### Build your own menu

The shell uses these functions, and you can too:

| Function                       | What it returns                                |
| ------------------------------ | ---------------------------------------------- |
| `menuOf(config)`               | The menu as a signal.                          |
| `visibleMenu(groups, canShow)` | The menu with only the items the user can see. |
| `showsItem(item, canShow)`     | Whether an item is visible.                    |
| `menuHasIcons(groups)`         | Whether any item has an icon.                  |
| `dockItems(groups, canShow)`   | The items in the dock, up to five.             |
| `badgeCount(config, key)`      | The count for a key.                           |
| `badgeTone(config, key)`       | The color of a count.                          |

`dockOverflow` finds items that don't fit in the dock, so you can check for that in a test:

<!-- code
import type { NasNavGroup } from '@naswerks/ui-kit/shell';
declare const MENU: NasNavGroup<'admin'>[];
-->

```ts
import { dockOverflow } from '@naswerks/ui-kit/shell';

it('the dock holds every flagged page', () => {
  expect(dockOverflow(MENU)).toEqual([]);
});
```

## Navbar

The bar at the top of the app, with room for your own content.

Put it in the shell's `[shell-navbar]` slot. On phones it shows a menu button and your app's name.

```example
navbar-seams
```

```html
<nas-navbar shell-navbar>
  <nav navbar-center class="join" aria-label="Views">
    <a class="btn join-item btn-sm" routerLink="/list">List</a>
    <a class="btn join-item btn-sm" routerLink="/board">Board</a>
  </nav>
  <ng-container ngProjectAs="[navbar-end]">
    <nas-theme-menu />
    <button type="button" class="btn btn-ghost btn-sm">Sign in</button>
  </ng-container>
</nas-navbar>
```

To put more than one element in a slot, wrap them in `<ng-container ngProjectAs="[navbar-end]">`. The middle is hidden on phones.

## Footer

A footer with your links and your own text.

Put it in the shell's `[shell-footer]` slot. Set the links and the content at the end with [`provideNasShell`](#providenasshell).

### Links

Links open in a new tab and can have an icon.

```example
footer-links
```

On phones, the links stack above your own text. If your app has a [dock](../navigation/sidebar.md), the footer moves into the mobile menu. An
empty footer isn't shown there.

<!-- code
import type { NasNavGroup } from '@naswerks/ui-kit/shell';
declare const MENU: NasNavGroup[];
-->

```ts
import { Component } from '@angular/core';
import { provideNasShell } from '@naswerks/ui-kit/shell';

@Component({ selector: 'app-build-line', template: `<span class="text-xs">Build 4.2.0</span>` })
export class BuildLine {}

export const shell = provideNasShell({
  appName: 'Atlas',
  menu: MENU,
  links: [{ label: 'Guide', href: '/guide' }],
  footerEnd: BuildLine,
});
```

## Mobile menu

The navigation menu on phones, which slides in from the side.

The [navbar](#navbar) already includes this menu on small screens, so you rarely need to add it yourself.

Open the menu and follow a link. It closes on its own.

```example
mobile-menu-sheet
```

To open it from your own button, use the shell's state. Pass `false` to close it.

```ts
import { inject } from '@angular/core';
import { NasShellState } from '@naswerks/ui-kit/shell';

const shell = inject(NasShellState);
shell.showMobileMenu(true);
```

## Shell state

Opens and closes the sidebar and the mobile menu from code.

Import it from `@naswerks/ui-kit/shell`. To keep this in an NGXS store, see [provideNgxsLayout](../utilities/ngxs.md).

| Member                  | What it does                                              |
| ----------------------- | --------------------------------------------------------- |
| `sidebarOpen`           | Whether the sidebar is open.                              |
| `toggleSidebar()`       | Opens or collapses the sidebar. The browser remembers it. |
| `mobileMenuShown`       | Whether the mobile menu is open.                          |
| `showMobileMenu(shown)` | Opens or closes the mobile menu.                          |

```ts
import { Component, inject } from '@angular/core';
import { NasShellState } from '@naswerks/ui-kit/shell';

@Component({
  selector: 'app-menu-button',
  template: `<button type="button" class="btn btn-sm" (click)="shell.showMobileMenu(true)">Menu</button>`,
})
export class MenuButton {
  protected readonly shell = inject(NasShellState);
}
```

The sidebar's state is saved in local storage as `nasLayout.showSideBar`. If you have several apps on the same domain, set a
[prefix](../../guide/customize/dark-mode.md#change-where-the-choice-is-saved).

## Keyboard

**App shell.** The first Tab stop is a "Skip to content" link that jumps past the menu.

**Navbar.** On phones, the menu button opens the [mobile menu](#mobile-menu).

**Footer.** Tab moves between the links.

**Mobile menu.** Focus stays inside while the menu is open. Escape closes it.

## Accessibility

**App shell.** The shell sets up the main landmarks. The sidebar is named "Menu" and the dock is named "Main pages", so use other names for your own
navigation.

**Navbar.** The menu button is named "Open menu" and says whether the menu is open.

**Footer.** It's a `<footer>` with the links in a list.

**Mobile menu.** It's a modal dialog named "Menu". You can change the text with `words.shell`.
