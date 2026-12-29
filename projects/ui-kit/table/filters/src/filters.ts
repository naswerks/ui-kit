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

/** Whether a filter value filters anything: an empty text, an empty list, `null` and `undefined` do not. */
function isSet(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

/** A filter value as its slot shows it: nothing for one that filters nothing. */
const shownAs = (value: unknown): string => (isSet(value) ? String(value) : '');

/** Sets one filter and keeps the others. An empty value removes the filter. */
export function setColumnFilter(source: NasTableSource<unknown, unknown, NasColumnFilters>, key: string, value: unknown): Promise<void> {
  const current = { ...(source.filter() ?? {}) } as Record<string, unknown>;
  if (isSet(value)) current[key] = value;
  else delete current[key];
  return source.setFilter(current);
}

/** Whether a row's value passes one column's filter: a text it contains, a list it is in, any other value it equals. No value passes none. */
function passes(cell: unknown, value: unknown): boolean {
  if (cell === null || cell === undefined) return false;
  if (typeof value === 'string') return String(cell).toLowerCase().includes(value.trim().toLowerCase());
  if (Array.isArray(value)) return (value as readonly unknown[]).some((item) => String(item) === String(cell));
  return cell === value;
}

// The filter function of `localRows` for the filter a column's slot and `setColumnFilter` write, so that header filters work over an
// array with no code of the page's. A column's value is the row's property under the column's key.
/**
 * Returns a `filter` for `localRows` that keeps the rows matching every column filter.
 *
 * A text matches a value that contains it, ignoring case and the spaces around the text. A list matches a value that is one of its
 * items. A number or boolean matches a value equal to it. A row with no value in a filtered column doesn't match.
 */
export function matchColumnFilters<Row>(): (row: Row, filter: NasColumnFilters) => boolean {
  return (row, filter) =>
    Object.entries(filter).every(
      ([key, value]) => !isSet(value) || passes((row as Record<string, unknown> | null | undefined)?.[key], value),
    );
}

/**
 * Connects an input or select to a filter of the table.
 *
 * Typing waits
 * for a pause before the list is asked again; a pick asks at once. Outside the table, name the source with `nasColumnFilterOf`.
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
      untracked(() => {
        const shown = shownAs(value);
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
    if (shownAs(source.filter()?.[key]) !== shownAs(this.control.value)) void setColumnFilter(source, key, this.control.value);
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
        const shown = format ? format(key, value) : Array.isArray(value) ? value.map(String).join(', ') : String(value);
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
