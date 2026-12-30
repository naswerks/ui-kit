import { computed, signal, type Signal } from '@angular/core';
import type { NasTableSource, NasTableStateArm } from '@naswerks/ui-kit/table/source';

// One row of a flattened tree or of grouped rows: a group's heading (its label and how many rows it holds) or a row of data, with
// its depth for the indent and whether it is open. The page draws both in one `@for`, a heading row as a cell across the table.
/** A row or a group heading, with its depth. In a tree whose rows load their children a page at a time, also a row to load more. */
export interface NasTreeRow<Row> {
  /** A heading (`group`), a row of data (`row`), or the place under a row's loaded children where the next ones load (`more`). */
  readonly kind: 'group' | 'row' | 'more';
  /** The key of the row, `group:` and the path of a group, or `more:` and the key of the row whose children it loads. */
  readonly key: string;
  /** How deep the row is, starting at 0. */
  readonly depth: number;
  /** The row's data, or null for a heading and for a `more` row. */
  readonly row: Row | null;
  /** The text of a heading, or null for a row. */
  readonly label: string | null;
  /**
   * How many rows a group has, or how many loaded children an open row has. A closed row has 0. For a `more` row, how many
   * children are not loaded yet, or 0 if the server didn't say.
   */
  readonly count: number;
  /** Whether it's open. */
  readonly open: boolean;
  /** Whether it can be opened. */
  readonly opens: boolean;
  /** The key of the parent, or null at the top. */
  readonly parent: string | null;
  /** The state of an open row's children: `loading`, `ready`, `empty`, `error` or `denied`. For a `more` row, how loading the next ones stands. */
  readonly children: NasTableStateArm | null;
}

/** Rows with groups or children, as one flat list. */
export interface NasTreeRows<Row> {
  /** The rows to show, in order. */
  readonly rows: Signal<readonly NasTreeRow<Row>[]>;
  /** Whether a group or row is open. */
  isOpen(key: string): boolean;
  /** Opens or closes a group or row. */
  toggle(key: string): void;
}

/** A group, as its totals are asked for. */
export interface NasRowGroup {
  /** The key of the group's heading row. */
  readonly key: string;
  /** The text of its heading. */
  readonly label: string;
  /** How deep it is, starting at 0. */
  readonly depth: number;
  /** The headings from the top down to this group. */
  readonly path: readonly string[];
}

/** The totals of grouped rows: one for each group, and one for every row. */
export interface NasGroupTotals<Totals> {
  /** Returns the totals of a group, by the key of its heading row. A closed group has them too. */
  totalsOf(key: string): Totals | undefined;
  /** The totals of every row. */
  readonly total: Signal<Totals>;
}

/** The options for `groupRows`. */
export interface NasGroupRowsOptions<Row> {
  /** Returns the headings a row stands under: one, or two for a group in a group. */
  by(row: Row): readonly string[];
  /** Returns the key of a row. */
  key(row: Row): unknown;
}

/** A tree of rows from a table source. */
export interface NasSourceTreeRows<Row> extends NasTreeRows<Row> {
  /** Returns these top-level rows with their open children, for use with virtual rows. */
  rowsOf(top: readonly Row[]): readonly NasTreeRow<Row>[];
  /** Loads the next children of a row, by the row's key. Call it from a `more` row with the row's `parent`. */
  loadMore(key: string): void;
}

