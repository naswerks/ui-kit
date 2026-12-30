import { DATE_PIPE_DEFAULT_OPTIONS, formatDate } from '@angular/common';
import { InjectionToken, LOCALE_ID, inject, isDevMode, type Provider, type Type } from '@angular/core';
import { numbersIn, zoneless, type NasUnitWords } from '../formats/formats';
import { NAS_GLYPHS } from '../glyph/glyphs';

/** The classes you can replace. */
export interface NasLooks {
  /** The list in dropdowns and menus. */
  readonly listPanel: string;
  /** The tooltip. */
  readonly tooltip: string;
  /** The compact button of a select, multi-select or menu, by size. */
  readonly pillTrigger: { readonly xs: string; readonly sm: string; readonly md: string };
  /** A class for everything that opens on top of the page. */
  readonly floating: string;
}

/** How the components behave. */
export interface NasBehavior {
  /** Whether to show the kit's tooltip (`bubble`) or the browser's own (`title`) on hover. */
  readonly tooltip: NasTooltipMode;
  /** How long to hover before a tooltip opens, in milliseconds. */
  readonly tooltipDelayMs: number;
  /** How long a copy button says "Copied", in milliseconds. */
  readonly copiedMs: number;
  /** How long a toast stays open, in milliseconds. An error, and a toast with an action, a link or clickable text, stay until they're closed. */
  readonly toastCloseAfterMs: number;
  /** The shortest time a `waiting` toast stays open, in milliseconds. */
  readonly toastMinimumMs: number;
  /** How long a search waits after the last key, in milliseconds. */
  readonly suggestDelayMs: number;
  /** The corner or edge of the screen the toasts show at. */
  readonly toastPosition: NasToastPosition;
  /** Whether a resizable column of a table takes the width of its content when its rows first draw. A column can say otherwise. */
  readonly fitColumns: boolean;
}

/** The types of tooltip. */
export type NasTooltipMode = 'bubble' | 'title';

/** Where the toasts show: the top or the bottom of the screen, at its start, its center or its end. */
export type NasToastPosition = 'top-start' | 'top-center' | 'top-end' | 'bottom-start' | 'bottom-center' | 'bottom-end';

