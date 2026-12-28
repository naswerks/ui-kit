---
title: 'Value'
description: 'Formats a value, such as a number, date, duration or file size.'
order: 9
keywords:
  - 'value'
  - 'number'
  - 'count'
  - 'date'
  - 'duration'
  - 'format'
  - 'currency'
  - 'value kinds'
  - 'registry'
  - 'custom kind'
  - 'bytes'
  - 'relative time'
  - 'providevaluekinds'
  - 'format functions'
api:
  - 'NasValue'
  - 'provideValueKinds'
  - 'NAS_VALUE_KINDS'
  - 'NAS_GENERAL_VALUE_KINDS'
  - 'NasValueKind'
  - 'NasValueKindDef'
  - 'NasValueContext'
  - 'NasValueLook'
  - 'asNumber'
  - 'formatCount'
  - 'formatPercent'
  - 'formatBytes'
  - 'formatMilliseconds'
  - 'formatMicroseconds'
  - 'formatDurationMs'
  - 'ageOf'
  - 'NasNumberFormat'
  - 'NasUnitWords'
testIds:
  - name: '{id}'
    desc: 'Value: the element that shows the value.'
kind: 'part'
since: '0.1.0'
card:
  example: 'value-count'
---

## Value

Formats a value, such as a number, date, duration or file size.

Set `kind` to choose the format. If a value can't be read, such as "n/a" for a date, it's shown as it is. You can add your own formats with
[`provideValueKinds`](#providevaluekinds).

### Count

```example
value-count
```

### Percent

Pass a fraction: 0.873 shows as 87.3%.

```example
value-percent
```

### Duration

Pass milliseconds. It shows the two largest units, such as minutes and seconds, or hours and minutes.

```example
value-duration
```

### File size

```example
value-bytes
```

### Milliseconds

Switches to seconds from 1,000 up.

```example
value-ms
```

### ID

```example
value-id
```

### Empty

A missing value shows a dash, never a zero.

```example
value-absent
```

## provideValueKinds

Adds your own formats to the value component.

The built-in kinds are `count`, `percent`, `bytes`, `duration`, `ms`, `microseconds`, `date`, `day`, `id` and `text`. You can replace these too.

Register your format, then use its name as the `kind`:

```ts
import { provideValueKinds } from '@naswerks/ui-kit';

export const appConfig = {
  providers: [
    provideValueKinds({
      temperature: {
        color: 'nas-text-info',
        format: (value, at) => `${at.formats.number(Number(value), { max: 1 })} °C`,
        look: { box: 'tabular-nums' },
      },
    }),
  ],
};
```

```html
<nas-value kind="temperature" [value]="21.46" />
<!-- 21.5 °C -->
```

Your `format` function gets the value and an object with the app's number and date formats, the unit names, and the `unit` and `title` set on the
component.

## Format functions

Functions that format numbers, sizes, durations and ages.

In a template, use [`nas-value`](#value) instead. These are for text you build in code. They return `null` for an empty value.

```ts
import { ageOf, formatBytes, formatCount, formatDurationMs, formatMicroseconds, formatMilliseconds, formatPercent } from '@naswerks/ui-kit';

formatCount(1234); // '1,234'
formatPercent(0.425); // '42.5%'
formatBytes(1536000); // '1.46 MiB'
formatMilliseconds(950); // '950 ms'
formatMicroseconds(1500); // '1.5 ms'
formatDurationMs(3725000); // '1h 02m'
ageOf('2026-12-19T09:00:00Z', Date.parse('2026-12-19T12:00:00Z')); // '3h ago'
formatCount(null); // null
```

`ageOf` takes an ISO date or milliseconds and returns how long ago it was. It returns `null` for a time more than a minute in the future.

The format functions are still `experimental`, so they may change.

### Other languages

The default is US English. Pass your app's number format to use your own:

```ts
import { Component, inject } from '@angular/core';
import { NAS_UI_KIT, formatBytes } from '@naswerks/ui-kit';

@Component({ selector: 'app-disk-use', template: `<p>{{ used }}</p>` })
export class DiskUse {
  private readonly kit = inject(NAS_UI_KIT);
  // With LOCALE_ID 'fr': '1,5 GiB'
  protected readonly used = formatBytes(1_610_612_736, this.kit.formats.number);
}
```

If you translate the units, pass the same ones to the function and to `provideUiKit({ words: { units } })`.

## Accessibility

For a duration of an hour or more, screen readers also hear the seconds. For a date, they also hear how long ago it was. Dates use the `<time>`
element.
