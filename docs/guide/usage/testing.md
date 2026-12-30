---
title: 'Testing'
description: 'Find and use the components in your unit and end-to-end tests.'
order: 6
keywords:
  - 'testing'
  - 'test id'
  - 'data-testid'
  - 'data-part'
  - 'jsdom'
  - 'end to end'
  - 'playwright'
---

The components work with any test tool. There are three ways to find them.

## By role

This is the best choice, because it also checks what a screen reader hears. A select is a `combobox` named "Plan: Standard", for example, and
the next button of the pagination is a button named "Next page". Each component's page lists its roles and names.

## By test ID

Set `testId` on a component to add a test ID to it. The pieces inside get the same ID with a suffix:

| Element                  | Test ID             |
| ------------------------ | ------------------- |
| The component            | `{id}`              |
| A dropdown's list        | `{id}-panel`        |
| An option                | `{id}-option-{key}` |
| A dialog's heading       | `{id}-title`        |
| A dialog's close button  | `{id}-close`        |
| A dialog's Cancel button | `{id}-cancel`       |

An option's key is its value, with `_` in place of spaces. To use an attribute other than `data-testid`, set it with
`provideUiKit({ testIdAttribute: 'data-test' })`.

## By data-part

Every piece inside a component has a `data-part`, such as `select-trigger` or `option-note`. Each component's page lists them.

## Wait for data

A [table](../../components/data/table.md) and a [page state](../../components/feedback/page-state.md) say when their data has arrived, so a
test waits for that and not for a fixed time:

| Element                | What it has                                                                            |
| ---------------------- | -------------------------------------------------------------------------------------- |
| `table[nasTable]`      | `aria-busy="true"` while it loads or refreshes.                                        |
| `tbody[nasTableState]` | `data-state`: `loading`, `empty`, `error` or `denied`. It has none once the rows show. |
| `nas-page-state`       | `data-state`: `loading`, `content`, `empty`, `error` or `denied`.                      |

With Playwright, for a table with the test ID `orders`:

```ts
import { expect, type Page } from '@playwright/test';

export async function ordersLoaded(page: Page): Promise<void> {
  await expect(page.getByTestId('orders')).not.toHaveAttribute('aria-busy', 'true');
}
```

To open every page of your app at desktop and phone size, see [Check every page](check-every-page.md).

## Unit tests

jsdom doesn't support dialogs, popovers or layout. Call `installJsdomStandIns()` once in your test setup to fill them in. The
[testing helpers](../../components/utilities/testing.md) also have functions such as `openSelect` and `pickInSelect`, and `fakeScreen` to test how
a component looks on a phone.
