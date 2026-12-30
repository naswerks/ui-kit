import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { NasGlyph, NasTestId, testIdKey, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasTable, type NasTableSource } from '@naswerks/ui-kit/table/source';

/** The filters of a table, one value per column. */
export type NasColumnFilters = Readonly<Record<string, unknown>>;

/**
 * A column's filter as a range: the values from `from` up to `to`, both included. Leave one out for a range that is open at that
 * end. The ends are numbers, or texts that sort the way their values do, such as dates written with the year first.
 */
export interface NasFilterRange {
  readonly from?: number | string | null;
  readonly to?: number | string | null;
}

/** The end of a range a control holds. */
export type NasFilterBound = 'from' | 'to';

const isEnd = (end: unknown): end is number | string =>
  (typeof end === 'number' && !Number.isNaN(end)) || (typeof end === 'string' && end.trim() !== '');

/** Whether a filter value is a range: an object written as one, holding nothing but `from` and `to`. */
function isRange(value: unknown): value is NasFilterRange {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const made: unknown = Object.getPrototypeOf(value);
  return (made === Object.prototype || made === null) && Object.keys(value).every((key) => key === 'from' || key === 'to');
}

/** Whether a filter value filters anything: an empty text, an empty list, a range with no end, `null` and `undefined` do not. */
function isSet(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (isRange(value)) return isEnd(value.from) || isEnd(value.to);
  return true;
}

/** A range in signs every language reads: `10 – 50`, `≥ 10`, `≤ 50`. */
function rangeWords(range: NasFilterRange): string {
  if (isEnd(range.from) && isEnd(range.to)) return `${range.from} – ${range.to}`;
  return isEnd(range.from) ? `≥ ${range.from}` : `≤ ${range.to}`;
}

/** A filter value as a control shows it: nothing for one that filters nothing, and of a range the end the control holds. */
function shownAs(value: unknown, bound: NasFilterBound | null = null): string {
  if (bound) return isRange(value) && isEnd(value[bound]) ? String(value[bound]) : '';
  return isSet(value) && !isRange(value) ? String(value) : '';
}

/** Sets one filter and keeps the others. An empty value removes the filter. */
export function setColumnFilter(source: NasTableSource<unknown, unknown, NasColumnFilters>, key: string, value: unknown): Promise<void> {
  const current = { ...(source.filter() ?? {}) } as Record<string, unknown>;
  if (isSet(value)) current[key] = value;
  else delete current[key];
  return source.setFilter(current);
}

/** A value's size beside an end that is a number: a number's own, a date's time, a text's where it reads as a number. Else none. */
function sizeOf(cell: unknown): number {
  if (cell instanceof Date) return cell.getTime();
  if (typeof cell === 'number') return cell;
  return typeof cell === 'string' && cell.trim() !== '' ? Number(cell) : Number.NaN;
}

/** Whether a value is at or past one end of a range: numbers by their size, a date by its time, anything else as texts sort. */
function within(cell: unknown, end: number | string, past: -1 | 1): boolean {
  if (typeof end === 'number') {
    const size = sizeOf(cell);
    return !Number.isNaN(size) && (past === 1 ? size >= end : size <= end);
  }
  const text = cell instanceof Date ? cell.toISOString() : String(cell);
  return past === 1 ? text >= end : text <= end;
}

/**
 * Whether a row's value passes one column's filter: a text it contains, a list it is in, a range it lies in, any other value it
 * equals. No value passes none.
 */
function passes(cell: unknown, value: unknown): boolean {
  if (cell === null || cell === undefined) return false;
  if (typeof value === 'string') return String(cell).toLowerCase().includes(value.trim().toLowerCase());
  if (Array.isArray(value)) return (value as readonly unknown[]).some((item) => String(item) === String(cell));
  if (isRange(value)) return (!isEnd(value.from) || within(cell, value.from, 1)) && (!isEnd(value.to) || within(cell, value.to, -1));
  return cell === value;
}

