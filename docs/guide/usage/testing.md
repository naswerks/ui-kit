---
title: 'Testing'
description: 'Find and use the components in your unit and end-to-end tests.'
order: 5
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

## Unit tests

jsdom doesn't support dialogs, popovers or layout. Call `installJsdomStandIns()` once in your test setup to fill them in. The
[testing helpers](../../components/utilities/testing.md) also have functions such as `openSelect` and `pickInSelect`, and `fakeScreen` to test how
a component looks on a phone.
