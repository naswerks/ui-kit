---
title: 'Steps'
description: 'Shows progress through a process with several steps.'
order: 14
keywords:
  - 'steps'
  - 'stepper'
  - 'progress'
  - 'wizard'
  - 'approval'
  - 'timeline'
api:
  - 'NasSteps'
  - 'NasStep'
  - 'NasStepState'
parts:
  - name: 'steps'
    desc: 'The ordered list.'
  - name: 'step'
    desc: 'One step. Its state is in `data-state`.'
  - name: 'step-label'
    desc: 'The label of a step.'
  - name: 'step-reason'
    desc: 'Why a step is blocked or failed.'
testIds:
  - name: '{id}'
    desc: 'The list.'
  - name: '{id}-step-{step id}'
    desc: 'A step.'
kind: 'part'
since: '0.4.0'
card:
  example: 'steps-approval'
  scale: 0.6
---

> [!NOTE]
> Steps only show progress and can't be clicked. To move between steps, add Back and Next buttons or use the
> [wizard layout](../layout/page-layouts.md#wizard-frame).

Steps run across the page and scroll sideways if there are too many. Set `orientation="vertical"` to stack them, or `"responsive"` to stack
them only on phones.

## Approval

A step can be done, current, upcoming, blocked or failed. Blocked and failed steps can show a reason.

```example
steps-approval
```

## Vertical

```example
steps-wizard
```

## Accessibility

Screen readers hear the state after each label, such as "done" or "blocked". To change the text, use `provideUiKit({ words: { steps } })`.