/** The options for `matchColumnFilters`. */
export interface NasMatchColumnFiltersOptions<Row> {
  /** Returns a row's value for a column. By default, the row's property under the column's key. */
  value?(row: Row, key: string): unknown;
  /**
   * Your own rule for a column, by its key: return whether the row passes the column's filter. It is asked only when the column
   * has a filter, and takes the place of the kit's rule for that column.
   */
  readonly columns?: Readonly<Record<string, (cell: unknown, filter: unknown, row: Row) => boolean>>;
}

// The filter function of `localRows` for the filter a column's slot and `setColumnFilter` write, so that header filters work over an
// array with no code of the page's. A column's value is the row's property under the column's key, unless the page says how to read it.
/**
 * Returns a `filter` for `localRows` that keeps the rows matching every column filter.
 *
 * A text matches a value that contains it, ignoring case and the spaces around the text. A list matches a value that is one of its
 * items. A range (`{ from, to }`) matches a value from `from` up to `to`. A number or boolean matches a value equal to it. A row
 * with no value in a filtered column doesn't match. `columns` gives a column a rule of your own, and `value` says how a row's value
 * is read.
 */
export function matchColumnFilters<Row>(options: NasMatchColumnFiltersOptions<Row> = {}): (row: Row, filter: NasColumnFilters) => boolean {
  const read = options.value ?? ((row: Row, key: string): unknown => (row as Record<string, unknown> | null | undefined)?.[key]);
  return (row, filter) =>
    Object.entries(filter).every(([key, value]) => {
      if (!isSet(value)) return true;
      const cell = read(row, key);
      const own = options.columns?.[key];
      return own ? own(cell, value, row) : passes(cell, value);
    });
}

/**
 * Connects an input or select to a filter of the table.
 *
 * Typing waits
 * for a pause before the list is asked again; a pick asks at once. Outside the table, name the source with `nasColumnFilterOf`.
 * With `nasColumnFilterBound` the control holds one end of a range, so two controls on one key filter from a value up to another:
 * a number input writes a number, any other control its text.
 */
@Directive({
  selector: 'input[nasColumnFilter], select[nasColumnFilter]',
  host: { 'data-part': 'column-filter', '(input)': 'typed()', '(change)': 'picked()' },
})
export class NasColumnFilter {
  /** The key of the filter. */
  readonly nasColumnFilter = input.required<string>();
  /** The table source, if the filter is outside the table. @default null */
  readonly nasColumnFilterOf = input<NasTableSource<unknown, unknown, NasColumnFilters> | null>(null);
  /** How long to wait after the last key before the table reloads, in milliseconds. @default 300 */
  readonly nasColumnFilterDelay = input(300);
  /** The end of a range this control holds: `from` or `to`. With `null`, the control holds the whole filter. @default null */
  readonly nasColumnFilterBound = input<NasFilterBound | null>(null);

  private readonly control = inject<ElementRef<HTMLInputElement | HTMLSelectElement>>(ElementRef).nativeElement;
  private readonly table = inject(NasTable, { optional: true });
  private timer: ReturnType<typeof setTimeout> | null = null;

  private readonly source = computed(
    () => this.nasColumnFilterOf() ?? (this.table?.nasTable() as NasTableSource<unknown, unknown, NasColumnFilters> | undefined) ?? null,
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.timer && clearTimeout(this.timer));
    // The control shows the column's value, set from the filter (a chip removed, Clear all) as well as typed.
    effect(() => {
      const value = this.source()?.filter()?.[this.nasColumnFilter()];
      const bound = this.nasColumnFilterBound();
      untracked(() => {
        const shown = shownAs(value, bound);
        if (this.control.value !== shown && this.control.ownerDocument.activeElement !== this.control) this.control.value = shown;
      });
    });
  }

  protected typed(): void {
    if (this.control.localName === 'select') return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.apply();
    }, this.nasColumnFilterDelay());
  }

  protected picked(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.apply();
  }

  /** Asks for the list under the control's value, unless it is the one the list is already asked under. */
  private apply(): void {
    const source = this.source();
    if (!source) return;
    const key = this.nasColumnFilter();
    const bound = this.nasColumnFilterBound();
    const held = source.filter()?.[key];
    if (!bound) {
      if (shownAs(held) !== shownAs(this.control.value)) void setColumnFilter(source, key, this.control.value);
      return;
    }
    const typed = this.control.value.trim();
    if (shownAs(held, bound) === typed) return;
    // A number input writes a number, so the range compares sizes; any other control writes its text.
    const numeric = this.control instanceof HTMLInputElement && (this.control.type === 'number' || this.control.type === 'range');
    const end = typed === '' ? null : numeric ? Number(typed) : typed;
    const range: NasFilterRange = { ...(isRange(held) ? held : {}), [bound]: end };
    void setColumnFilter(source, key, range);
  }
}

