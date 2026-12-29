---
name: ui-kit
description: Writes and changes UI in an Angular app that has @naswerks/ui-kit installed, a set of Angular components built on Tailwind CSS and daisyUI. Use it for any template, form, table, dialog, menu, navigation, page layout or theme in such an app, and to choose between a plain HTML element, a Tailwind CSS class, a daisyUI class and a component of the kit. It lists what to use for each common need, with its import path and the page of the package's own docs to read first.
---

# UI kit

`@naswerks/ui-kit` is a set of Angular components built on Tailwind CSS and daisyUI. Every component uses the app's daisyUI theme. Most of a
page is still plain HTML with Tailwind CSS and daisyUI classes. A component of the kit is for what those can't do.

## Read the page first

The package includes the documentation of the installed version. Read it before you write code, and don't write a component's inputs from
memory.

1. Read `node_modules/@naswerks/ui-kit/docs/llms.txt`. It lists every page with its path and a one-line description.
2. Read the one page you need. The pages named in this file, such as `components/forms/select.md`, are in
   `node_modules/@naswerks/ui-kit/docs/`.

A component's page has its import line, the template and the whole source of each example, its keyboard and accessibility notes, and a table
of every input, output, slot and method.

## What to use, in order

1. The HTML element. A date is a native input, and the browser gives it a calendar, keyboard support and the user's language.

   ```html
   <input type="date" name="starts" />
   ```

2. A Tailwind CSS class, for layout, spacing and size.

   ```html
   <div class="flex items-center gap-2"></div>
   ```

3. A daisyUI class, for the look of a native element. daisyUI's own documentation lists every style, color and size.

   ```html
   <button type="button" class="btn btn-primary">Save</button>
   ```

4. A component of the kit, when those run out.

   ```html
   <nas-select label="Plan" [options]="plans" [(value)]="plan" />
   ```

## What to use for each need

"HTML" means a native element with a daisyUI class and no import. Every other row needs the import in the third column.

