---
title: 'Confirmation'
kind: 'api'
description: 'Asks the user to confirm an action, then runs it.'
order: 3
keywords:
  - 'confirm'
  - 'are you sure'
  - 'delete'
  - 'type to confirm'
  - 'dialog'
api:
  - 'NasConfirm'
  - 'NasConfirmOptions'
  - 'NasConfirmOutcome'
parts:
  - name: 'confirm-body'
    desc: 'The question and its details.'
  - name: 'confirm-affected'
    desc: 'The list of what else is affected.'
  - name: 'confirm-more'
    desc: 'The button that shows the rest of the list.'
  - name: 'confirm-phrase'
    desc: 'The input for the text to type.'
  - name: 'confirm-loading'
    desc: 'The loading message.'
  - name: 'confirm-failure'
    desc: 'The error message.'
  - name: 'confirm-act'
    desc: 'The button that runs the action.'
  - name: 'confirm-cancel'
    desc: 'The Cancel button.'
testIds:
  - name: '{id}'
    desc: 'The confirmation.'
  - name: '{id}-confirm'
    desc: 'The button that runs the action.'
  - name: '{id}-cancel'
    desc: 'The Cancel button.'
  - name: '{id}-phrase'
    desc: 'The input for the text to type.'
since: '0.2.0'
changed: '0.11.0'
---

> [!NOTE]
> Pass the action as `run`. The dialog stays open while it runs. If it fails, the user sees the error and can try again.

```ts
import { HttpClient } from '@angular/common/http';
import { Component, inject, input } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NasConfirm, NasToast } from '@naswerks/ui-kit';

interface Tag {
  readonly id: string;
  readonly name: string;
  readonly views: readonly string[];
}

@Component({
  selector: 'app-delete-tag',
  template: `<button type="button" class="btn btn-outline btn-error" (click)="remove()">Delete</button>`,
})
export class DeleteTag {
  readonly tag = input.required<Tag>();
  private readonly confirm = inject(NasConfirm);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(NasToast);

  protected async remove(): Promise<void> {
    const tag = this.tag();
    const outcome = await this.confirm.ask({
      heading: 'Delete the tag',
      context: tag.name,
      body: 'Every view that uses it loses it.',
      act: 'Delete',
      danger: true,
      affected: tag.views,
      run: () => firstValueFrom(this.http.delete(`/tags/${tag.id}`)),
    });
    if (outcome.confirmed) this.toast.success('Deleted');
  }
}
```

## Delete

The first try fails, so you can see the error. The other button asks you to type a phrase.

```example
confirm-delete
```

## Options

- `affected` lists what else the action changes. It shows the first five, with a button for the rest.
- `phrase` is a text the user has to type first, such as the name of the item. With `phraseAnyCase`, capital and small letters both
  match.
- `ready` keeps the button disabled until something has loaded.
- `body` is the text of the question, or a template.

If you ask the same question in several places, wrap it in a [small service](../../guide/usage/recipes.md#confirm-before-deleting).

## Keyboard

Focus moves into the dialog and back when it closes. Escape cancels, unless the action is running.
