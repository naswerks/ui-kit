![UI kit](.github/ui-kit.png)

# @naswerks/ui-kit

Angular components for Tailwind CSS and daisyUI: forms, tables, dialogs, navigation and page layouts that follow your theme.

Most of a page is plain HTML with Tailwind and daisyUI classes. The kit adds the components that are hard to build yourself: a select you can
search, a table that loads as you scroll, a dialog that waits for a save. Use the HTML element first, then a Tailwind class, then a daisyUI
class, and a kit component when those run out.

![An invoices page with a sidebar, a table with a filter and a sorted column, and an open select](.github/kit.png)

## Install

You need Angular 22.2 or newer, Tailwind CSS 4.1 or newer, and daisyUI 5.

```sh
npm install @naswerks/ui-kit @angular/cdk @angular/aria daisyui
```

Then add these lines to your stylesheet:

```css
@import 'tailwindcss';
@plugin "daisyui";
@import '@naswerks/ui-kit/styles/ui-kit.css';
```

[Installation](docs/guide/get-started/install.md) has every step, from a new project to your first component.

## Example

```ts
import { Component, signal } from '@angular/core';
import { NasSelect } from '@naswerks/ui-kit/forms/select';

@Component({
  selector: 'app-plan',
  imports: [NasSelect],
  template: `<nas-select label="Plan" [options]="plans" [(value)]="plan" />`,
})
export class Plan {
  protected readonly plan = signal<string | null>(null);
  protected readonly plans = [
    { value: 'monthly', label: 'Monthly' },
    { value: 'yearly', label: 'Yearly', note: 'two months free' },
    { value: 'team', label: 'Team', disabled: true, disabledReason: 'ask an owner' },
  ];
}
```

## What's included

- **Forms:** [select](docs/components/forms/select.md), [multi-select](docs/components/forms/multi-select.md),
  [combobox](docs/components/forms/combobox.md), [date and time](docs/components/forms/date-and-time.md),
  [number input](docs/components/forms/number-input.md), [money input](docs/components/forms/money-input.md) and a
  [field](docs/components/forms/field.md) for labels, hints and errors.
- **Tables:** [sorting, filters, selection, paging and virtual scrolling](docs/guide/usage/tables.md) for your own `<table>`.
- **Overlays:** [dialog](docs/components/overlays/dialog.md), [confirmation](docs/components/feedback/confirmation.md),
  [side panel](docs/components/overlays/side-panel.md), [menu](docs/components/actions/menu.md),
  [popover](docs/components/overlays/popover.md), [tooltip](docs/components/actions/tooltip.md) and
  [toast](docs/components/feedback/toast.md).
- **Page components:** [page header](docs/components/navigation/page-header.md), [tabs](docs/components/navigation/tabs.md),
  [steps](docs/components/data/steps.md), [file upload](docs/components/forms/file-upload.md), [tree](docs/components/data/tree.md) and
  more.
- **Layouts:** an [app shell](docs/components/layout/app-shell.md) and page layouts for lists, settings, reports, editors, dashboards and
  wizards.
- **Theming:** any daisyUI theme, or [your own](docs/guide/customize/themes.md) with light and dark modes.

Every component works with the keyboard and screen readers, with signal forms, reactive forms and `ngModel`, and with server rendering. Each
page only loads the components it uses.

## Documentation

- [Introduction](docs/guide/get-started/introduction.md)
- [Installation](docs/guide/get-started/install.md)
- [Scaffold your app](docs/guide/get-started/scaffold.md)
- [Forms](docs/guide/usage/forms.md) and [Tables](docs/guide/usage/tables.md)
- [Customization](docs/guide/customize/customize.md) and [Themes](docs/guide/customize/themes.md)
- [Changelog](CHANGELOG.md)

The docs are included in the package as Markdown. A coding agent starts at `node_modules/@naswerks/ui-kit/docs/llms.txt`, and
[Coding agents](docs/guide/get-started/coding-agents.md) shows how to point one at it.

## Help and contributing

For questions, bugs and ideas, [open an issue](https://github.com/naswerks/ui-kit/issues/new/choose). Report security problems
[privately](SECURITY.md). To work on the kit, read [Contributing](CONTRIBUTING.md) and the [Roadmap](ROADMAP.md).

[MIT](LICENSE)
