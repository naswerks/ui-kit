---
title: 'Scaffold your app'
description: 'Set up the sidebar, navbar and footer once, then add a page for each feature.'
order: 3
keywords:
  - 'scaffold'
  - 'app shell'
  - 'layout'
  - 'routes'
  - 'menu'
  - 'sidebar'
  - 'navbar'
  - 'footer'
  - 'new app'
  - 'migrate'
---

Most apps start with the same four pieces: a sidebar with the menu, a navbar, a footer, and a content area where the pages go. The
[app shell](../../components/layout/app-shell.md) draws all four. You set it up once. After that, a new feature is a folder, a route and a
menu item.

```example
shell-frame
```

The examples below build an app named Atlas, in a project set up as [Installation](install.md) shows. A code block with a file name is
the whole file.

## Put the shell on a route

Keep the root component to a router outlet:

```ts title="src/app/app.ts"
import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({ selector: 'app-root', imports: [RouterOutlet], template: `<router-outlet />` })
export class App {}
```

The shell is a component of its own, and your pages are its child routes. A sign-in page or a page for printing can then stay outside
it, and an app that already has a layout can switch between the two.

<!-- code
// in './shell/shell'
import { Component } from '@angular/core';
@Component({ selector: 'app-shell', template: '' })
export class Shell {}
// in './sign-in/sign-in-page'
import { Component } from '@angular/core';
@Component({ selector: 'app-sign-in-page', template: '' })
export class SignInPage {}
// in './orders/orders-page'
import { Component } from '@angular/core';
@Component({ selector: 'app-orders-page', template: '' })
export class OrdersPage {}
-->

```ts title="src/app/app.routes.ts"
import type { Routes } from '@angular/router';
import { Shell } from './shell/shell';

export const routes: Routes = [
  // Routes outside the shell go first, so a wildcard route inside it can't match them.
  { path: 'sign-in', title: 'Sign in', loadComponent: () => import('./sign-in/sign-in-page').then((m) => m.SignInPage) },
  {
    path: '',
    component: Shell,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'orders' },
      { path: 'orders', title: 'Orders', loadComponent: () => import('./orders/orders-page').then((m) => m.OrdersPage) },
    ],
  },
];
```

## Keep the menu in its own file

The menu is data: a list of groups, each with its items.

```ts title="src/app/shell/menu.ts"
import type { NasNavGroup } from '@naswerks/ui-kit/shell';

export const MENU: NasNavGroup[] = [
  {
    label: 'Work',
    items: [{ label: 'Orders', route: '/orders' }],
  },
];
```

Keep it a constant. The menu remembers the sections a user opened by the items themselves, so a list that is built again each time
it's read closes them.