| I need                        | Use                                                                                                                                   | Import from                                                                                                           | Page                                                                 |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Button                        | HTML: `<button type="button" class="btn">`                                                                                            |                                                                                                                       | `components/actions/button.md`                                       |
| Text input                    | HTML: `<input type="text" class="input">`                                                                                             |                                                                                                                       | `components/forms/input.md`                                          |
| Number                        | Component: `<nas-number-box>`, or `<nas-money-box>` for an amount of money                                                            | `@naswerks/ui-kit/forms/number-box`, `@naswerks/ui-kit/forms/money-box`                                               |
| Label, hint and error         | Component: `<nas-field>` around the control. A native control inside it needs `nasFieldInput`.                                        | `@naswerks/ui-kit/forms/field`                                                                                        | `components/forms/field.md`, `guide/usage/forms.md`                  |
| Checkbox                      | HTML: `<input type="checkbox" class="checkbox">` in a `<label>`                                                                       |                                                                                                                       | `components/forms/checkbox.md`                                       |
| Radio                         | HTML: `<input type="radio" class="radio">`, with the same `name` on each one of a group                                               |                                                                                                                       | `components/forms/checkbox.md`                                       |
| Switch                        | HTML: `<input type="checkbox" class="toggle" role="switch">`                                                                          |                                                                                                                       | `components/forms/checkbox.md`                                       |
| Select                        | HTML: `<select class="select">` for a short list of plain options. Component: `<nas-select>` for notes, headings or disabled reasons. | `@naswerks/ui-kit/forms/select`                                                                                       | `components/forms/select.md`                                         |
| Searchable select             | Component: `<nas-select>`. It shows a search input when there are more than ten options. Set `suggest` to search on a server.         | `@naswerks/ui-kit/forms/select`                                                                                       | `components/forms/select.md`                                         |
| Multi-select                  | Component: `<nas-multi-select>`                                                                                                       | `@naswerks/ui-kit/forms/multi-select`                                                                                 | `components/forms/multi-select.md`                                   |
| Autocomplete                  | Component: `<nas-combobox>`. The value is the text itself, and users can type their own.                                              | `@naswerks/ui-kit/forms/combobox`                                                                                     | `components/forms/combobox.md`                                       |
| Date                          | HTML: `<input type="date" class="input">`                                                                                             |                                                                                                                       | `components/forms/date-and-time.md`                                  |
| Date range                    | Component: `<nas-date-range>`                                                                                                         | `@naswerks/ui-kit/forms/date-range`                                                                                   | `components/forms/date-and-time.md`                                  |
| Calendar                      | Component: `<nas-calendar>`, or `<nas-calendar-range>` for a start and an end date                                                    | `@naswerks/ui-kit/forms/calendar`                                                                                     | `components/forms/date-and-time.md`                                  |
| Textarea                      | HTML: `<textarea class="textarea">`. Add the `nasGrow` directive to make it grow as the user types.                                   | `@naswerks/ui-kit`, for `NasGrow`                                                                                     | `components/forms/textarea.md`                                       |
| File upload                   | HTML: `<input type="file" class="file-input">`. Component: `<nas-file-drop>` for drag and drop, progress and file checks.             | `@naswerks/ui-kit`, for `NasFileDrop`                                                                                 | `components/forms/file-upload.md`                                    |
| Slider                        | HTML: `<input type="range" class="range">`                                                                                            |                                                                                                                       | `components/forms/input.md`                                          |
| Table with sorting and paging | Your own `<table class="table">` with the kit's directives: `[nasTable]`, `nasColumnSort` and `<nas-pagination>`                      | `@naswerks/ui-kit/table/source`, `@naswerks/ui-kit/table/sort`, `@naswerks/ui-kit`                                    | `guide/usage/tables.md`, then `components/data/table.md`             |
| Long table                    | Directives on your own table: `nasInfiniteScroll` or `nasVirtualRows`, and `nasStickyHeader`                                          | `@naswerks/ui-kit/table/infinite-scroll`, `@naswerks/ui-kit/table/virtual-rows`, `@naswerks/ui-kit/table/scroll-area` | `components/data/table-scrolling.md`                                 |
| Card                          | HTML: an element with daisyUI's `card` class                                                                                          |                                                                                                                       | `components/data/card.md`                                            |
| Badge                         | HTML: an element with daisyUI's `badge` class                                                                                         |                                                                                                                       | `components/data/badge.md`                                           |
| Stat                          | HTML: a `<dl>` with daisyUI's `stats` class                                                                                           |                                                                                                                       | `components/data/stat.md`                                            |
| Tabs                          | Component: `<nas-tabs>`, with `[nasTabPanel]` on the element that holds the open tab's content                                        | `@naswerks/ui-kit`                                                                                                    | `components/navigation/tabs.md`                                      |
| Accordion                     | HTML: `<details class="collapse">`                                                                                                    |                                                                                                                       | `components/data/accordion.md`                                       |
| Dialog                        | Component: `<nas-dialog>`                                                                                                             | `@naswerks/ui-kit`                                                                                                    | `components/overlays/dialog.md`                                      |
| Confirmation                  | Service: `inject(NasConfirm)`, then `ask()`                                                                                           | `@naswerks/ui-kit`                                                                                                    | `components/feedback/confirmation.md`                                |
| Side panel                    | Component: `<nas-side-panel>`                                                                                                         | `@naswerks/ui-kit`                                                                                                    | `components/overlays/side-panel.md`                                  |
| Popover                       | Directive: `[nasPopover]` on the button that opens it                                                                                 | `@naswerks/ui-kit/forms/popover`                                                                                      | `components/overlays/popover.md`                                     |
| Tooltip                       | Directive: `nasTooltip`                                                                                                               | `@naswerks/ui-kit`                                                                                                    | `components/actions/tooltip.md`                                      |
| Menu                          | Component: `<nas-menu>`. Directive: `[nasContextMenu]` for a right-click menu.                                                        | `@naswerks/ui-kit/forms/menu`                                                                                         | `components/actions/menu.md`                                         |
| Toast                         | Service: `inject(NasToast)`. The page needs `<nas-toast-host />` once, and the app shell already has it.                              | `@naswerks/ui-kit`                                                                                                    | `components/feedback/toast.md`                                       |
| Alert                         | HTML: daisyUI's `alert` class for a message with no buttons. Component: `<nas-alert-banner>` for one with buttons or a close button.  | `@naswerks/ui-kit`, for `NasAlertBanner`                                                                              | `components/feedback/alert.md`                                       |
| Loading                       | Component: `<nas-loading-spinner>`. HTML: daisyUI's `skeleton` class for a placeholder.                                               | `@naswerks/ui-kit`, for `NasLoadingSpinner`                                                                           | `components/feedback/loading.md`                                     |
| Empty state                   | Component: `<nas-empty-state>`                                                                                                        | `@naswerks/ui-kit`                                                                                                    | `components/feedback/empty-state.md`                                 |
| Progress                      | Component: `<nas-progress>`                                                                                                           | `@naswerks/ui-kit`                                                                                                    | `components/feedback/progress.md`                                    |
| Steps                         | Component: `<nas-steps>`                                                                                                              | `@naswerks/ui-kit`                                                                                                    | `components/data/steps.md`                                           |
| Tree                          | Component: `<nas-tree>`                                                                                                               | `@naswerks/ui-kit/lists/tree`                                                                                         | `components/data/tree.md`                                            |
| Page header                   | Component: `<nas-page-header>`                                                                                                        | `@naswerks/ui-kit`                                                                                                    | `components/navigation/page-header.md`                               |
| Breadcrumbs                   | Component: `<nas-page-header>`, which has breadcrumbs built in                                                                        | `@naswerks/ui-kit`                                                                                                    | `components/navigation/page-header.md`                               |
| Pagination                    | Component: `<nas-pagination>`                                                                                                         | `@naswerks/ui-kit`                                                                                                    | `components/navigation/pagination.md`                                |
| App shell with a sidebar      | Components: `<nas-shell>` with `<nas-sidebar>` and `<nas-navbar>`, set up with `provideNasShell`                                      | `@naswerks/ui-kit/shell`                                                                                              | `components/layout/app-shell.md`, `components/navigation/sidebar.md` |
| Theme switch                  | Component: `<nas-theme-menu>`, with your themes registered with `provideThemes`                                                       | `@naswerks/ui-kit/theme`                                                                                              | `components/layout/theme-menu.md`                                    |
| Dark mode                     | The theme menu switches between light and dark. For your own switch, use `NasThemeState`.                                             | `@naswerks/ui-kit/theme`                                                                                              | `guide/customize/dark-mode.md`                                       |