/** One chip: a column's filter, named and worded. */
interface Chip {
  readonly key: string;
  readonly words: string;
}

/**
 * Shows the active filters as chips, with a button to remove each one.
 *
 * It reads a filter
 * kept as one value per column; `labels` names each column, `format` words a value (a list's values are joined). After a chip goes,
 * focus moves to the chip now in its place or the one before it; after the last, and after Clear all, to the chips' own place, so the
 * next Tab goes on from there. With no filter it draws nothing.
 */
@Component({
  selector: 'nas-filter-chips',
  imports: [NasGlyph, NasTestId],
  templateUrl: './filter-chips.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
    'data-part': 'filter-chips',
    '[attr.role]': "emptied() ? 'group' : null",
    '[attr.aria-label]': 'emptied() ? words.filters : null',
    '[attr.tabindex]': 'emptied() ? -1 : null',
    '(blur)': 'emptied.set(false)',
  },
})
export class NasFilterChips {
  /** The table source. */
  readonly source = input.required<NasTableSource<unknown, unknown, NasColumnFilters>>();
  /** The name of each filter, by key. @default {} */
  readonly labels = input<Readonly<Record<string, string>>>({});
  /** Formats the value of a filter. @default null */
  readonly format = input<((key: string, value: unknown) => string) | null>(null);
  /** The test ID. A remove button is `{id}-remove-{key}` and Clear all is `{id}-clear`. @default null */
  readonly testId = input<string | null>(null);

  protected readonly words = injectWords('table', {
    filters: 'Filters',
    removeFilter: (chip) => `Remove ${chip}`,
    clearFilters: 'Clear all',
  });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  protected readonly chips = computed<readonly Chip[]>(() => {
    const filter = this.source().filter() ?? {};
    const format = this.format();
    return Object.entries(filter)
      .filter(([, value]) => isSet(value))
      .map(([key, value]) => {
        const label = this.labels()[key] ?? key;
        const shown = format
          ? format(key, value)
          : Array.isArray(value)
            ? value.map(String).join(', ')
            : isRange(value)
              ? rangeWords(value)
              : String(value);
        return { key, words: `${label}: ${shown}` };
      });
  });
  /** The last chip went by the buttons here: the empty place holds focus, named, until it moves on. */
  protected readonly emptied = signal(false);
  protected readonly clearId = computed(() => testIdOf(this.testId(), 'clear'));

  protected removeId(key: string): string | null {
    return testIdOf(this.testId(), `remove-${testIdKey(key)}`);
  }

  protected remove(at: number): void {
    const chip = this.chips()[at];
    if (!chip) return;
    void setColumnFilter(this.source(), chip.key, undefined);
    this.refocus(at);
  }

  protected clear(): void {
    void this.source().setFilter({});
    this.refocus(0);
  }

  /** After a chip goes, focuses the chip now in its place, else the one before it, else the place the chips stood in. */
  private refocus(at: number): void {
    this.emptied.set(this.chips().length === 0);
    afterNextRender(
      () => {
        const buttons = this.host.querySelectorAll<HTMLButtonElement>('[data-part="filter-chip-remove"]');
        (buttons[at] ?? buttons[at - 1] ?? this.host).focus();
      },
      { injector: this.injector },
    );
  }
}