/** Every text the components show. Text with a number or name in it is a function. */
export interface NasWords {
  readonly select: {
    readonly placeholder: string;
    readonly empty: string;
    /** The search box's accessible name. */
    readonly search: string;
    /** The clear button's name. */
    readonly clear: string;
    /** Says the value shown is no longer one of the options. */
    readonly stale: string;
    /** The button that opens the list to pick a value that is. */
    readonly fix: string;
  };
  readonly multiSelect: {
    readonly placeholder: string;
    /** The list's line when nothing matches the search. */
    readonly empty: string;
    /** The search box's accessible name. */
    readonly search: string;
    /** The first row, which picks every option the list shows or clears them. */
    readonly selectAll: string;
    /** The trigger's words past `summaryAfter` picks. */
    readonly selected: (count: number) => string;
    /** The name of a chip's remove control. */
    readonly remove: (label: string) => string;
  };
  readonly combobox: {
    /** The list's line while suggestions are asked for. */
    readonly loading: string;
    /** The row that takes the text as typed, when no suggestion is it. */
    readonly useTyped: (text: string) => string;
  };
  /** Text for dropdown lists. */
  readonly list: {
    /** The last line of a list cut at its limit. */
    readonly cut: (more: number) => string;
    /** The options are on their way. */
    readonly loading: string;
    /** The options could not be loaded. */
    readonly failed: string;
    /** The row that asks for them again. */
    readonly retry: string;
  };
  readonly copy: {
    readonly copy: string;
    readonly copied: string;
    readonly failed: string;
    readonly named: (name: string | null) => string;
  };
  readonly alert: { readonly retry: string; readonly close: string };
  readonly pagination: {
    readonly nav: string;
    readonly first: string;
    readonly previous: string;
    readonly next: string;
    readonly last: string;
    readonly page: (page: number, pages: number) => string;
  };
  readonly pageHeader: {
    /** Names the trail of pages above this one, a landmark of the page. */
    readonly breadcrumbs: string;
    readonly backTo: (parent: string) => string;
    readonly more: string;
  };
  readonly editableTitle: {
    readonly rename: (title: string) => string;
    readonly cancel: string;
    readonly refused: string;
  };
  readonly dialog: { readonly close: string; readonly busy: string };
  readonly confirm: {
    readonly cancel: string;
    /** The line that opens the rest of an affected list past its first five. */
    readonly more: (count: number) => string;
    readonly fewer: string;
    /** The label of the box a person types the phrase into. */
    readonly phrase: (phrase: string) => string;
    /** Leads the act's failure, shown inside the confirmation. */
    readonly failed: string;
    /** Says the act waits for what it needs to load. */
    readonly loading: string;
  };
  readonly toast: {
    readonly close: string;
    /** A waiting toast's words when nothing has come back in the time its caller gave. */
    readonly stillRunning: (message: string) => string;
  };
  readonly field: {
    /** The clear button's name. */
    readonly clear: string;
    /** An error's words when it carries no message, by its kind (`required`, `minLength`, …). */
    readonly error: (kind: string) => string;
    /** Leads a control's reasons for being disabled. */
    readonly disabledBecause: string;
  };
  readonly pageState: {
    readonly loading: string;
    readonly empty: string;
    readonly denied: string;
    readonly retry: string;
  };
  readonly table: {
    /** Names the placeholder rows a list draws while it loads. */
    readonly loading: string;
    /** A list with no rows. */
    readonly empty: string;
    /** A list that could not be loaded. */
    readonly failed: string;
    /** A list whose rows stay when a refresh of it, or its next page, could not be loaded. */
    readonly keptFailed: string;
    /** Asks again for what failed. */
    readonly retry: string;
    /** A list the server will not show. */
    readonly denied: string;
    /** The row under the last one while the next page loads. */
    readonly loadingMore: string;
    /** The row under the last one when the next page could not be loaded. */
    readonly moreFailed: string;
    /** Describes a sorted column's button: its direction, and its place when several columns sort. */
    readonly sorted: (dir: 'asc' | 'desc', place: number, of: number) => string;
    /** The header's checkbox: every row shown. */
    readonly selectAll: string;
    /** Names the filter chips. */
    readonly filters: string;
    /** Removes one chip's filter. */
    readonly removeFilter: (chip: string) => string;
    /** Removes every filter. */
    readonly clearFilters: string;
    /** Names a column's resize handle. */
    readonly resize: (column: string) => string;
    /** In the menu a click on a column's resize handle opens: one step narrower. */
    readonly narrower: string;
    /** In the menu a click on a column's resize handle opens: one step wider. */
    readonly wider: string;
    /** In that menu: the column as wide as its content. */
    readonly fit: string;
    /** Names a cell's error mark when its message is not given. */
    readonly cellError: string;
  };
  readonly tabs: {
    /** The button that scrolls a long row of tabs back toward its start. */
    readonly scrollBack: string;
    /** The button that scrolls it on toward its end. */
    readonly scrollOn: string;
  };
  /** Text for the state of a step. */
  readonly steps: {
    readonly done: string;
    readonly current: string;
    readonly upcoming: string;
    readonly blocked: string;
    readonly failed: string;
  };
  readonly splitter: {
    /** The separator's name when its use gives none. */
    readonly label: string;
    /** In the menu a click on the divider opens: one step toward the left. */
    readonly moveLeft: string;
    /** In the menu a click on the divider opens: one step toward the right. */
    readonly moveRight: string;
    /** In the menu a click on a divider between stacked panels opens: one step up. */
    readonly moveUp: string;
    /** In the menu a click on a divider between stacked panels opens: one step down. */
    readonly moveDown: string;
  };
  readonly sidePanel: {
    /** Names the separator at a resizable panel's inner edge. */
    readonly resize: string;
    /** In the menu a click on that separator opens: one step narrower. */
    readonly narrower: string;
    /** In the menu a click on that separator opens: one step wider. */
    readonly wider: string;
  };
  readonly fileDrop: {
    /** The area's words above its button. */
    readonly drop: (many: boolean) => string;
    /** The button that opens the file picker. */
    readonly choose: (many: boolean) => string;
    /** The upload's progress bar's name. */
    readonly progress: string;
    /** A file of a type the area does not take. */
    readonly refusedType: (name: string) => string;
    /** A file larger than the area's limit, which is given in words. */
    readonly refusedSize: (name: string, limit: string) => string;
    /** A file past the most the area takes at once. */
    readonly refusedCount: (name: string, most: number) => string;
  };
  readonly dateRange: {
    readonly from: string;
    readonly to: string;
    /** Says the range's To falls before its From. */
    readonly order: string;
    /** Names the group of preset buttons. */
    readonly presets: string;
  };
  readonly calendar: {
    /** The name of the button that shows the month before. */
    readonly previous: string;
    /** The name of the button that shows the month after. */
    readonly next: string;
    /** The name of a range's first day, from the day's own name. */
    readonly start: (day: string) => string;
    /** The name of a range's last day, from the day's own name. */
    readonly end: (day: string) => string;
  };
  readonly numberBox: {
    /** The name of the button that takes one step off the number. */
    readonly decrease: string;
    /** The name of the button that adds one step to it. */
    readonly increase: string;
  };
  readonly bulletList: {
    /** An item's box: its place in the list. */
    readonly item: (place: number, count: number) => string;
    /** The button that adds an item at the end. */
    readonly add: string;
    /** Said aloud when an item moves: its new place. */
    readonly moved: (place: number, count: number) => string;
    /** An item's handle, and the name of the menu of moves it opens. */
    readonly handle: (place: number) => string;
  };
  readonly tree: {
    /** The search box's accessible name. */
    readonly search: string;
    /** The line when nothing matches the search. */
    readonly empty: string;
    /** The name of the menu of an item's actions. */
    readonly actions: (item: string) => string;
    /** What a screen reader hears on a tree whose items have actions: the key that opens them. */
    readonly actionsHint: string;
  };
  readonly reorder: {
    /** An item's drag handle. */
    readonly handle: (item: string) => string;
    /** How to move an item from the keyboard, which describes every handle. */
    readonly instructions: string;
    /** Said as an item is picked up. */
    readonly lifted: (item: string, place: number, count: number) => string;
    /** Said as a picked-up item moves. */
    readonly position: (place: number, count: number) => string;
    /** Said as an item is dropped. */
    readonly dropped: (item: string, place: number, count: number) => string;
    /** Said as Escape puts an item back. */
    readonly cancelled: (item: string, place: number, count: number) => string;
    /** Said as a tab moves to a new place. */
    readonly moved: (item: string, place: number, count: number) => string;
    /** How to move a tab from the keyboard, which describes every tab. */
    readonly tabInstructions: string;
    /** In the menu a handle opens: moves the item one place up. */
    readonly moveUp: string;
    /** In the menu a handle opens: moves the item one place down. */
    readonly moveDown: string;
    /** In the menu a handle opens: moves the item to the top of the list. */
    readonly moveToTop: string;
    /** In the menu a handle opens: moves the item to the bottom of the list. */
    readonly moveToBottom: string;
    /** In the menu a tab opens: moves the tab one place to the left. */
    readonly moveLeft: string;
    /** In the menu a tab opens: moves the tab one place to the right. */
    readonly moveRight: string;
    /** In the menu a tab opens: moves the tab to the start of the row. */
    readonly moveToStart: string;
    /** In the menu a tab opens: moves the tab to the end of the row. */
    readonly moveToEnd: string;
  };
  readonly editorFrame: {
    readonly saved: string;
    readonly saving: string;
    readonly unsaved: string;
    readonly failed: string;
    /** Names the list of sections to jump to. */
    readonly sections: string;
  };
  readonly wizardFrame: { readonly back: string; readonly next: string; readonly finish: string };
  /** Text for the leave guard. */
  readonly leave: { readonly heading: string; readonly body: string; readonly leave: string };
  readonly configField: { readonly none: string };
  readonly loadingSpinner: { readonly label: string };
  readonly value: {
    readonly absent: string;
    readonly ago: (age: string) => string;
    /** A long duration to the second, which describes one shown in hours and minutes. */
    readonly duration: (hours: number, minutes: number, seconds: number) => string;
  };
  /** The units after a number. */
  readonly units: NasUnitWords;
  readonly themeMenu: {
    readonly trigger: string;
    readonly scheme: string;
    readonly schemes: { readonly light: string; readonly dark: string; readonly darker: string };
    readonly follow: string;
    readonly following: string;
    readonly themes: string;
    readonly lacks: (theme: string, scheme: string) => string;
    readonly ownScheme: (theme: string) => string;
  };
  readonly shell: {
    readonly skip: string;
    readonly menu: string;
    readonly pages: string;
    readonly collapse: string;
    readonly expand: string;
    readonly pagesIn: (item: string) => string;
    readonly openMenu: string;
    readonly closeMenu: string;
    readonly darkScheme: string;
  };
}

