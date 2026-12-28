---
title: 'Toast'
kind: 'api'
description: 'Shows a short message at the bottom of the screen.'
order: 2
keywords:
  - 'toast'
  - 'snackbar'
  - 'notification'
  - 'progress'
  - 'flash message'
api:
  - 'NasToast'
  - 'NasToastHost'
  - 'NasToastOptions'
  - 'NasToastKind'
  - 'NasShownToast'
parts:
  - name: 'toast-stack'
    desc: 'The toasts on screen.'
  - name: 'toast'
    desc: 'One toast.'
  - name: 'toast-progress'
    desc: 'The progress bar of a loading toast.'
  - name: 'toast-close'
    desc: 'The close button.'
  - name: 'toast-message'
    desc: 'The text.'
  - name: 'toast-press'
    desc: 'The text, when it can be clicked.'
  - name: 'toast-link'
    desc: 'The link next to the text.'
  - name: 'toast-action'
    desc: 'The button next to the text.'
testIds:
  - name: '{host id}'
    desc: 'All the toasts, using the `testId` of `nas-toast-host`.'
  - name: '{id}'
    desc: 'A toast.'
  - name: '{id}-close'
    desc: 'The close button.'
  - name: '{id}-action'
    desc: 'The button next to the text.'
since: '0.2.0'
---

> [!IMPORTANT]
> Toasts need `<nas-toast-host />` on the page. The [app shell](../layout/app-shell.md#app-shell) already has it. Without the shell, add it once to your root
> component.

```ts
import { Component, inject } from '@angular/core';
import { NasToast } from '@naswerks/ui-kit';

@Component({
  selector: 'app-report-actions',
  template: `
    <button type="button" class="btn" (click)="save()">Save</button>
    <button type="button" class="btn" (click)="importFiles()">Import</button>
  `,
})
export class ReportActions {
  private readonly toast = inject(NasToast);

  protected save(): void {
    this.toast.success('Report saved', { action: { label: 'Undo', run: () => this.toast.info('Undone') } });
  }

  protected async importFiles(): Promise<void> {
    const id = this.toast.show({ kind: 'waiting', message: 'Importing 0 of 3', stillRunningAfterMs: 30_000 });
    try {
      for (const file of [1, 2, 3]) {
        await fetch(`/import/${file}`, { method: 'POST' });
        this.toast.update(id, { message: `Importing ${file} of 3` });
      }
      this.toast.update(id, { kind: 'success', message: 'Imported 3 files' });
    } catch {
      this.toast.update(id, { kind: 'error', message: 'The import stopped' });
    }
  }
}
```

## Types

Click each button. The import shows its progress and then the result.

```example
toast-kinds
```

Toasts close after 5 seconds, unless the user hovers or focuses them. Errors stay until they're closed. A `waiting` toast stays until you give it a
result or the user closes it. If they closed it, `update` returns `false`, so show the result in a new toast. You can change the times with [`provideUiKit`](../../guide/customize/customize.md#behavior).

Toasts also work while a dialog is open.

## Accessibility

Screen readers read every toast, and errors are read right away. Toasts never take focus.
