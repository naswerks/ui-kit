---
title: 'Testing helpers'
kind: 'api'
description: 'Functions that make the components easier to use in unit tests.'
order: 4
keywords:
  - 'testing'
  - 'jsdom'
  - 'vitest'
  - 'drivers'
  - 'stand-ins'
api:
  - 'installJsdomStandIns'
  - 'NAS_KEY'
  - 'pressKey'
  - 'openPopover'
  - 'onPage'
  - 'openSelect'
  - 'pickInSelect'
  - 'selectRows'
  - 'selectState'
  - 'selectStateOf'
  - 'selectedLabel'
  - 'NasSelectRow'
  - 'NasSelectState'
  - 'multiSelectChips'
  - 'multiSelectRows'
  - 'openMultiSelect'
  - 'removeFromMultiSelect'
  - 'toggleInMultiSelect'
  - 'NasMultiSelectRow'
  - 'fakeScreen'
  - 'NasFakeScreen'
  - 'NasScreenShape'
  - 'NAS_PHONE'
  - 'NAS_DESKTOP'
  - 'NAS_LANDSCAPE'
since: '0.1.0'
changed: '0.10.0'
---

> [!NOTE]
> Import them from `@naswerks/ui-kit/testing`, only in tests. Call `installJsdomStandIns()` once in your test setup.

## Usage

<!-- code
// in './plan-picker'
export declare class PlanPicker {}
-->

```ts
import { TestBed } from '@angular/core/testing';
import { NAS_PHONE, fakeScreen, openSelect, pickInSelect, selectRows, selectedLabel } from '@naswerks/ui-kit/testing';
import { PlanPicker } from './plan-picker';

it('picks a plan as a person does', async () => {
  const screen = fakeScreen(NAS_PHONE);
  const fixture = TestBed.createComponent(PlanPicker);
  const settle = () => fixture.whenStable();
  await settle();

  openSelect(fixture.nativeElement);
  await settle();
  expect(selectRows(fixture.nativeElement).map((row) => row.label)).toEqual(['Standard', 'Plus']);

  await pickInSelect(fixture.nativeElement, 'Plus', settle);
  await settle();
  expect(selectedLabel(fixture.nativeElement)).toBe('Plus');
  screen.restore();
});
```

`selectRows` and `multiSelectRows` return the options in an open list. `multiSelectChips` returns the selected ones shown on the button, or
an empty list if the button shows a count. `removeFromMultiSelect` clicks the remove button of a selected option.
