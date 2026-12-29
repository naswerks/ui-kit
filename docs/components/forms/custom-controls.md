---
title: 'Custom controls'
description: 'Build your own form control or dropdown that works like the others.'
order: 14
keywords:
  - 'list'
  - 'panel'
  - 'listbox'
  - 'row template'
  - 'option'
  - 'form control'
  - 'FormValueControl'
  - 'value door'
  - 'automation'
  - 'custom control'
  - 'field'
  - 'interface'
  - 'list panel'
  - 'form control basics'
  - 'nas_field_control'
api:
  - 'NasListPanel'
  - 'NasListPoint'
  - 'NasListWidth'
  - 'NasListDismiss'
  - 'NasOptionList'
  - 'NasOptionRow'
  - 'NasRow'
  - 'NasRowContext'
  - 'NasPickerInputs'
  - 'NasListLead'
  - 'leadRowId'
  - 'NasControlState'
  - 'NasOption'
  - 'NasOptionBadge'
  - 'NasOptionGroup'
  - 'NasPickerKey'
  - 'NasPickerPlacement'
  - 'NasPickerSize'
  - 'NasPickerVariant'
  - 'badgeClass'
  - 'groupOptions'
  - 'optionId'
  - 'NAS_VALUE_CONTROL'
  - 'NasValueControl'
  - 'NAS_FIELD_CONTROL'
  - 'NasFieldControl'
  - 'NasFieldStatus'
  - 'NasFieldError'
  - 'NasFieldFrames'
  - 'NasFieldFrame'
slots:
  - name: '[panel-search]'
    desc: 'List panel: a search input at the top of the list.'
parts:
  - name: 'option-check'
    desc: 'The check next to a selected option.'
  - name: 'list-empty'
    desc: 'The message when there are no options.'
  - name: 'list-cut'
    desc: 'How many more options there are.'
  - name: 'list-all'
    desc: 'An extra option at the top, such as Select all.'
  - name: 'list-busy'
    desc: 'The loading message.'
  - name: 'list-failed'
    desc: 'The error message.'
  - name: 'list-retry'
    desc: 'The Retry button.'
  - name: 'list-search-panel'
    desc: 'The dropdown when it has a search input.'
  - name: 'option-label'
    desc: 'The label of an option.'
  - name: 'option-note'
    desc: "The note of an option, or why it's disabled."
  - name: 'menu-group'
    desc: 'The items under one heading of a menu.'
  - name: 'menu-icon'
    desc: 'The icon of a menu item.'
  - name: 'menu-check'
    desc: 'The check next to a selected menu item.'
  - name: 'menu-separator'
    desc: 'The line between two items of a menu.'
  - name: 'menu-submenu'
    desc: 'A submenu.'
tokens:
  - name: '--nas-z-popover'
    desc: 'List panel: the stacking order of the list.'
testIds:
  - name: '{id}-panel'
    desc: 'List panel: the list.'
  - name: '{id}-option-{key}'
    desc: 'List panel: an option.'
  - name: '{id}-panel-{key}'
    desc: 'List panel: a submenu.'
  - name: '{id}-all'
    desc: 'List panel: the extra option at the top.'
  - name: '{id}-retry'
    desc: 'List panel: the Retry button.'
kind: 'part'
since: '0.1.0'
changed: '0.6.0'
---

## List panel

The dropdown list used by the select, combobox, multi-select and menu.

You usually don't use this directly. It's here for building your own dropdown, and for changing how options look in the others. It's still
`experimental`, so it may change.

### Change how options look

Put an `<ng-template nasRow>` inside any select, combobox, multi-select or menu:

```html
<ng-template nasRow let-option let-selected="selected">
  <span class="font-medium">{{ option.label }}</span>
</ng-template>
```

To change the style of every dropdown in your app, use `provideUiKit({ looks: { listPanel } })`.

### Options