// Rows grouped under headings, one or two levels (`by` answers a row's path: `['Billing']`, or `['Billing', 'Invoices']`), in the
// order the groups first appear. Every group starts open; the groups a person closed stay closed by key as the rows change (a
// refresh, a search), and a group with no rows left drops out with its heading.
//
// `totals` is the page's own function of a group's rows: a sum, an average, a count, whatever its headings show. It is asked once
// for each group, with every row under it, the rows of the groups inside it too, and once for all the rows with no group. Nothing is
// asked until a total is read, and a closed group has its totals as an open one does. A list that holds a part of its rows totals
// that part: for a list on a server, `totals` gets the group, so it can answer what the server said for it.
/** Groups rows under headings, up to two levels deep. With `totals`, each group and the whole list have totals of your own making. */
export function groupRows<Row, Totals>(
  rows: () => readonly Row[],
  options: NasGroupRowsOptions<Row> & {
    /** Returns the totals of these rows: those of one group, or with `null` those of the whole list. */
    totals(rows: readonly Row[], group: NasRowGroup | null): Totals;
  },
): NasTreeRows<Row> & NasGroupTotals<Totals>;
export function groupRows<Row>(rows: () => readonly Row[], options: NasGroupRowsOptions<Row>): NasTreeRows<Row>;
export function groupRows<Row, Totals>(
  rows: () => readonly Row[],
  options: NasGroupRowsOptions<Row> & { totals?(rows: readonly Row[], group: NasRowGroup | null): Totals },
): NasTreeRows<Row> & Partial<NasGroupTotals<Totals>> {
  const closed = signal<ReadonlySet<string>>(new Set());
  interface Group {
    readonly key: string;
    readonly label: string;
    readonly depth: number;
    readonly parent: string | null;
    readonly path: readonly string[];
    readonly groups: Map<string, Group>;
    readonly rows: Row[];
  }
  const tree = computed(() => {
    const top: Group = { key: '', label: '', depth: -1, parent: null, path: [], groups: new Map(), rows: [] };
    for (const row of rows()) {
      let at = top;
      const path = options.by(row).slice(0, 2);
      path.forEach((label, i) => {
        const key = `group:${path.slice(0, i + 1).join('/')}`;
        let next = at.groups.get(key);
        if (!next) {
          next = { key, label, depth: i, parent: at.key || null, path: path.slice(0, i + 1), groups: new Map(), rows: [] };
          at.groups.set(key, next);
        }
        at = next;
      });
      at.rows.push(row);
    }
    return top;
  });
  const countOf = (group: Group): number => group.rows.length + [...group.groups.values()].reduce((sum, g) => sum + countOf(g), 0);
  const flat = computed(() => {
    const out: NasTreeRow<Row>[] = [];
    const shut = closed();
    const walk = (group: Group): void => {
      for (const child of group.groups.values()) {
        const open = !shut.has(child.key);
        out.push({
          kind: 'group',
          key: child.key,
          depth: child.depth,
          row: null,
          label: child.label,
          count: countOf(child),
          open,
          opens: true,
          parent: child.parent,
          children: null,
        });
        if (open) walk(child);
      }
      for (const row of group.rows)
        out.push({
          kind: 'row',
          key: String(options.key(row)),
          depth: group.depth + 1,
          row,
          label: null,
          count: 0,
          open: false,
          opens: false,
          parent: group.key || null,
          children: null,
        });
    };
    walk(tree());
    return out;
  });
  const grouped: NasTreeRows<Row> = {
    rows: flat,
    isOpen: (key) => !closed().has(key),
    toggle: (key) =>
      closed.update((now) => {
        const next = new Set(now);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      }),
  };
  const totals = options.totals;
  if (!totals) return grouped;
  /** Every row under a group: its own, and those of the groups inside it, in the order the list has them drawn. */
  const under = (group: Group): Row[] => [...[...group.groups.values()].flatMap(under), ...group.rows];
  const byGroup = computed(() => {
    const out = new Map<string, Totals>();
    const walk = (group: Group): void => {
      for (const child of group.groups.values()) {
        out.set(child.key, totals(under(child), { key: child.key, label: child.label, depth: child.depth, path: child.path }));
        walk(child);
      }
    };
    walk(tree());
    return out;
  });
  return { ...grouped, totalsOf: (key) => byGroup().get(key), total: computed(() => totals(rows(), null)) };
}

// A tree over a table's source: its rows at the top, each row `hasChildren` says has children opening on them, read through the
// source with the row's key as `parentKey` the first time it opens and again on each refresh. In a source with `childPageSize` a
// row's children come a page at a time: while the server holds more, a `more` row stands under the loaded ones. A row whose children could not be read,
// or were refused, says so in `children`, and asks again when it is opened again. Which rows are open is the source's `expansion`, so
// it outlives a refresh and a table drawn again.
/** Shows rows as a tree that loads its children when a row is opened. It calls your `load` with the row's key as `parentKey`. */
export function treeRows<Row, K>(
  source: NasTableSource<Row, K, unknown>,
  options: { readonly hasChildren: (row: Row) => boolean },
): NasSourceTreeRows<Row> {
  const rowsOf = (top: readonly Row[]): readonly NasTreeRow<Row>[] => {
    const out: NasTreeRow<Row>[] = [];
    const open = source.expansion.open();
    const walk = (rows: readonly Row[], depth: number, parent: string | null): void => {
      for (const row of rows) {
        const key = source.keyFor(row);
        const text = String(key);
        const opens = options.hasChildren(row);
        const isOpen = opens && open.has(text);
        const under = isOpen ? source.childrenOf(key) : null;
        const children = isOpen ? source.childrenStateOf(key) : null;
        out.push({ kind: 'row', key: text, depth, row, label: null, count: under?.length ?? 0, open: isOpen, opens, parent, children });
        if (!under) continue;
        walk(under, depth + 1, text);
        const tail = source.childrenTailOf(key);
        if (tail === null || tail === 'end') continue;
        const total = source.childrenTotalOf(key);
        out.push({
          kind: 'more',
          key: `more:${text}`,
          depth: depth + 1,
          row: null,
          label: null,
          count: total === null ? 0 : Math.max(0, total - under.length),
          open: false,
          opens: false,
          parent: text,
          children: tail === 'idle' ? 'ready' : tail,
        });
      }
    };
    walk(top, 0, null);
    return out;
  };
  const flat = computed(() => rowsOf(source.rows()));
  const rowByText = (key: string): Row | undefined => {
    const found = flat().find((r) => r.key === key);
    return found?.row ?? undefined;
  };
  return {
    rows: flat,
    rowsOf,
    isOpen: (key) => source.expansion.has(key),
    toggle: (key) => {
      const row = rowByText(key);
      if (row === undefined || !options.hasChildren(row)) return;
      const opened = source.expansion.toggle(key);
      const sourceKey = source.keyFor(row);
      if (opened && source.childrenOf(sourceKey) === null) void source.loadChildren(sourceKey);
    },
    loadMore: (key) => {
      const row = rowByText(key);
      if (row !== undefined) void source.loadMoreChildren(source.keyFor(row));
    },
  };
}
