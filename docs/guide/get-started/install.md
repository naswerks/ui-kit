---
title: 'Installation'
description: 'Add the UI kit to an Angular project.'
order: 2
keywords:
  - 'install'
  - 'quick start'
  - 'getting started'
  - 'npm'
  - 'peer dependencies'
  - 'stylesheet'
  - 'setup'
  - 'ng new'
---

You need Angular 22.2 or newer, Tailwind CSS 4.1 or newer, and daisyUI 5.

If you're starting from scratch, create an Angular project with Tailwind first:

```sh
npx @angular/cli@22 new my-app --style tailwind --ssr false --defaults
cd my-app
```

## 1. Install the package

```sh
npm install @naswerks/ui-kit @angular/cdk @angular/aria daisyui
```

## 2. Add the styles

Your main stylesheet needs these three lines, in this order. A new Tailwind project already has the first one:

```css title="src/styles.css"
@import 'tailwindcss';
@plugin "daisyui";
@import '@naswerks/ui-kit/styles/ui-kit.css';
```

## 3. Use a component

Import a component and add it to your template:

```ts title="src/app/app.ts"
import { Component, signal } from '@angular/core';
import { NasField } from '@naswerks/ui-kit/forms/field';
import { NasSelect } from '@naswerks/ui-kit/forms/select';

@Component({
  selector: 'app-root',
  imports: [NasField, NasSelect],
  template: `
    <main class="mx-auto max-w-sm p-6">
      <nas-field label="Plan">
        <nas-select label="Plan" [options]="plans" [(value)]="plan" />
      </nas-field>
      <p class="mt-4 text-sm">Selected: {{ plan() }}</p>
    </main>
  `,
})
export class App {
  protected readonly plans = [
    { value: 'standard', label: 'Standard' },
    { value: 'plus', label: 'Plus', note: 'Five more users' },
    { value: 'yearly', label: 'Yearly', disabled: true, disabledReason: 'Coming soon' },
  ];
  protected readonly plan = signal<string | null>('standard');
}
```

Run `npx ng serve` and open the app. You should see a select with three plans.

Next, [scaffold your app](scaffold.md): a sidebar, a navbar and a footer around your pages.

## Optional styles

The kit has a few more stylesheets you can add after `ui-kit.css`:

```css
@import 'tailwindcss';
@plugin "daisyui";
@import '@naswerks/ui-kit/styles/ui-kit.css';

/* opt-in: the theme engine, then one seed block per theme on it */
@import '@naswerks/ui-kit/styles/engine.css';
@import '@naswerks/ui-kit/styles/example-theme.css';

/* opt-in */
@import '@naswerks/ui-kit/styles/refinements.css';
@import '@naswerks/ui-kit/styles/touch.css';
```

- `engine.css` lets you create your own light and dark themes. Skip it if you only use daisyUI's themes. See [Themes](../customize/themes.md).
- `example-theme.css` is a sample theme that needs `engine.css`.
- `refinements.css` gives daisyUI's inputs, buttons and tables the same look as the kit's components.
- `touch.css` makes controls bigger on touch screens and shows dialogs as bottom sheets on phones.

[Customization](../customize/customize.md#stylesheets) lists what the last two change.

## Test setup

jsdom is missing a few browser features the components use, such as dialogs and popovers. Add this to your test setup file:

```ts
import { installJsdomStandIns } from '@naswerks/ui-kit/testing';

installJsdomStandIns();
```

See [Testing](../usage/testing.md) for how to find and use components in your tests.

## Good to know

- Import general components from `@naswerks/ui-kit`. Form controls, tables, layouts and themes have their own import paths, such as
  `@naswerks/ui-kit/forms/select`. Each component's page shows what to import.
- The `prefix` option in Tailwind and daisyUI isn't supported, and neither is changing Tailwind's `md` and `xl` breakpoints.
- `@angular/cdk` and `@angular/aria` must be on the same version.
- To keep the theme and sidebar state in NGXS, also install `@ngxs/store`, `@ngxs/storage-plugin` and `ts-morph`. See
  [provideNgxsLayout](../../components/utilities/ngxs.md).
- The docs are included in the package as Markdown, so coding agents can read them from `node_modules`. See
  [Coding agents](coding-agents.md).

## Supported versions

| Package                       | Version                 |
| ----------------------------- | ----------------------- |
| Angular                       | 22.2 or newer, below 23 |
| Tailwind CSS                  | 4.1 or newer, below 5   |
| daisyUI                       | 5                       |
| RxJS                          | 7.4 or newer, below 8   |
| Chrome, Edge, Firefox, Safari | The current versions    |

The components work with and without zone.js, and with server rendering and [hydration](https://angular.dev/guide/hydration).

With server rendering, the splitter, tree, virtual rows and a dashboard with a custom `cardWidth` use inline styles. If your content security
policy blocks those, their layout looks off until the page hydrates.

## Upgrading

```sh
npm install @naswerks/ui-kit@latest
```

The changelog lists what changed in each release. The kit is still at `0.x`, so a minor release can include breaking changes. The changelog
lists them under **Breaking** and tells you what to change. Components marked `experimental` are more likely to change than the others.

The package holds two lists you can compare between two versions. `contracts/api.txt` has every export with its inputs and outputs.
`contracts/hooks.txt` has every `data-part`, data attribute, CSS variable and test ID suffix that your styles and tests can use.
