---
title: 'Translation'
description: 'Show the components in another language, including right-to-left languages.'
order: 2
keywords:
  - 'translate'
  - 'translation'
  - 'i18n'
  - 'language'
  - 'locale'
  - 'words'
  - 'right to left'
  - 'rtl'
  - 'plural'
  - 'text'
  - 'labels'
---

The components come with English text. You can replace any of it with `provideUiKit`. Dates and numbers follow Angular's `LOCALE_ID`.

## Set the language

Provide your locale and your translated text together:

```ts
import { formatDate, registerLocaleData } from '@angular/common';
import localeDe from '@angular/common/locales/de';
import { LOCALE_ID, type ApplicationConfig } from '@angular/core';
import { provideUiKit, type NasUiKitOptions } from '@naswerks/ui-kit';

registerLocaleData(localeDe);

const ERRORS: Record<string, string> = { required: 'Pflichtfeld', email: 'Keine E-Mail-Adresse' };

export const GERMAN: NasUiKitOptions['words'] = {
  select: { placeholder: 'Bitte wählen', search: 'Suchen', clear: 'Leeren' },
  multiSelect: { selectAll: 'Alle auswählen', selected: (count) => `${count} ausgewählt` },
  dialog: { close: 'Schließen' },
  field: { error: (kind) => ERRORS[kind] ?? 'Ungültig' },
};

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: LOCALE_ID, useValue: 'de' },
    provideUiKit({
      words: GERMAN,
      formats: { day: (value) => formatDate(value, 'd. MMMM y', 'de') },
    }),
  ],
};
```

