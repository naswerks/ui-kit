---
title: 'Money input'
description: 'An input for an amount of money.'
order: 11
keywords:
  - 'money'
  - 'currency'
  - 'amount'
  - 'price'
  - 'number input'
api:
  - 'NasMoneyBox'
parts:
  - name: 'money-box'
    desc: 'The input.'
testIds:
  - name: '{id}'
    desc: 'The input.'
kind: 'part'
since: '0.4.0'
changed: '0.11.0'
card:
  example: 'money-box-price'
---

> [!NOTE]
> The value is a number, and it doesn't show a currency symbol by default. To add one, pass a `format` function, or set it for every money input
> with `provideUiKit({ formats: { money } })`.

## Price

Type an amount and leave the input to see it formatted.

```example
money-box-price
```

Use `digits` and `decimals` to limit how much can be typed. Set `[min]="0"` to block negative amounts. `min` and `max` don't show an error, so
check them in your form too.

The input shows no message when it refuses a key. Listen to `refused` to show your own, as the
[number input](number-input.md#say-why-a-key-was-refused) does.

## Keyboard

Only digits, a decimal point and a minus sign can be typed. Pasting an amount with separators or a currency symbol also works.

## Accessibility

It's a text input named by its label. Phones show the number keypad.
