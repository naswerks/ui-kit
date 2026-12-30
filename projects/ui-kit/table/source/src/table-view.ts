import { DOCUMENT, computed, effect, inject, signal, untracked, type Signal } from '@angular/core';
import type { NasTableQuestion, NasTableSortKey } from './table-source';

/** What a user did to one column. A property is there only when the user changed it. */
export interface NasColumnView {
  /** The column's width, in pixels. */
  readonly width?: number;
  /** Whether the column is hidden. */
  readonly hidden?: boolean;
  /** The edge the column is pinned to, or `null` for a column the user unpinned. */
  readonly pin?: 'start' | 'end' | null;
}

/** A table's view as one value to save: what the list is asked, and what the user did to its columns. */
export interface NasTableViewValue<F = unknown> extends NasTableQuestion<F> {
  /** The columns the user changed, by their keys. */
  readonly columns: Readonly<Record<string, NasColumnView>>;
  /** The order of the columns by their keys, or `null` for the order the page draws them in. */
  readonly order: readonly string[] | null;
}

/** What `tableView` reads of a table source: what the list is asked, and the one call that sets it. */
export interface NasTableQuestions<F = unknown> {
  readonly question: Signal<NasTableQuestion<F>>;
  setQuestion(question: Partial<NasTableQuestion<F>>): Promise<void>;
}

/** The options for `tableView`. */
export interface NasTableViewOptions {
  /**
   * Remembers the view in the browser under this key, and brings it back the next time. Call `tableView` where `inject()` works,
   * such as a field of a component or a service.
   */
  readonly storageKey?: string;
}

