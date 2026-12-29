---
title: 'provideUiKit'
kind: 'api'
description: 'Changes the text, formats, icons, styles and behavior of the components.'
order: 1
keywords:
  - 'configuration'
  - 'provider'
  - 'words'
  - 'i18n'
  - 'locale'
  - 'looks'
api:
  - 'provideUiKit'
  - 'NAS_UI_KIT'
  - 'uiKitDefaults'
  - 'NasUiKit'
  - 'NasUiKitOptions'
  - 'NasLooks'
  - 'NasBehavior'
  - 'NasTooltipMode'
  - 'NasToastPosition'
  - 'NasWords'
  - 'NasGivenWords'
  - 'NasFormats'
since: '0.1.0'
---

> [!NOTE]
> [Customization](../../guide/customize/customize.md) lists every option.

## Usage

Add it to your app config to change the whole app, or to a component's providers to change only that area.

```ts
import { registerLocaleData } from '@angular/common';
import german from '@angular/common/locales/de';
import { Component, LOCALE_ID, inject } from '@angular/core';
import { NasValue, provideUiKit } from '@naswerks/ui-kit';

registerLocaleData(german); // Angular's own words for the dates of any locale but en-US

export const appConfig = {
  providers: [
    { provide: LOCALE_ID, useValue: 'de-DE' },
    provideUiKit({ words: { select: { placeholder: 'Bitte wählen' } }, behavior: { toastCloseAfterMs: 8000 } }),
  ],
};

@Component({
  selector: 'app-report-total',
  imports: [NasValue],
  // A factory runs in an injection context: this area writes its numbers with two places, in the page's locale.
  providers: [
    provideUiKit(() => {
      const locale = inject(LOCALE_ID);
      const places = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return { formats: { number: (value) => places.format(value) } };
    }),
  ],
  template: `<nas-value kind="count" [value]="1234.5" unit="hours" />`,
})
export class ReportTotal {}
```

[Translation](../../guide/customize/translate.md) lists every text with its English default.

To read the current settings in your own component, use `inject(NAS_UI_KIT)`. To go back to the defaults in one area, provide `NAS_UI_KIT` again with
`uiKitDefaults(locale)`.