/** The number and date formats. */
export interface NasFormats {
  /** Formats a number, such as `1,234`. */
  readonly number: (value: number, digits?: { readonly min?: number; readonly max?: number }) => string;
  /** Formats a date and time, such as `12/19/26, 3:04 PM`. */
  readonly dateTime: (value: string | number | Date) => string;
  /** Formats a day, such as `Dec 19`. The year is added if it's not this year. */
  readonly day: (value: string | number | Date) => string;
  /** Formats an amount, such as `1,234.50`. No currency symbol is added. */
  readonly money: (value: number, decimals: number) => string;
}

/** One path of an icon. */
export interface NasGlyphPath {
  readonly d: string;
  readonly strokeWidth?: number;
  readonly linecap?: 'butt' | 'round' | 'square';
  readonly linejoin?: 'miter' | 'round' | 'bevel';
  readonly opacity?: number;
  /** Fills the path instead of drawing its outline. */
  readonly fill?: boolean;
}

/** An icon made of SVG paths. */
export interface NasGlyphDrawing {
  readonly viewBox: string;
  readonly paths: readonly NasGlyphPath[];
}

/** Your own icon component. Set `inline` for an icon that's a text character. */
export interface NasGlyphRegistration {
  readonly component: Type<unknown>;
  readonly inline?: boolean;
}

