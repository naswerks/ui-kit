---
title: 'Customization'
description: 'Change styles, text, formats, icons and behavior.'
order: 1
keywords:
  - 'customize'
  - 'configuration'
  - 'provideUiKit'
  - 'styles'
  - 'css variables'
  - 'text'
  - 'formats'
  - 'icons'
  - 'locale'
---

Most of the look comes from your daisyUI theme, so start there. For everything else, use `provideUiKit`, a few CSS variables or your own
styles.

## provideUiKit

Add it to your app config to change the defaults everywhere:

```ts
import { provideUiKit } from '@naswerks/ui-kit';

export const appConfig = {
  providers: [
    provideUiKit({
      words: { select: { placeholder: 'Pick one' } },
      formats: { number: (value) => new Intl.NumberFormat('de-DE').format(value) },
      testIdAttribute: 'data-test',
    }),
  ],
};
```

You can also add it to the `providers` of a component or route to change only that part of your app. Anything you leave out stays as it was.
If you need `inject()`, pass a function that returns the options.

| Option            | What it changes                                                                                                                                                                                                                                                                               |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `words`           | Text such as placeholders, button labels and screen reader messages. See [Translation](translate.md).                                                                                                                                                                                         |
| `formats`         | How numbers, dates and money are shown: `number`, `dateTime`, `day` and `money`.                                                                                                                                                                                                              |
| `glyphs`          | The icons inside the components. Use an SVG path or your own icon component.                                                                                                                                                                                                                  |
| `looks`           | The classes shared by several components: `listPanel` for dropdown lists, `tooltip` and `pillTrigger` for select and menu buttons. Your classes replace the kit's. `floating` adds a class of yours to everything that opens on top of the page: lists, menus, popovers, tooltips and toasts. |
| `behavior`        | Timing, tooltip and toast settings. See the table below.                                                                                                                                                                                                                                      |
| `testIdAttribute` | The attribute used for test IDs. The default is `data-testid`.                                                                                                                                                                                                                                |

### Behavior

| Setting             | What it does                                                                                                                   | Default        |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| `tooltip`           | Use the kit's tooltip (`'bubble'`) or the browser's own on hover (`'title'`).                                                  | `'bubble'`     |
| `tooltipDelayMs`    | How long to hover before a tooltip opens.                                                                                      | 500            |
| `copiedMs`          | How long a copy button says "Copied".                                                                                          | 1,500          |
| `toastCloseAfterMs` | How long a toast stays open. Errors stay until they are closed.                                                                | 5,000          |
| `toastPosition`     | Where [toasts](../../components/feedback/toast.md#position) show.                                                              | `'bottom-end'` |
| `toastMinimumMs`    | The shortest time a `waiting` toast stays on screen.                                                                           | 3,000          |
| `suggestDelayMs`    | How long a search waits after the last key before it calls your `suggest` function.                                            | 250            |
| `fitColumns`        | Sizes every [resizable column](../../components/data/table-columns.md#fit-to-content) to its content when its rows first draw. | `false`        |

## CSS variables

| Variable                                          | What it does                                                                                                           |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `--nas-sidebar-width`                             | The width of the open [sidebar](../../components/navigation/sidebar.md).                                               |
| `--nas-z-dock`, `--nas-z-menu`, `--nas-z-popover` | The stacking order of the dock, menus and popovers.                                                                    |
| `--ink-{role}`                                    | The text version of a theme color. See [Colors](themes.md#colors).                                                     |
| `--nas-field-label-width`                         | The width of a [field](../../components/forms/field.md#label-beside-the-control)'s label when it's beside the control. |
| `--nas-side-panel-width`                          | The width of a [side panel](../../components/overlays/side-panel.md#your-own-width), such as `40%`.                    |
| `--field-tone`                                    | With `refinements.css`: the color of an input's border and focus ring. It's your primary color unless you set it.      |

## Your own styles

The components don't use encapsulated styles, so you don't need `::ng-deep`. Every piece has a `data-part` attribute you can target from your
own stylesheet, and each component's page lists them.

Many components also have slots for your own content, such as `[page-actions]` on the page header. To change how options look in a dropdown,
use a [`nasRow`](../../components/forms/custom-controls.md#list-panel) template.

[Your design system](design-system.md) shows how to match colors, shapes and sizes your team already has, and where your own rules go
so they win.

## Stylesheets

Two optional stylesheets change how daisyUI's own classes look. [Installation](../get-started/install.md#optional-styles) shows how to add
them.

**`refinements.css`** makes daisyUI match the kit's components:

- `input`, `textarea` and `select` get the same border, hover and focus styles as the kit's controls.
- `btn`, `checkbox`, `toggle` and `radio` get the same focus ring.
- `table` gets a clearer header in capitals, a footer style and narrow columns for a single checkbox or icon button (`btn-square` or `btn-circle`).
- `btn-outline` buttons get a light tint on hover instead of a solid color.
- Text in soft, outline, dash and link styles gets a color closer to your text color, which is easier to read.
- `fieldset-legend`, `fieldset-label`, `stat-title`, `stat-desc` and `tab` get readable muted text.
- Scrolling areas at the top or bottom of a `card` keep its rounded corners.
- Buttons in a `role="group"` or `role="radiogroup"` no longer change style because of `aria-pressed`, `aria-checked` or `aria-current`. Use
  `btn-active` or a color for the selected one.

**`touch.css`** makes the page easier to use on phones and tablets:

- Buttons, inputs and checkboxes are bigger on touch screens.
- Inputs use a font size that stops phones from zooming in.
- Dialogs open as sheets from the bottom of the screen on phones, with their buttons always visible.
- Tabs stay on one line and scroll sideways on phones.
- A small icon button inside a table cell stays small on tablets.
- The page leaves room for the dock, so nothing is hidden behind it.