## Rules

**The stylesheet.** The main stylesheet needs these three lines, in this order:

```css
@import 'tailwindcss';
@plugin "daisyui";
@import '@naswerks/ui-kit/styles/ui-kit.css';
```

**Imports.** General components import from `@naswerks/ui-kit`. Form controls, tables, layouts and themes have their own import paths, and
each page states its own. Add every component and directive you use to the `imports` of your component. Angular ignores a directive that
isn't imported, without an error.

**A field around a control.** `<nas-field>` gives a control its label, hint and error message. The kit's own controls work inside a field
right away. A native `input`, `textarea` or `select` needs `nasFieldInput`.

```html
<nas-field label="Name" hint="As it prints on the invoice">
  <input nasFieldInput type="text" class="input w-full" [formField]="profile.name" />
</nas-field>
<nas-field label="Country">
  <nas-select [options]="countries" [formField]="profile.country" />
</nas-field>
```

Don't wrap a select, or any other control with a dropdown, in a `<label>`. Use `<nas-field>`, or set the control's own `label`.

**Forms.** Every form control works with signal forms, reactive forms, `ngModel` and `[(value)]`.

**A table is your own table.** Write a normal HTML `<table>` and add the features you need as directives. `tableSource` loads the rows and
keeps track of sorting, filters, selection and paging, and `[nasTable]` connects it to the table.

```html
<table class="table" [nasTable]="people.list">
  <thead>
    <tr>
      <th nasColumnSort="name">Name</th>
      <th>Team</th>
    </tr>
  </thead>
  <tbody>
    @for (row of people.list.rows(); track row.id) {
    <tr [nasTableRow]="row.id">
      <td>{{ row.name }}</td>
      <td>{{ row.team }}</td>
    </tr>
    }
  </tbody>
  <tbody nasTableState></tbody>
</table>
```

Each directive has its own import path: `@naswerks/ui-kit/table/source`, `@naswerks/ui-kit/table/sort`, `@naswerks/ui-kit/table/row` and
`@naswerks/ui-kit/table/state` for this table.

**daisyUI classes.** A daisyUI class is documented by daisyUI itself. The kit's pages for a class say what the kit's stylesheets change.
The `prefix` option of Tailwind CSS and daisyUI isn't supported.
