---
title: 'Number input'
description: 'An input for a number, with optional buttons to step it.'
order: 10
keywords:
  - 'number'
  - 'number input'
  - 'quantity'
  - 'stepper'
  - 'spin button'
  - 'decimal'
api:
  - 'NasNumberBox'
  - 'NasNumberRefusal'
parts:
  - name: 'number-box'
    desc: 'The input.'
  - name: 'number-box-group'
    desc: 'The element around the input and its buttons.'
  - name: 'number-box-decrease'
    desc: 'The button that decreases the number.'
  - name: 'number-box-increase'
    desc: 'The button that increases the number.'
testIds:
  - name: '{id}'
    desc: 'The input.'
  - name: '{id}-decrease'
    desc: 'The button that decreases the number.'
  - name: '{id}-increase'
    desc: 'The button that increases the number.'
kind: 'part'
since: '0.10.0'
changed: '0.11.0'
card:
  example: 'number-box-stepper'
---

> [!NOTE]
> The value is a number, or `null` when the input is empty. For an amount of money, use the [money input](money-input.md).

## Usage

Only digits can be typed, and the arrow keys change the number by one.

```example
number-box-whole
```

Set `[min]="0"` to block negative numbers. `min` and `max` don't show an error, so check them in your form too. Use `digits` to limit how
many digits can be typed.

## Decimals

Set `decimals` to allow digits after the decimal point, and `step` to change how much the arrow keys add.

```example
number-box-decimals
```

To show a unit or separators after the user leaves the input, pass a `format` function, as this example does. While the user types, the input
shows the plain number.

## Stepper

Add `stepper` to show a button on each side of the input.

```example
number-box-stepper
```

Each button is disabled when the number reaches `min` or `max`. The buttons are left out of the tab order because the arrow keys already
change the number, and a click on one leaves the focus where it is.

## Say why a key was refused

The input shows no message when it refuses what the user typed or pasted. To show your own, listen to `refused`. It fires with the
reason: `'not-a-number'`, `'minus'`, `'digits'` or `'decimals'`.

```example
number-box-refused
```

The example shows the reason as the field's hint, and repeats it in an element with `role="status"` so that screen readers hear it.

Typing isn't held to `min` and `max` on purpose. They are your form's rule, and its error tells the user when the number is out of
range.

## Keyboard

Only digits, a decimal point and a minus sign can be typed. Pasting a number with separators also works.

| Key                   | What it does                              |
| --------------------- | ----------------------------------------- |
| Up and Down           | Change the number by one `step`.          |
| Page Up and Page Down | Change the number by ten steps.           |
| Home and End          | Go to `min` and `max`, when they are set. |

A step never goes past `min` or `max`. Without `min` or `max`, Home and End move in the text as usual.

## Accessibility

It's a `spinbutton` named by its label, with its number and its `min` and `max`. Each button has a name. Phones show the number keypad when
`min` is 0 or more, because the keypad has no minus sign.
