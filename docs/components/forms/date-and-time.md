---
title: 'Date and time'
description: 'A date input, a calendar for one day or a range, a date picker and a date range.'
order: 7
keywords:
  - 'date'
  - 'time'
  - 'date input'
  - 'calendar'
  - 'date picker'
  - 'datepicker'
  - 'date range'
  - 'range picker'
  - 'disabled days'
  - 'min max'
  - 'from to'
  - 'period'
api:
  - 'NasCalendar'
  - 'NasCalendarRange'
  - 'NasDateRange'
  - 'NasDateRangeValue'
  - 'NasDateRangePreset'
parts:
  - name: 'calendar'
    desc: 'The calendar: its heading, its buttons and its days.'
  - name: 'calendar-previous'
    desc: 'The button for the month before.'
  - name: 'calendar-heading'
    desc: 'The month and year.'
  - name: 'calendar-next'
    desc: 'The button for the month after.'
  - name: 'calendar-grid'
    desc: 'The grid of days.'
  - name: 'calendar-day'
    desc: 'A day.'
  - name: 'date-range'
    desc: 'The inputs and buttons of the date range.'
  - name: 'date-range-from'
    desc: 'The From input.'
  - name: 'date-range-to'
    desc: 'The To input.'
  - name: 'date-range-presets'
    desc: 'The buttons for common ranges.'
  - name: 'date-range-order'
    desc: 'The message shown when To is before From.'
testIds:
  - name: '{id}'
    desc: 'The calendar.'
  - name: '{id}-previous'
    desc: 'The button for the month before.'
  - name: '{id}-next'
    desc: 'The button for the month after.'
  - name: '{id}-day-{yyyy-mm-dd}'
    desc: 'A day of the calendar, by its date.'
  - name: '{id}-from'
    desc: 'The From input of the date range.'
  - name: '{id}-to'
    desc: 'The To input of the date range.'
  - name: '{id}-preset-{preset id}'
    desc: 'A button for a common range.'
kind: 'part'
since: '0.4.0'
changed: '0.11.0'
card:
  example: 'calendar-day'
  scale: 0.62
---

> [!NOTE]
> A day is a string in the form `yyyy-mm-dd`, the same form the browser's date input uses. The calendars and the date range work with signal
> forms, reactive forms, `ngModel` and `[(value)]`.

## Date input

The browser's own date input, with daisyUI's `input` class.

```example
date-input-native
```

It comes with a calendar, keyboard support and the user's own language. Use `type="time"` for a time.

### A date and a time

`type="datetime-local"` takes a date and a time in one input:

```example
date-input-datetime
```

The value has no time zone: `2026-03-17T09:30`. Show the zone next to the input if your users are in more than one.

## Calendar

A month of days that stays open on the page, for picking one day.

```example
calendar-day
```

`value` is the picked day, or `null`. The names of the month and the weekdays, and the first day of the week, follow your app's `LOCALE_ID`.

The calendar shows the month of the value, or the current month. Set `month` to show another one, in the form `yyyy-mm`. Bind `[(month)]` to
know which month the user is looking at. On a page rendered on a server, today is marked once the page runs in the browser.

## Limits and closed days

Set `min` and `max` to the first and last day that can be picked. For any other day, pass `dayDisabled` a function that takes a day and returns
`true` if it can't be picked.

Sundays are closed here.

```example
calendar-limits
```

A value set from your code isn't checked against the limits, so check them in your form too. With `[formField]`, close the days with
`dayDisabled` and add the same rule to the form.

## Range

`NasCalendarRange` is the same calendar for picking a start and an end day.

```example
calendar-range
```

The first click sets the start and the second sets the end. A click before the start, or a click after both are set, starts a new range. The
days up to the pointer are tinted until the end is set.

The value is `{ from, to }`, the same as the [date range](#date-range). The first click fires `typing`, and the second fires `committed`.

## Date picker

A calendar in a [popover](../overlays/popover.md) is a date picker.

```example
calendar-picker
```

Close the popover when the calendar fires `committed`. Move focus to the calendar when the popover opens, so the arrow keys work right away.

## Date range

Two date inputs for a start and end date, with buttons for common ranges.

```example
date-range-report
```

It uses the browser's own date inputs, so dates look the way your users expect. Either date can be empty.

### With times

Set `time` to add a time to each date. Times don't include a time zone.

```example
date-range-times
```

If To is before From, the component shows a message, and your form decides whether to accept it. A date that is only half typed makes the form
invalid until it's complete. Users can also type a date outside `min` and `max`, so check those in your form.

## Keyboard

**Date input.** The browser's own shortcuts work.

**Calendar.** The grid of days is one Tab stop, after the two buttons. Focus stays on the same day of the month when the month changes. The
arrow keys also move across a day that can't be picked. In right-to-left languages, Left and Right swap.

| Key                                   | What it does                              |
| ------------------------------------- | ----------------------------------------- |
| Arrow keys                            | Move by a day or by a week.               |
| Home and End                          | Go to the first and last day of the week. |
| Page Up and Page Down                 | Show the month before and the one after.  |
| Shift + Page Up and Shift + Page Down | Go back and forward a year.               |
| Enter or Space                        | Picks the day.                            |

**Calendar range.** The keys are the same. Enter or Space sets the start, then the end. The days up to the focused day are tinted in between.

**Date picker.** Enter or Space on the button opens the calendar. Picking a day closes it, and so does Escape. Focus then returns to the
button.

**Date range.** Tab moves from From to To, then to the buttons. Inside an input, the browser's own shortcuts work.

## Accessibility

**Date input.** Put the input in a `<label>` so it has a name.

**Calendar.** It's a group named by `label`, or by its [field](field.md). Inside it is a `grid` named by the month and year. Each day is a
cell of the grid, named by its full date, such as "Tuesday, March 17, 2026". It says when it's selected, when it's today and when it can't be picked.
In a form, the day that has the Tab stop also says when a day is required and when the value is invalid. Screen readers hear the new month
when it changes. You can change the text with `words.calendar`.

**Calendar range.** Every day from the start to the end says it's selected. The names of the start and the end say which one they are.

**Date picker.** The popover is a `dialog` named by its button, so the button shows the picked day or a short text.

**Date range.** The two inputs are a group with their own labels. Errors are connected to the input they're about.
