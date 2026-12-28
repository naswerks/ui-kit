---
title: 'Leave guard'
kind: 'api'
description: 'Warns users before they leave a page with unsaved changes.'
order: 6
keywords:
  - 'unsaved changes'
  - 'canDeactivate'
  - 'beforeunload'
  - 'route guard'
api:
  - 'injectLeaveGuard'
  - 'confirmLeave'
  - 'NasLeaveGuard'
  - 'NasLeaveGuardOptions'
  - 'NasLeavePage'
status: 'experimental'
since: '0.4.0'
---

Create the guard in your page with a function that says if there are unsaved changes, then add `confirmLeave` to the route:

```ts
import { signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import type { Routes } from '@angular/router';
import { confirmLeave, injectLeaveGuard, type NasLeavePage } from '@naswerks/ui-kit/layouts';

export class InvoiceEditor implements NasLeavePage {
  protected readonly form = form(signal({ customer: '', amount: 0 }));
  readonly leaveGuard = injectLeaveGuard(() => this.form().dirty());
}

export const ROUTES: Routes = [{ path: 'invoices/:id', component: InvoiceEditor, canDeactivate: [confirmLeave] }];
```

If the user goes to another page in your app, they see a dialog with Leave and Cancel. If they close the tab or reload, they see the browser's own
warning.

It works with any type of form. For a reactive form, use `() => this.form.dirty`. You can change the text with `words.leave`.

The dialog's test ID is `leave`. If you have two guards on one page, give each its own ID with
`injectLeaveGuard(unsaved, { testId: 'invoice-leave' })`. `confirmLeave` only asks the guard in the field `leaveGuard`, so call `ask()` on the
other one yourself.