Text you leave out stays in English. For a full translation, copy the list from [All text](#all-text) and translate it. TypeScript will tell
you if anything is missing, also after an upgrade.

Text that contains a number is a function, so you can use `Intl.PluralRules` to choose the right plural. If you already use Angular's
translation files, you can also use `$localize` for each text.

## Dates and numbers

You can replace any of these with `provideUiKit({ formats })`:

| Format     | What it's used for                                                                                                                  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `number`   | Every number, including percentages and file sizes.                                                                                 |
| `dateTime` | A short date and time. It uses the time zone from Angular's `DATE_PIPE_DEFAULT_OPTIONS`.                                            |
| `day`      | A day and month, with the year if it isn't this year. The month comes first in every language, so replace it if yours is different. |
| `money`    | An amount with its decimals. It doesn't add a currency symbol.                                                                      |

Units such as `KiB`, `ms` and `%` are in `words.units`.

## Let users switch language

Angular's `LOCALE_ID` can't change while the app is running. The simplest way to switch is to save the choice and reload the page:

```ts
import { DOCUMENT, registerLocaleData } from '@angular/common';
import localeDe from '@angular/common/locales/de';
import { Injectable, LOCALE_ID, inject, type ApplicationConfig } from '@angular/core';
import { provideUiKit, type NasUiKitOptions } from '@naswerks/ui-kit';

registerLocaleData(localeDe); // one line for each language but English, which Angular has already

const WORDS: Record<string, NasUiKitOptions['words']> = { en: {}, de: { dialog: { close: 'Schließen' } } };

@Injectable({ providedIn: 'root' })
export class Language {
  private readonly page = inject(DOCUMENT);

  current(): string {
    return this.page.defaultView?.localStorage.getItem('language') ?? 'en';
  }

  change(language: string): void {
    this.page.defaultView?.localStorage.setItem('language', language);
    this.page.location.reload();
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: LOCALE_ID, useFactory: () => inject(Language).current() },
    provideUiKit(() => ({ words: WORDS[inject(LOCALE_ID)] })),
  ],
};
```

With server rendering, save the language in a cookie or in the URL, because the server can't read local storage.

You can also switch without a reload by recreating the part of the app that holds your pages:

```ts
import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { provideUiKit, type NasUiKitOptions } from '@naswerks/ui-kit';

const WORDS: Record<string, NasUiKitOptions['words']> = { en: {}, de: { dialog: { close: 'Schließen' } } };

@Injectable({ providedIn: 'root' })
export class Language {
  readonly current = signal('en');
}

@Component({
  selector: 'app-pages',
  imports: [RouterOutlet],
  template: `<router-outlet />`,
  providers: [provideUiKit(() => ({ words: WORDS[inject(Language).current()] }))],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Pages {}

@Component({
  selector: 'app-root',
  imports: [Pages],
  template: `
    @for (language of [language.current()]; track language) {
      <app-pages />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly language = inject(Language);
}
```

This resets the page, so users lose anything they haven't saved. Dates also keep the first locale unless you pass new `formats`, and so does
the Cancel button of a [confirmation](../../components/feedback/confirmation.md).

## Right to left

Set the direction on your page and the components follow it:

```html
<html lang="ar" dir="rtl"></html>
```

Reload the page when you switch between a left-to-right and a right-to-left language.

## All text

These are all the texts the components show or read out to screen readers. Copy the ones you want to change.

<!-- words:start -->

```ts
import { provideUiKit, type NasWords } from '@naswerks/ui-kit';

const FIELD_ERRORS: Readonly<Record<string, string>> = {
  required: 'Required',
  email: 'Enter an email address',
  min: 'Too small',
  max: 'Too large',
  minLength: 'Too short',
  maxLength: 'Too long',
  minlength: 'Too short',
  maxlength: 'Too long',
  pattern: 'Invalid format',
  parse: 'Invalid format',
  integer: 'Enter a whole number',
};

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

export const words: NasWords = {
  alert: {
    retry: 'Retry',
    close: 'Close',
  },
  bulletList: {
    item: (place, count) => `Item ${place} of ${count}`,
    add: 'Add an item',
    moved: (place, count) => `Moved to ${place} of ${count}`,
    handle: (place) => `Move item ${place}`,
  },
  calendar: {
    previous: 'Previous month',
    next: 'Next month',
    start: (date) => `${date}, start of the range`,
    end: (date) => `${date}, end of the range`,
  },
  combobox: {
    loading: 'Loading suggestions',
    useTyped: (text) => `Use “${text}”`,
  },
  configField: {
    none: '(none)',
  },
  confirm: {
    cancel: 'Cancel',
    more: (count) => `and ${count} more`,
    fewer: 'Show fewer',
    phrase: (phrase) => `Type ${phrase} to confirm`,
    failed: 'Something went wrong:',
    loading: 'Loading…',
  },
  copy: {
    copy: 'Copy',
    copied: 'Copied',
    failed: 'Could not copy',
    named: (name) => (name ? `Copy ${name}` : 'Copy'),
  },
  dateRange: {
    from: 'From',
    to: 'To',
    order: 'To is before From',
    presets: 'Ranges',
  },
  dialog: {
    close: 'Close',
    busy: "Please wait. This closes when it's done.",
  },
  editableTitle: {
    rename: (title) => `Rename ${title}`,
    cancel: 'Cancel rename',
    refused: 'Could not rename:',
  },
  editorFrame: {
    saved: 'All changes saved',
    saving: 'Saving',
    unsaved: 'Changes not saved yet',
    failed: 'Could not save',
    sections: 'Sections',
  },
  field: {
    clear: 'Clear',
    error: (kind) => FIELD_ERRORS[kind] ?? 'Invalid value',
    disabledBecause: 'Not available:',
  },
  fileDrop: {
    drop: (many) => (many ? 'Drop files here, or' : 'Drop a file here, or'),
    choose: (many) => (many ? 'Choose files' : 'Choose a file'),
    progress: 'Uploading',
    refusedType: (name) => `${name}: file type not allowed`,
    refusedSize: (name, limit) => `${name}: larger than ${limit}`,
    refusedCount: (name, most) => `${name}: more than ${most} ${most === 1 ? 'file' : 'files'} at once`,
  },
  leave: {
    heading: 'Leave without saving?',
    body: 'What you changed on this page is not saved.',
    leave: 'Leave',
  },
  list: {
    cut: (more) => `and ${more} more. Keep typing to narrow the list.`,
    failed: 'Could not load options',
    retry: 'Retry',
    loading: 'Loading',
  },
  loadingSpinner: {
    label: 'Loading',
  },
  multiSelect: {
    placeholder: 'None',
    empty: 'No options',
    search: 'Search',
    selectAll: 'Select all',
    selected: (count) => `${count} selected`,
    remove: (label) => `Remove ${label}`,
  },
  numberBox: {
    decrease: 'Decrease',
    increase: 'Increase',
  },
  pageHeader: {
    breadcrumbs: 'Breadcrumb',
    backTo: (parent) => `Back to ${parent}`,
    more: 'More',
  },
  pageState: {
    loading: 'Loading',
    empty: 'Nothing here yet',
    denied: "You don't have access to this page",
    retry: 'Retry',
  },
  pagination: {
    nav: 'Pages',
    first: 'First page',
    previous: 'Previous page',
    next: 'Next page',
    last: 'Last page',
    page: (page, pages) => `${page} of ${pages}`,
  },
  reorder: {
    moveUp: 'Move up',
    moveDown: 'Move down',
    moveToTop: 'Move to top',
    moveToBottom: 'Move to bottom',
    handle: (item) => `Move ${item}`,
    instructions: 'Space or Enter picks the item up; the arrows move it; Space or Enter drops it; Escape puts it back.',
    lifted: (item, place, count) => `${item} picked up, position ${place} of ${count}`,
    position: (place, count) => `Position ${place} of ${count}`,
    dropped: (item, place, count) => `${item} dropped, position ${place} of ${count}`,
    cancelled: (item, place, count) => `${item} put back, position ${place} of ${count}`,
    moved: (item, place, count) => `${item} moved to ${place} of ${count}`,
    tabInstructions: 'Alt+Shift+Left or Right moves the tab.',
    moveLeft: 'Move left',
    moveRight: 'Move right',
    moveToStart: 'Move to start',
    moveToEnd: 'Move to end',
  },
  select: {
    stale: 'No longer available',
    fix: 'Fix',
    placeholder: 'Choose',
    empty: 'No options',
    search: 'Search',
    clear: 'Clear',
  },
  shell: {
    skip: 'Skip to content',
    menu: 'Menu',
    pages: 'Main pages',
    collapse: 'Collapse the menu',
    expand: 'Expand the menu',
    pagesIn: (item) => `Pages in ${item}`,
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    darkScheme: 'Dark scheme',
  },
  sidePanel: {
    resize: 'Resize the panel',
    narrower: 'Narrower',
    wider: 'Wider',
  },
  splitter: {
    label: 'Resize the panes',
    moveLeft: 'Move left',
    moveRight: 'Move right',
    moveUp: 'Move up',
    moveDown: 'Move down',
  },
  steps: {
    done: 'done',
    current: 'current step',
    upcoming: 'upcoming',
    blocked: 'blocked',
    failed: 'failed',
  },
  table: {
    cellError: 'Error',
    filters: 'Filters',
    removeFilter: (chip) => `Remove ${chip}`,
    clearFilters: 'Clear all',
    resize: (column) => `Resize ${column}`,
    narrower: 'Narrower',
    wider: 'Wider',
    fit: 'Fit to content',
    selectAll: 'Select every row shown',
    sorted: (dir, place, of) => {
      const way = dir === 'asc' ? 'ascending' : 'descending';
      return of > 1 ? `Sorted ${way}, ${place} of ${of}` : `Sorted ${way}`;
    },
    loading: 'Loading rows',
    empty: 'No rows',
    failed: 'Could not load rows',
    keptFailed: 'Some rows could not be loaded',
    retry: 'Retry',
    denied: "You don't have access to these rows",
    loadingMore: 'Loading more rows',
    moreFailed: 'Could not load more rows',
  },
  tabs: {
    scrollBack: 'Previous tabs',
    scrollOn: 'Next tabs',
  },
  themeMenu: {
    trigger: 'Theme',
    scheme: 'Scheme',
    schemes: { light: 'Light', dark: 'Dark', darker: 'Darker' },
    follow: 'Follow my system',
    following: 'Following your system',
    themes: 'Theme',
    lacks: (theme, scheme) => `${theme} has no ${scheme}`,
    ownScheme: (theme) => `${theme} sets its own scheme`,
  },
  toast: {
    close: 'Close',
    stillRunning: (message) => `${message} Still running.`,
  },
  tree: {
    search: 'Search the tree',
    empty: 'Nothing matches',
    actions: (item) => `Actions for ${item}`,
    actionsHint: "Shift+F10 opens an item's actions.",
  },
  units: {
    percent: '%',
    bytes: 'B',
    kibibytes: 'KiB',
    mebibytes: 'MiB',
    gibibytes: 'GiB',
    tebibytes: 'TiB',
    microseconds: 'µs',
    milliseconds: 'ms',
    seconds: 's',
    minutes: 'm',
    hours: 'h',
    days: 'd',
  },
  value: {
    absent: '—',
    ago: (age) => `${age} ago`,
    duration: (hours, minutes, seconds) => `${plural(hours, 'hour')} ${plural(minutes, 'minute')} ${plural(seconds, 'second')}`,
  },
  wizardFrame: {
    back: 'Back',
    next: 'Next',
    finish: 'Finish',
  },
};

export const appConfig = { providers: [provideUiKit({ words })] };
```

<!-- words:end -->
