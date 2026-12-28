---
title: 'Sidebar'
description: 'A sidebar with your logo, navigation and a dark mode switch.'
order: 4
keywords:
  - 'sidebar'
  - 'navigation'
  - 'rail'
  - 'collapse'
  - 'dock'
  - 'dark mode switch'
  - 'menu'
  - 'tree'
  - 'sections'
  - 'collapsible groups'
  - 'active link'
  - 'tag'
  - 'navigation menu'
api:
  - 'NasSidebar'
  - 'NasShellIcon'
  - 'NasNavTree'
  - 'NasNavTreeForm'
  - 'NasMenuExpansion'
  - 'injectMenuExpansion'
  - 'NAS_ACTIVE_ROW'
  - 'isOnOrUnder'
  - 'openOnPath'
  - 'pathOf'
  - 'sectionsNamed'
parts:
  - name: 'shell-logo'
    desc: "Your app's logo."
  - name: 'sidebar-toggle'
    desc: 'The button that collapses and expands the sidebar.'
  - name: 'scheme-switch'
    desc: 'The dark mode switch.'
  - name: 'dock'
    desc: 'The dock at the bottom of the screen on phones.'
  - name: 'shell-icon'
    desc: 'The icon of an item.'
  - name: 'nav-group-heading'
    desc: 'The name of a group that does not open and close.'
  - name: 'nav-group-toggle'
    desc: 'The button that opens and closes a group.'
  - name: 'nav-group-icon'
    desc: 'The icon of a group.'
  - name: 'nav-tag'
    desc: 'The tag next to a link.'
testIds:
  - name: '{id}'
    desc: 'Sidebar: the sidebar. Navigation menu: the menu.'
  - name: '{id}-toggle'
    desc: 'Sidebar: the collapse button.'
  - name: '{id}-tree'
    desc: 'Sidebar: the navigation links.'
  - name: '{id}-scheme'
    desc: 'Sidebar: the dark mode switch.'
  - name: '{id}-dock'
    desc: 'Sidebar: the dock.'
  - name: '{id}-dock-{route}'
    desc: 'Sidebar: a page in the dock.'
  - name: '{id}-row-{route}'
    desc: 'Navigation menu: a link, by its route. A section without a route uses its label.'
  - name: '{id}-toggle-{route}'
    desc: 'Navigation menu: the arrow that opens a section.'
  - name: '{id}-group-{label}'
    desc: 'Navigation menu: the button that opens and closes a group.'
kind: 'part'
since: '0.1.0'
changed: '0.7.0'
card:
  example: 'sidebar-frame'
  scale: 0.55
---

## Usage

Put it in the shell's `[shell-sidebar]` slot. Set the logo, name and links with [`provideNasShell`](../layout/app-shell.md#providenasshell).

Click the button at the top to collapse the sidebar to icons.

```example
sidebar-frame
```

The browser remembers whether the sidebar is open. On medium screens it starts collapsed. If none of your items has an icon, it always stays
open.

### Width

The sidebar is 15rem wide. To change that, set a CSS variable:

```css
:root {
  --nas-sidebar-width: 17rem;
}
```

### Icons

By default, an item's `icon` is the URL of an image. To use an icon library, pass your own component:

```ts
import { Component, input } from '@angular/core';
import { provideNasShell } from '@naswerks/ui-kit/shell';

@Component({
  selector: 'app-menu-icon',
  template: `<span class="material-symbols-outlined" aria-hidden="true">{{ icon() }}</span>`,
  host: { class: 'block size-full' },
})
export class MenuIcon {
  readonly icon = input.required<string>();
}

export const shell = provideNasShell({ appName: 'Atlas', icon: MenuIcon, menu: [] });
```

### Dock

Set `dock: true` on up to five items to show them in a bar at the bottom of the screen on phones. Only top-level items can be in the dock.

Add [`touch.css`](../../guide/customize/customize.md#stylesheets) too, or the dock covers the bottom of your pages.

### Dark mode switch

The switch at the bottom of the sidebar shows up when the current theme was made with the [theme engine](../../guide/customize/themes.md).

## Navigation menu

The links in the sidebar and mobile menu, with groups and sections.

The [sidebar](#usage) and [mobile menu](../layout/app-shell.md#mobile-menu) already include it. Set your links once with
[`provideNasShell`](../layout/app-shell.md#providenasshell).

### Sidebar and mobile

```example
nav-tree-forms
```

### Collapsible groups

If your menu is long, set `collapsible` on a group to let users open and close it. It opens on its own when the user is on one of its pages.
Set `icon` and `tone` to give the group an icon and a color.

```example
nav-tree-groups
```

### Items

- An item with a `route` links to a page in your app. An item with an `href` links to another site.
- An item with `children` is a section that opens and closes. The section of the current page opens on its own.
- Add a `tag` to show a short label next to an item, such as "new".
- If you use `<nas-nav-tree>` yourself, you can open some sections or groups from the start by passing their labels in `openSections`.

Keep your menu in a constant. If you create a new one each time, the sections a user opened close again. To hide items, use `canShow`.

## Keyboard

**Sidebar.** Tab moves through the collapse button, the links and the dark mode switch. When the sidebar is collapsed, Enter on a section opens the sidebar
on that section.

**Navigation menu.** Tab moves through the links and sections. Enter or Space opens a section or group. When the sidebar is collapsed to icons, it opens the
sidebar on that section.

## Accessibility

**Sidebar.** The sidebar is a `<nav>` named "Menu", and the dock is a `<nav>` named "Main pages". When it's collapsed, each icon still has its label. You can
change the text with `words.shell`.

**Navigation menu.** The current page is marked with `aria-current`, and sections and groups say whether they're open. If you use your own icon component, add
`aria-hidden="true"` to it.