/** An icon: SVG paths or your own component. */
export type NasGlyphValue = NasGlyphDrawing | Type<unknown> | NasGlyphRegistration;

/** The text you replace. Everything else stays in English. */
export type NasGivenWords = { readonly [K in keyof NasWords]?: Partial<NasWords[K]> };

/** The options for `provideUiKit`. */
export interface NasUiKitOptions {
  readonly looks?: Partial<NasLooks>;
  readonly behavior?: Partial<NasBehavior>;
  readonly words?: NasGivenWords;
  readonly formats?: Partial<NasFormats>;
  readonly glyphs?: Readonly<Record<string, NasGlyphValue>>;
  /** The attribute for test IDs. The default is `data-testid`. */
  readonly testIdAttribute?: string;
}

/** The settings, with every option filled in. `words` only has the text you replaced. */
export interface NasUiKit {
  readonly looks: NasLooks;
  readonly behavior: NasBehavior;
  readonly words: NasGivenWords;
  readonly formats: NasFormats;
  readonly glyphs: Readonly<Record<string, NasGlyphValue>>;
  readonly testIdAttribute: string;
}

const KEYS: readonly (keyof NasUiKitOptions)[] = ['looks', 'behavior', 'words', 'formats', 'glyphs', 'testIdAttribute'];

const PILL = 'btn btn-outline btn-primary flex-nowrap gap-1 nas-btn-ink';

