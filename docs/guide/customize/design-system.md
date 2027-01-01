---
title: 'Your design system'
description: 'Match the colors, shapes and rules your team already has.'
order: 5
keywords:
  - 'design system'
  - 'brand'
  - 'override'
  - 'cascade layer'
  - 'design tokens'
  - 'primary color'
  - 'existing app'
---

Hooks, not looks. The kit has no look of its own that you have to fight. It gives you places to set yours: a theme for colors, variables
for shape and size, a `data-part` on every piece, settings for behavior, and slots for your own content. If your team has a design
system, each of its rules goes in one of these places.

## Colors

If your colors are fixed, write them as a daisyUI theme. You don't need the [theme engine](themes.md), which makes a palette from a few
colors.

```css
@plugin "daisyui/theme" {
  name: 'acme';
  default: true;
  color-scheme: light;
  --color-base-100: #ffffff;
  --color-base-200: #f5f6f7;
  --color-base-300: #e9ebee;
  --color-base-content: #1d2530;
  --color-primary: #1f5fbf;
  --color-primary-content: #ffffff;
  --color-error: #c2261d;
  --color-error-content: #ffffff;
}
```

The components show colored text in `--ink-{role}`. Set each one to the text color your design system names:

```css
[data-theme='acme'] {
  --ink-primary: var(--color-primary);
  --ink-error: #9b1c14;
}
```