- `lead` adds an extra option at the top, such as Select all.
- `search` makes room for your own search input in `[panel-search]`.
- `busy` shows a loading message at the end of the list.
- `failed` shows an error message with a Retry button, which emits `retry`.

## Form control basics

What all form controls have in common, and how options work.

Every form control has the same inputs for its state, such as `disabled` and `required`, and the same outputs, such as `committed`.
[Forms](../../guide/usage/forms.md) shows how to use them.

### Options

The select, multi-select and combobox all use the same type of options:

```ts
import type { NasOption } from '@naswerks/ui-kit/forms/common';

export const PLANS: NasOption<string>[] = [
  { value: 'standard', label: 'Standard', group: 'Monthly', badges: [{ text: 'default', tone: 'primary' }] },
  { value: 'plus', label: 'Plus', group: 'Monthly', note: 'Five more users' },
  { value: 'yearly', label: 'Yearly', group: 'Yearly', disabled: true, disabledReason: 'not offered here' },
];
```

### Set a value from code

Tests, or an assistant that fills in a form, can find a control on the page and set its value. The control then behaves as if a user had picked
it:

<!-- code
import type { ComponentFixture } from '@angular/core/testing';
declare const fixture: ComponentFixture<unknown>;
-->

```ts
import { By } from '@angular/platform-browser';
import { NAS_VALUE_CONTROL } from '@naswerks/ui-kit';

const control = fixture.debugElement.query(By.css('nas-select')).injector.get(NAS_VALUE_CONTROL);
control.writeValueText('Plus'); // true: picked as a person picks, so committed and touch fire
```

On a multi-select or a tree, it switches that option on or off, so calling it twice undoes it.

## Fields

Makes your own control work inside a field.

The kit's controls already have this, and native inputs get it from `nasFieldInput`. You only need it for a control you build yourself.

```ts
import { Component, computed, ElementRef, input, model, viewChild } from '@angular/core';
import { NAS_FIELD_CONTROL, NasFieldFrames, type NasFieldControl, type NasFieldError, type NasFieldStatus } from '@naswerks/ui-kit';

@Component({
  selector: 'app-stars',
  providers: [{ provide: NAS_FIELD_CONTROL, useExisting: Stars }],
  templateUrl: './stars.html',
})
export class Stars implements NasFieldControl {
  readonly value = model(0);
  readonly required = input(false);
  readonly invalid = input(false);
  readonly touched = model(false);
  readonly dirty = input(false);
  readonly disabled = input(false);
  readonly errors = input<readonly NasFieldError[]>([]);
  private readonly button = viewChild.required<ElementRef<HTMLElement>>('button');

  readonly fieldFrames = new NasFieldFrames();
  /** Bind it in the template: `[attr.aria-invalid]="errorShown() || null"`. */
  protected readonly errorShown = computed(() => this.fieldFrames.errorShown() ?? (this.invalid() && this.touched()));

  readonly fieldStatus = computed<NasFieldStatus>(() => ({
    required: this.required(),
    invalid: this.invalid(),
    touched: this.touched(),
    dirty: this.dirty(),
    disabled: this.disabled(),
    errors: this.errors(),
    disabledReasons: [],
    displayText: `${this.value()} stars`,
  }));
  focusTarget(): HTMLElement | null {
    return this.button().nativeElement;
  }
}
```

- If your control has several inputs, return the element around them from `labelTarget()`. The label then names the whole group.
- `fieldFrames.errorShown()` tells you when the field shows its error, so your control can show it at the same time. If your
  control has one of the kit's inside it, pass `errorShown()` to it as both `invalid` and `touched`.
- Set `readonly` in `fieldStatus` to hide the clear button.

## Keyboard

The arrow keys move through the options and Enter picks one. Escape and Tab emit `dismiss`, so you can close the list.

## Accessibility

It's a `listbox`, and headings group the options below them. It also works inside a modal dialog.