The shell component passes the menu to [`provideNasShell`](../../components/layout/app-shell.md#providenasshell):

<!-- code
// in './menu'
import type { NasNavGroup } from '@naswerks/ui-kit/shell';
export declare const MENU: NasNavGroup[];
-->

```ts title="src/app/shell/shell.ts"
import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NasFooter, NasNavbar, NasShell, NasSidebar, provideNasShell } from '@naswerks/ui-kit/shell';
import { MENU } from './menu';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, NasShell, NasSidebar, NasNavbar, NasFooter],
  providers: [
    provideNasShell({
      appName: 'Atlas',
      menu: MENU,
      links: [{ label: 'Help', href: '/help' }],
    }),
  ],
  templateUrl: './shell.html',
})
export class Shell {}
```

```html title="src/app/shell/shell.html"
<nas-shell>
  <nas-sidebar shell-sidebar />
  <nas-navbar shell-navbar />

  <router-outlet />

  <nas-footer shell-footer />
</nas-shell>
```

That's a working app. The menu marks the current page, phones get a menu button and a menu that slides in, only the content scrolls,
and a [toast](../../components/feedback/toast.md) works on every page inside the shell.

The build shows one warning. A new Angular project warns when the first load is over 500 kB, and the shell with one page layout is about
520 kB before compression and 120 kB after. Raise `initial` under `budgets` in `angular.json`.

## Add a feature

A feature needs three things.

**A folder with its page.** Start from the [page layout](../../components/layout/page-layouts.md) that fits: a list, a form, a
settings page or a report.

```ts title="src/app/orders/orders-page.ts"
import { Component } from '@angular/core';
import { NasListFrame } from '@naswerks/ui-kit/layouts';

@Component({
  selector: 'app-orders-page',
  imports: [NasListFrame],
  template: `
    <nas-list-frame heading="Orders">
      <button frame-actions type="button" class="btn btn-primary btn-sm">New order</button>
      <div class="card bg-base-100"><div class="card-body">The list goes here.</div></div>
    </nas-list-frame>
  `,
})
export class OrdersPage {}
```

The page sets no padding, background or scroll area of its own. The shell's content area has them.

**A route** in the shell's `children`, loaded when the user opens it:

<!-- code
import type { Routes } from '@angular/router';
export const children: Routes = [
// the code
];
// in './customers/customers-page'
import { Component } from '@angular/core';
@Component({ selector: 'app-customers-page', template: '' })
export class CustomersPage {}
-->

```ts
{ path: 'customers', title: 'Customers', loadComponent: () => import('./customers/customers-page').then((m) => m.CustomersPage) },
```

**An item** in `menu.ts`:

<!-- code
import type { NasNavItem } from '@naswerks/ui-kit/shell';
export const items: NasNavItem[] = [
// the code
];
-->

```ts
{ label: 'Customers', route: '/customers' },
```

You don't change the shell component again.

## Without a footer or a sidebar

**No footer.** Remove `<nas-footer>`, and take `links` and `footerEnd` out of the setup. The content takes the room.

```html
<nas-shell>
  <nas-sidebar shell-sidebar />
  <nas-navbar shell-navbar />

  <router-outlet />
</nas-shell>
```

**No sidebar.** Remove `<nas-sidebar>`. On wide screens the sidebar is what shows your app's name, so put the name and your links in the
navbar. Phones still get the menu button and the mobile menu, because both come with the navbar.

```html
<nas-shell>
  <nas-navbar shell-navbar>
    <div navbar-center class="flex w-full items-center gap-6">
      <b>Atlas</b>
      <nav class="flex gap-4" aria-label="Pages">
        <a class="link link-hover" routerLink="/orders" routerLinkActive="font-semibold" ariaCurrentWhenActive="page">Orders</a>
        <a class="link link-hover" routerLink="/customers" routerLinkActive="font-semibold" ariaCurrentWhenActive="page">Customers</a>
      </nav>
    </div>
  </nas-navbar>

  <router-outlet />
</nas-shell>
```

Import `RouterLink` and `RouterLinkActive` in the shell component. Without the import the links do nothing, and no error tells you.

## Your own header or footer

Any element can take the place of the navbar or the footer. Give it the `shell-navbar` or `shell-footer` attribute.

The mobile menu is part of the kit's navbar, so a header of your own adds it and opens it with the
[shell state](../../components/layout/app-shell.md#shell-state):

<!-- code
import { inject } from '@angular/core';
import { NasShellState } from '@naswerks/ui-kit/shell';
protected readonly shell = inject(NasShellState);
-->

```html
<header shell-navbar class="flex h-16 items-center gap-3 border-b border-base-content/10 bg-base-100 px-4">
  <button type="button" class="btn btn-ghost btn-sm md:hidden" aria-haspopup="dialog" (click)="shell.showMobileMenu(true)">Menu</button>
  <p class="font-semibold">Atlas</p>
  <nas-mobile-menu />
</header>
```

## A message above every page

A message for the whole app, such as planned downtime, goes in the content area above the outlet. Wrap the two in a column that shares
the height. Without it, a page layout that fills the height scrolls twice.

```html
<div class="flex h-full flex-col gap-3">
  <nas-alert-banner kind="info" message="Atlas is read-only on Sunday from 8 to 9." />
  <div class="min-h-0 grow"><router-outlet /></div>
</div>
```

Don't use `look="site"` here. That banner lies across the top of the screen and covers the navbar. It's for a message that may cover
everything, such as a lost connection.

## Replace a layout you already have

Put the shell beside the old layout, over the same pages, and let a flag choose. Two routes share one path, and the first has a
`canMatch`:

<!-- code
// in './flags'
import type { Signal } from '@angular/core';
export declare class Flags {
  readonly newShell: Signal<boolean>;
}
// in './old-layout/old-layout'
import { Component } from '@angular/core';
@Component({ selector: 'app-old-layout', template: '' })
export class OldLayout {}
// in './pages.routes'
import type { Routes } from '@angular/router';
export declare const PAGES: Routes;
// in './shell/shell'
import { Component } from '@angular/core';
@Component({ selector: 'app-shell', template: '' })
export class Shell {}
-->

```ts title="src/app/app.routes.ts"
import { inject } from '@angular/core';
import type { Routes } from '@angular/router';
import { Flags } from './flags';
import { OldLayout } from './old-layout/old-layout';
import { PAGES } from './pages.routes';
import { Shell } from './shell/shell';

export const routes: Routes = [
  { path: '', component: Shell, canMatch: [() => inject(Flags).newShell()], children: PAGES },
  { path: '', component: OldLayout, children: PAGES },
];
```

Then move over in this order:

1. Turn the old menu into `menu.ts`, item for item. Put who can see each item in its `access`.
2. Move the old header's controls into the navbar's `[navbar-end]` and `[navbar-center]`.
3. Remove from the pages what the shell now does: outer padding and background, a `100vh` height, a scroll area around the whole page,
   code that scrolls to the top after navigation, a second place for toasts and a second skip link.
4. While both layouts exist, give the old layout's content area a height. A page layout fills its container and has nothing to fill
   without one.
5. Check one page of each kind with the flag on and off.
6. Delete the old layout, its styles and the flag in one change.

## Next steps

- [App shell](../../components/layout/app-shell.md) has every option of the menu, navbar and footer: icons, counts, who sees an item,
  and the dock on phones.
- [Page layouts](../../components/layout/page-layouts.md) has a layout for each kind of page.
- [Your design system](../customize/design-system.md) matches the colors, shapes and rules your team already has.
- [Customization](../customize/customize.md) changes text, formats, icons and behavior.
- [Check every page](../usage/check-every-page.md) opens each page in your menu at desktop and phone size.