Without them, the kit mixes a readable color for you. [Themes](themes.md#daisyui-themes) explains how, and how to check your theme's
contrast in a test.

## Shape and size

daisyUI has three variables for corners and two for sizes. Set them in your theme:

| Variable            | What it sets                                                             |
| ------------------- | ------------------------------------------------------------------------ |
| `--radius-field`    | The corners of buttons, inputs, selects and tabs.                        |
| `--radius-selector` | The corners of checkboxes, switches and badges.                          |
| `--radius-box`      | The corners of cards, dialogs and menus.                                 |
| `--size-field`      | A tenth of the height of buttons and inputs. `0.225rem` makes them 36px. |
| `--size-selector`   | A sixth of the height of checkboxes and switches.                        |

When two things that share a variable differ in your design system, set the variable on the class:

```css
.btn {
  --radius-field: 999px;
}
.modal-box {
  --radius-box: 1rem;
}
```

This gives round buttons next to square inputs, and dialogs with larger corners than cards.

## Where your styles go

Tailwind sorts styles into layers, and a later layer wins. daisyUI's classes are in a layer inside `utilities`, and the kit's
`refinements.css` is in another one after it. Where your rule goes depends on what it changes.

### A daisyUI class

Put it in a layer of your own inside `utilities`, after the kit's stylesheets:

```css
@import 'tailwindcss';
@plugin "daisyui";
@import '@naswerks/ui-kit/styles/ui-kit.css';
@import '@naswerks/ui-kit/styles/refinements.css';

@layer utilities {
  @layer house {
    .btn-primary:hover {
      --btn-bg: color-mix(in oklab, var(--color-primary) 85%, white);
    }
  }
}
```

- A rule here wins over daisyUI and over `refinements.css`.
- A utility class in a template still wins over it, so a one-off layout stays in the template.
- A rule in the `components` layer loses to daisyUI, because `utilities` comes after it.

### One piece of a component

Every piece of a component has a `data-part`, and no component hides its styles. Each component's page lists its pieces. A piece gets
its look from utility classes in the component's own template, and only a rule outside every layer wins over those. Write it after your
imports, with no `@layer` around it:

```css
[data-part='detail-label'] {
  color: var(--color-base-content);
}
```

Keep all of these rules in one file. Then a page never restyles a component by itself, and you see every difference in one place.

## Where the primary color shows

Some design systems keep the primary color for things a user can click. The kit also uses it as an accent in these places. Each one is a
single rule to change:

| Where                                                  | What has the color             | Change it with                                                                                    |
| ------------------------------------------------------ | ------------------------------ | ------------------------------------------------------------------------------------------------- |
| Inputs, with `refinements.css`                         | The border and the focus ring  | `--field-tone`                                                                                    |
| Tables, with `refinements.css`                         | The header's text              | `.table :where(thead)`                                                                            |
| [Steps](../../components/data/steps.md)                | Done and current steps         | `--step-bg` and `--step-fg` on `.step-primary::after` and `.step-primary + .step-primary::before` |
| [Progress](../../components/feedback/progress.md)      | The bar                        | `[data-part='progress']`                                                                          |
| [Detail list](../../components/data/detail-list.md)    | The labels                     | `[data-part='detail-label']`                                                                      |
| Dialog and side panel headers                          | The background and bottom line | `[data-part='modal-band']`                                                                        |
| [Multi-select](../../components/forms/multi-select.md) | The chips and the count        | `[data-part='multi-select-trigger'] .badge-primary`                                               |
| [Tabs](../../components/navigation/tabs.md)            | The count on the open tab      | `[data-part='tab'] .badge-primary`                                                                |
| [Sidebar](../../components/navigation/sidebar.md)      | The names of the groups        | `[data-part='nav-group-heading']`, `[data-part='nav-group-toggle']`                               |

## Fields

- **Border and focus.** With `refinements.css`, every input takes its border and focus ring from `--field-tone`. Set it once in your theme.
- **States.** A [field](../../components/forms/field.md#style-a-state) says when it's required, empty or invalid, so a rule can color it.
- **Label position.** A field's label goes [beside the control](../../components/forms/field.md#label-beside-the-control) with
  `orientation="horizontal"`.

## Behavior

| Rule in your design system             | Where it goes                                                                                              |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Messages show in another corner        | [`toastPosition`](../../components/feedback/toast.md#position)                                             |
| A panel has sizes with a name          | A splitter's [`presets`](../../components/layout/splitter.md#sizes-with-a-name)                            |
| A step-by-step page has its own footer | The wizard's [`[frame-moves]`](../../components/layout/page-layouts.md#wizard-frame)                       |
| A click next to a dialog keeps it open | A dialog's [`closeOnOutsideClick`](../../components/overlays/dialog.md#a-dialog-that-keeps-what-was-typed) |
| A field shows all its errors           | A field's [`allErrors`](../../components/forms/field.md#several-errors)                                    |
| Your own wording, or another language  | [`words`](translate.md)                                                                                    |
| Your own icons                         | [`glyphs`](../usage/recipes.md#use-your-own-icons)                                                         |
| A class on everything that floats      | [`looks.floating`](customize.md#provideuikit)                                                              |

## In an app that has other styles

You can move an app to the kit one page at a time. Three things matter while old and new pages live together:

- **Class names.** daisyUI's classes are everyday words, such as `btn`, `card`, `table`, `badge`, `menu` and `tabs`. If your own
  stylesheets use the same names, rename yours first. daisyUI's `prefix` option doesn't help here, because the kit's templates use the
  plain names.
- **Layers.** If your old styles are in a layer after `utilities`, they win over Tailwind's classes on every page. Keep them off the pages
  you've moved.
- **Stacking.** The kit's menus, popovers and tooltips open in the browser's top layer, above every `z-index`. In a browser without
  one they use `--nas-z-menu` and `--nas-z-popover`, which you can set above or below your old overlays.
- **Dialogs.** A kit dialog or side panel is a modal `<dialog>`, and nothing outside it can be clicked while it's open. An old dropdown
  that draws its list at the end of the page stops working inside one. Move a dialog and everything in it together.
- **Clicks outside.** An old dropdown inside a kit popover draws its list outside it, so a click in the list closes the popover. Mark the list
  with [`data-nas-overlay`](../../components/utilities/utilities.md#overlays-from-another-library).
- **When the kit changes.** `contracts/hooks.txt` in the package lists every hook your stylesheet can use. A hook that is removed or
  renamed is a **Breaking** line in the changelog.