/** Returns the default settings for a locale. */
export function uiKitDefaults(locale: string, timezone?: string): NasUiKit {
  const number = numbersIn(locale);
  // A day, and a time written with no zone, read as they are written; anything else is read in the configured zone.
  const written = (value: string | number | Date, form: string) => formatDate(value, form, locale, zoneless(value) ? undefined : timezone);
  const thisYear = (value: string | number | Date) => written(value, 'y') === written(new Date(), 'y');
  return {
    looks: {
      listPanel:
        'block max-h-72 w-full min-w-48 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-box border border-base-300 bg-base-100 p-1 text-start text-sm font-normal normal-case tracking-normal text-base-content shadow-xl outline-none',
      tooltip: 'rounded-box border border-base-300 bg-base-100 px-3 py-2 text-sm text-base-content shadow-xl',
      pillTrigger: { xs: `${PILL} btn-xs`, sm: `${PILL} btn-sm`, md: PILL },
      floating: '',
    },
    behavior: {
      tooltip: 'bubble',
      tooltipDelayMs: 500,
      copiedMs: 1500,
      toastCloseAfterMs: 5000,
      toastMinimumMs: 3000,
      suggestDelayMs: 250,
      toastPosition: 'bottom-end',
      fitColumns: false,
    },
    words: {},
    formats: {
      number,
      dateTime: (value) => written(value, 'short'),
      day: (value) => written(value, thisYear(value) ? 'MMM d' : 'MMM d, y'),
      money: (value, decimals) => number(value, { min: decimals, max: decimals }),
    },
    glyphs: NAS_GLYPHS,
    testIdAttribute: 'data-testid',
  };
}

/** The current settings. Read them with `inject(NAS_UI_KIT)`. */
export const NAS_UI_KIT = new InjectionToken<NasUiKit>('NAS_UI_KIT', {
  providedIn: 'root',
  factory: () => uiKitDefaults(inject(LOCALE_ID), inject(DATE_PIPE_DEFAULT_OPTIONS, { optional: true })?.timezone),
});

/**
 * A part's words: its own, each with the host's in its place where the host gave one. A part names the words it says and no other, so
 * an application loads the words of the parts it uses. Called in an injection context.
 */
export function injectWords<K extends keyof NasWords, W extends keyof NasWords[K]>(
  group: K,
  own: Pick<NasWords[K], W>,
): Pick<NasWords[K], W> {
  return { ...own, ...inject(NAS_UI_KIT).words[group] };
}

/** One settings object over another, key by key; a group of looks or words merges by its own keys. */
export function mergeUiKit(base: NasUiKit, over: NasUiKitOptions): NasUiKit {
  if (isDevMode()) {
    const unknown = Object.keys(over).filter((key) => !KEYS.includes(key as keyof NasUiKitOptions));
    if (unknown.length > 0) throw new Error(`provideUiKit: unknown key ${unknown.join(', ')}; the keys are ${KEYS.join(', ')}`);
  }
  const words: Record<string, object> = { ...base.words };
  for (const [group, given] of Object.entries(over.words ?? {})) words[group] = { ...words[group], ...given };
  return {
    looks: { ...base.looks, ...over.looks, pillTrigger: { ...base.looks.pillTrigger, ...over.looks?.pillTrigger } },
    behavior: { ...base.behavior, ...over.behavior },
    words,
    formats: { ...base.formats, ...over.formats },
    glyphs: { ...base.glyphs, ...over.glyphs },
    testIdAttribute: over.testIdAttribute ?? base.testIdAttribute,
  };
}

// Sets the kit's looks, behavior, words, formats, glyphs and test-id attribute. Its value is an object, or a function run in an
// injection context. Provided lower in the tree (a component's or a route's providers), it merges over its parent's settings
// key by key, so one area can change one word or one look and keep the rest.
/** Changes the text, formats, icons, styles and behavior of the components, for the whole app or one area. */
export function provideUiKit(options: NasUiKitOptions | (() => NasUiKitOptions)): Provider[] {
  return [
    {
      provide: NAS_UI_KIT,
      useFactory: () => {
        const parent =
          inject(NAS_UI_KIT, { skipSelf: true, optional: true }) ??
          uiKitDefaults(inject(LOCALE_ID), inject(DATE_PIPE_DEFAULT_OPTIONS, { optional: true })?.timezone);
        return mergeUiKit(parent, typeof options === 'function' ? options() : options);
      },
    },
  ];
}