/** A table's view: its sort, filter and page size, and the widths, pins, order and hidden columns a user set. */
export interface NasTableView<F = unknown> {
  /** The whole view as one value. Save it anywhere, and bring it back with `set`. */
  readonly value: Signal<NasTableViewValue<F>>;
  /** Whether the view is no longer the one the table started with. */
  readonly changed: Signal<boolean>;
  /** Applies a saved view. The sort, filter and page size load the list once. Whatever the value leaves out stays as it is. */
  set(view: Partial<NasTableViewValue<F>> | null | undefined): Promise<void>;
  /** Goes back to the view the table started with. */
  reset(): Promise<void>;
  /** Returns the width a user gave a column, in pixels, or `otherwise`. */
  widthOf(key: string, otherwise?: number | null): number | null;
  /** Sets a column's width, in pixels. `null` gives the column its own width back. */
  setWidth(key: string, width: number | null): void;
  /** Returns whether a column is hidden. `otherwise` is for a column the page hides until a user shows it. */
  isHidden(key: string, otherwise?: boolean): boolean;
  /** Hides or shows a column. */
  setHidden(key: string, hidden: boolean): void;
  /** Returns the edge a column is pinned to. `otherwise` is the edge the page pins it to by itself. */
  pinOf(key: string, otherwise?: 'start' | 'end' | null): 'start' | 'end' | null;
  /** Pins a column to an edge, or unpins it with `null`. */
  setPin(key: string, pin: 'start' | 'end' | null): void;
  /** Sets the order of the columns by their keys. `null` gives the page's own order back. */
  setOrder(keys: readonly string[] | null): void;
  /** Returns the columns to draw: the ones not hidden, in the order a user gave them. Each column needs a `key`. */
  shown<C extends { readonly key: string }>(columns: readonly C[]): readonly C[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A record less one of its keys. */
const without = <V>(from: Readonly<Record<string, V>>, name: string): Record<string, V> =>
  Object.fromEntries(Object.entries(from).filter(([key]) => key !== name));

/** One column's part of a view as it may be kept: each property of the kind it is, and no other. */
function columnOf(given: unknown): NasColumnView | null {
  if (!isRecord(given)) return null;
  const column: { width?: number; hidden?: boolean; pin?: 'start' | 'end' | null } = {};
  if (typeof given['width'] === 'number' && Number.isFinite(given['width']) && given['width'] > 0) column.width = given['width'];
  if (typeof given['hidden'] === 'boolean') column.hidden = given['hidden'];
  if (given['pin'] === 'start' || given['pin'] === 'end' || given['pin'] === null) column.pin = given['pin'];
  return Object.keys(column).length > 0 ? column : null;
}

/** The columns of a view as they may be kept: a column with nothing set is left out. */
function columnsOf(given: unknown): Record<string, NasColumnView> {
  const columns: Record<string, NasColumnView> = {};
  if (!isRecord(given)) return columns;
  for (const [key, value] of Object.entries(given)) {
    const column = columnOf(value);
    if (column) columns[key] = column;
  }
  return columns;
}

/** A sort as it may be kept: each key a text with a direction. Anything else is no sort to apply. */
function sortOf(given: unknown): readonly NasTableSortKey[] | undefined {
  if (!Array.isArray(given)) return undefined;
  const keys = given.filter(
    (key): key is NasTableSortKey => isRecord(key) && typeof key['key'] === 'string' && (key['dir'] === 'asc' || key['dir'] === 'desc'),
  );
  return keys.length === given.length ? keys.map(({ key, dir }) => ({ key, dir })) : undefined;
}

// What a list is asked lives in its source, where a page already reads and sets it. A view adds what the columns were given, and is
// the one value of both: `value()` to save, `set()` to bring back in one request. It keeps nothing in a store of its own kind, so
// an application's store, the address or the browser's storage holds the value as the application chooses.
//
// The page still draws its own columns: it binds a width to `widthOf`, a pin to `pinOf`, loops over `shown(columns)`, and tells the
// view what a user did (`(resized)="view.setWidth('name', $event)"`). A column the view holds nothing for is the page's own, so a
// saved view from before a column existed still applies.
/**
 * Returns a table's view as one value: the sort, filter and page size of its source, with the widths, pins, order and hidden
 * columns a user set.
 *
 * Bind your columns to it (`widthOf`, `pinOf`, `isHidden`, `shown`) and tell it what the user did (`setWidth`, `setPin`,
 * `setHidden`, `setOrder`). `value()` is the view to save, and `set()` brings one back, loading the list once. With `storageKey`
 * the browser remembers it.
 */
export function tableView<F = unknown>(source: NasTableQuestions<F>, options: NasTableViewOptions = {}): NasTableView<F> {
  const columns = signal<Readonly<Record<string, NasColumnView>>>({});
  const order = signal<readonly string[] | null>(null);
  const start = untracked(() => source.question());
  const value = computed<NasTableViewValue<F>>(() => ({ ...source.question(), columns: columns(), order: order() }));
  const written = (view: NasTableViewValue<F>): string => JSON.stringify(view);
  const first = written({ ...start, columns: {}, order: null });

  /** Sets one property of one column. With `undefined` the property goes, and a column with none left goes with it. */
  const put = <P extends keyof NasColumnView>(key: string, property: P, to: NasColumnView[P] | undefined): void =>
    columns.update((now) => {
      const kept = without<unknown>((now[key] ?? {}) as Readonly<Record<string, unknown>>, property);
      const column = (to === undefined ? kept : { ...kept, [property]: to }) as NasColumnView;
      const others = without(now, key);
      return Object.keys(column).length > 0 ? { ...others, [key]: column } : others;
    });

  const set = (view: Partial<NasTableViewValue<F>> | null | undefined): Promise<void> => {
    if (!isRecord(view)) return Promise.resolve();
    if ('columns' in view) columns.set(columnsOf(view.columns));
    if ('order' in view) order.set(Array.isArray(view.order) ? view.order.filter((key): key is string => typeof key === 'string') : null);
    const sort = sortOf(view.sort);
    const pageSize = typeof view.pageSize === 'number' && Number.isFinite(view.pageSize) && view.pageSize > 0 ? view.pageSize : undefined;
    const question: Partial<NasTableQuestion<F>> = {
      ...(sort ? { sort } : {}),
      ...(pageSize !== undefined ? { pageSize } : {}),
      ...('filter' in view ? { filter: view.filter as F } : {}),
    };
    return Object.keys(question).length > 0 ? source.setQuestion(question) : Promise.resolve();
  };

  const view: NasTableView<F> = {
    value,
    changed: computed(() => written(value()) !== first),
    set,
    reset: () => {
      columns.set({});
      order.set(null);
      return source.setQuestion(start);
    },
    widthOf: (key, otherwise = null) => columns()[key]?.width ?? otherwise,
    setWidth: (key, width) => put(key, 'width', width !== null && Number.isFinite(width) && width > 0 ? Math.round(width) : undefined),
    isHidden: (key, otherwise = false) => columns()[key]?.hidden ?? otherwise,
    setHidden: (key, hidden) => put(key, 'hidden', hidden),
    pinOf: (key, otherwise = null) => {
      const pin = columns()[key]?.pin;
      return pin === undefined ? otherwise : pin;
    },
    setPin: (key, pin) => put(key, 'pin', pin),
    setOrder: (keys) => order.set(keys ? [...keys] : null),
    shown: (all) => {
      const visible = all.filter((column) => !(columns()[column.key]?.hidden ?? false));
      const given = order();
      if (!given) return visible;
      const place = new Map(given.map((key, at) => [key, at]));
      // A column the order does not name keeps its place among the others like it, after the ones it does name.
      return [...visible].sort((a, b) => (place.get(a.key) ?? given.length) - (place.get(b.key) ?? given.length));
    },
  };

  const key = options.storageKey;
  if (key) {
    const storage = ((): Storage | null => {
      try {
        return inject(DOCUMENT).defaultView?.localStorage ?? null;
      } catch (error) {
        // Storage a browser refuses to hand over is no error; a call outside an injection context is the page's to hear of.
        if (error instanceof Error && error.name !== 'SecurityError') throw error;
        return null;
      }
    })();
    if (storage) {
      try {
        const kept: unknown = JSON.parse(storage.getItem(key) ?? 'null');
        // What is kept is a whole view, and written as text it has no filter where the list had none. So a view kept with no
        // filter asks for none, whatever filter the table starts with.
        if (isRecord(kept)) void set({ filter: undefined, ...kept } as Partial<NasTableViewValue<F>>);
      } catch {
        // A view that cannot be read is no view: the table starts with its own.
      }
      effect(() => {
        const now = written(value());
        try {
          storage.setItem(key, now);
        } catch {
          // A view that could not be kept is no error.
        }
      });
    }
  }
  return view;
}
