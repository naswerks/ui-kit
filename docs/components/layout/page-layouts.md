---
title: 'Page layouts'
description: 'Ready-made layouts for lists, settings, reports, editors, dashboards, wizards and messages.'
order: 2
keywords:
  - 'list page'
  - 'page layout'
  - 'toolbar'
  - 'selection bar'
  - 'settings page'
  - 'edit page'
  - 'report'
  - 'export'
  - 'filters'
  - 'editor'
  - 'record'
  - 'autosave'
  - 'save state'
  - 'sections'
  - 'dashboard'
  - 'cards'
  - 'grid'
  - 'overview'
  - 'wizard'
  - 'stepper'
  - 'steps'
  - 'multi-step form'
  - 'message'
  - 'not found'
  - 'no access'
  - 'done'
  - 'list frame'
  - 'settings frame'
  - 'report frame'
  - 'editor frame'
  - 'dashboard frame'
  - 'wizard frame'
  - 'message frame'
api:
  - 'NasListFrame'
  - 'NasSettingsFrame'
  - 'NasReportFrame'
  - 'NasEditorFrame'
  - 'NasSaveState'
  - 'NasFrameSection'
  - 'NasDashboardFrame'
  - 'NasWizardFrame'
  - 'NasWizardStep'
  - 'NasMessageFrame'
slots:
  - name: '*'
    desc: 'List frame: the list, which scrolls. Settings frame: the settings, which scroll. Report frame: the table, which scrolls. Editor frame: the sections, which scroll. Dashboard frame: the cards. Wizard frame: the current step.'
  - name: '[frame-actions]'
    desc: 'List frame: buttons in the header. Settings frame: buttons in the header, with Save first. Report frame: buttons in the header, such as Export. Editor frame: buttons in the header. Dashboard frame: buttons in the header. Message frame: a button under the message.'
  - name: '[frame-selection]'
    desc: 'List frame: a bar for the selected rows, above the list.'
  - name: '[frame-toolbar]'
    desc: 'List frame: search and filters, above the list.'
  - name: '[frame-filters]'
    desc: 'Report frame: filters above the table. Dashboard frame: filters above the cards.'
  - name: '[frame-side]'
    desc: 'Report frame: a side column. It moves below the table on small screens. Editor frame: a side column. It moves below the content on small screens.'
  - name: '[frame-moves]'
    desc: 'Wizard frame: your own footer, in place of the Back and Next buttons.'
parts:
  - name: 'frame-toolbar'
    desc: 'The toolbar.'
  - name: 'frame-selection'
    desc: 'The selection bar.'
  - name: 'frame-body'
    desc: 'List frame: the list, which scrolls. Settings frame: the settings, which scroll. Report frame: the table, which scrolls. Editor frame: the content, which scrolls. Wizard frame: the current step.'
  - name: 'frame-filters'
    desc: 'Report frame: the filters. Dashboard frame: the filters.'
  - name: 'frame-columns'
    desc: 'Report frame: the table and the side column. Editor frame: the content and the side column.'
  - name: 'frame-side'
    desc: 'Report frame: the side column. Editor frame: the side column.'
  - name: 'frame-save'
    desc: 'The save status.'
  - name: 'frame-sections'
    desc: 'The links to each section.'
  - name: 'frame-cards'
    desc: 'The cards.'
  - name: 'frame-steps'
    desc: 'The steps.'
  - name: 'frame-moves'
    desc: 'The Back and Next buttons.'
  - name: 'message-frame'
    desc: 'The layout.'
  - name: 'message-text'
    desc: 'The message.'
  - name: 'message-action'
    desc: 'Your button.'
testIds:
  - name: '{id}'
    desc: 'Report frame: the title. Editor frame: the title. Dashboard frame: the title. Wizard frame: the title.'
  - name: '{id}-save'
    desc: 'Editor frame: the save status.'
  - name: '{id}-section-{section id}'
    desc: 'Editor frame: a link to a section.'
  - name: '{id}-body'
    desc: 'Wizard frame: the current step.'
  - name: '{id}-back'
    desc: 'Wizard frame: the Back button.'
  - name: '{id}-next'
    desc: 'Wizard frame: the Next button, or Finish on the last step.'
kind: 'part'
since: '0.2.0'
changed: '0.10.0'
card:
  example: 'list-frame-invoices'
  scale: 0.45
---

## List frame

A page layout for a list or table, with search, filters and bulk actions.

The layout fills the height of its container, and only the list scrolls.

### Invoices

Use the buttons to see the loading, error, empty and no-access states.

```example
list-frame-invoices
```

## Settings frame

A page layout for settings, with a back button.

The back button goes to the last breadcrumb that has a link. Put your Save button in `[frame-actions]`.

### Profile

```example
settings-frame-profile
```

## Report frame

A page layout for a report, with filters, a table and a side column.

### Sales

```example
report-frame-sales
```

## Editor frame

A page layout for editing one record, with sections and a save status.

List your sections in `sections`, and give each section's element the same `id` and `tabindex="-1"`. To warn users about unsaved changes, add
the [leave guard](leave-guard.md).

### Invoice

Change a field to see the save status update, or click a section's name to jump to it.

```example
editor-frame-invoice
```

## Dashboard frame

A page layout for a dashboard of cards.

The cards rearrange to fit the width of the window.

```example
dashboard-frame-today
```

## Wizard frame

A page layout for a task with several steps, with Back and Next buttons.

Use a `@switch` on `step` to show the content of the current step. To warn users who leave halfway, add the
[leave guard](leave-guard.md).

To use your own footer, add an element with `frame-moves`. It takes the place of the Back and Next buttons, and its buttons call
`back()` and `next()`:

<!-- code
  readonly steps = [
    { id: 'file', label: 'File' },
    { id: 'check', label: 'Check' },
  ];
  canContinue(): boolean {
    return true;
  }
-->

```html
<nas-wizard-frame #wizard heading="Import" [steps]="steps">
  <p>The current step</p>
  <div frame-moves class="flex justify-center">
    <button type="button" class="btn btn-primary" [disabled]="!canContinue()" (click)="wizard.next()">Continue</button>
  </div>
</nas-wizard-frame>
```

### New project

Click Next without a name to see what's missing.

```example
wizard-frame-project
```

## Message frame

A full page for one message, such as "Page not found".

### Deleted record

```example
message-frame-gone
```

## Keyboard

**Editor frame.** Tab moves through the section links. Enter jumps to a section and moves focus there.

**Wizard frame.** Focus moves to the new step after each move.

## Accessibility

**List frame.** The title is an `<h1>`.

**Settings frame.** The title is an `<h1>`.

**Report frame.** The title is an `<h1>`, and the side column is an `<aside>`.

**Editor frame.** Screen readers hear when the save status changes.

**Dashboard frame.** The title is an `<h1>`.

**Wizard frame.** Screen readers hear the name of each new step. If Next isn't available yet, its tooltip says why.

**Message frame.** Screen readers read the message when the page opens. Set `role="alert"` to have it read right away, or `null` to turn that off.
