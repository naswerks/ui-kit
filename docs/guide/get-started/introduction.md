---
title: 'Introduction'
description: 'Angular components built on Tailwind CSS and daisyUI.'
order: 1
keywords:
  - 'introduction'
  - 'overview'
  - 'getting started'
  - 'angular'
  - 'daisyui'
  - 'tailwind'
  - 'components'
---

The UI kit is a set of Angular components built on Tailwind CSS and daisyUI. It covers what most applications need: forms, tables,
dialogs, menus, navigation and full page layouts. Every component uses your daisyUI theme, so it matches the rest of your app without
extra work.

Most of a page is plain HTML with Tailwind and daisyUI classes. The kit adds the components that are hard to build yourself: a select you can
search, a table that loads as you scroll, a dialog that waits for a save. Use the HTML element first, then a Tailwind class, then a daisyUI
class, and a kit component when those run out. When no component fits, the [Recipes](../usage/recipes.md) and
[Tables](../usage/tables.md) guides build it from the ones you have.

## What's included

- **Forms:** a select, multi-select, combobox, date range, number input and money input, and a field that handles labels, hints and errors.
- **Tables:** sorting, filters, row selection, paging, infinite scroll and virtual scrolling, all added to your own `<table>`.
- **Overlays:** dialogs, confirmations, side panels, menus, popovers, tooltips and toasts.
- **Page components:** page headers, tabs, steps, alerts, empty states, file uploads, trees and sortable lists.
- **Layouts:** an app shell with a sidebar and top bar, and page layouts for lists, settings, reports, editors, dashboards and wizards.
- **Theming:** use any daisyUI theme, or create your own with light and dark modes.

## Features

- **Accessible.** Components work with the keyboard and are labeled for screen readers. WCAG 2.2 AA rules are checked on every change.
- **Works with Angular forms.** Use signal forms, reactive forms, `ngModel` or a plain signal.
- **Easy to theme.** Components are styled with daisyUI classes. Change your theme and they all follow.
- **Hooks, not looks.** The kit doesn't decide how your app looks. Colors, shapes, sizes, wording and behavior each have a place to set
  them, so the components follow [your design system](../customize/design-system.md).
- **Ready for server rendering.** Components support SSR and hydration, with or without zone.js.
- **Small bundles.** Each page only loads the components it uses.
- **Easy to test.** Use roles, labels or test IDs to find any component in your tests.

## What the kit leaves to you

The kit is not a data grid and not an application framework. These stay yours:

- **Grid behavior.** Moving between cells with the arrow keys, copying cells from a menu, and drawing only the columns in view. A kit
  table is an HTML table: Tab moves through its links and controls, and users select and copy text the browser's way.
- **Your data.** Loading, saving, exporting files, saved filters and saved views. The kit shows what your code gives it and tells your
  code what the user did.
- **Rich text.** Put the editor you prefer in a [field](../../components/forms/field.md), as a
  [custom control](../../components/forms/custom-controls.md).
- **Your look.** [Your design system](../customize/design-system.md) sets it on the kit's hooks.

When you need something the kit doesn't have, check the recipes first: most pages are a few components put together. If no recipe fits,
open a feature request in the kit's repository and say what you tried.

## Next steps

- [Installation](install.md): add the kit to your project.
- [Customization](../customize/customize.md): change text, formats, icons and styles.
- [Themes](../customize/themes.md): create your own theme.
- [Your design system](../customize/design-system.md): match the colors, shapes and rules your team already has.
