import { computed, signal, type Signal } from '@angular/core';
import type { NasTableSource, NasTableStateArm } from '@naswerks/ui-kit/table/source';

// One row of a flattened tree or of grouped rows: a group's heading (its label and how many rows it holds) or a row of data, with
// its depth for the indent and whether it is open. The page draws both in one `@for`, a heading row as a cell across the table.
/** A row or a group heading, with its depth. */
export interface NasTreeRow<Row> {
  readonly kind: 'group' | 'row';
  /** The key of the row, or `group:` and the path of a group. */
  readonly key: string;
  /** How deep the row is, starting at 0. */
  readonly depth: number;
  /** The row's data, or null for a heading. */
  readonly row: Row | null;
  /** The text of a heading, or null for a row. */
  readonly label: string | null;
  /** How many rows a group has, or how many loaded children an open row has. A closed row has 0. */
  readonly count: number;
  /** Whether it's open. */
  readonly open: boolean;
  /** Whether it can be opened. */
  readonly opens: boolean;
  /** The key of the parent, or null at the top. */
  readonly parent: string | null;
  /** The state of an open row's children: `loading`, `ready`, `empty`, `error` or `denied`. */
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

/** A tree of rows from a table source. */
export interface NasSourceTreeRows<Row> extends NasTreeRows<Row> {
  /** Returns these top-level rows with their open children, for use with virtual rows. */
  rowsOf(top: readonly Row[]): readonly NasTreeRow<Row>[];
}

// Rows grouped under headings, one or two levels (`by` answers a row's path: `['Billing']`, or `['Billing', 'Invoices']`), in the
// order the groups first appear. Every group starts open; the groups a person closed stay closed by key as the rows change (a
// refresh, a search), and a group with no rows left drops out with its heading.
/** Groups rows under headings, up to two levels deep. */
export function groupRows<Row>(
  rows: () => readonly Row[],
  options: { readonly by: (row: Row) => readonly string[]; readonly key: (row: Row) => unknown },
): NasTreeRows<Row> {
  const closed = signal<ReadonlySet<string>>(new Set());
  interface Group {
    readonly key: string;
    readonly label: string;
    readonly depth: number;
    readonly parent: string | null;
    readonly groups: Map<string, Group>;
    readonly rows: Row[];
  }
  const tree = computed(() => {
    const top: Group = { key: '', label: '', depth: -1, parent: null, groups: new Map(), rows: [] };
    for (const row of rows()) {
      let at = top;
      const path = options.by(row).slice(0, 2);
      path.forEach((label, i) => {
        const key = `group:${path.slice(0, i + 1).join('/')}`;
        let next = at.groups.get(key);
        if (!next) {
          next = { key, label, depth: i, parent: at.key || null, groups: new Map(), rows: [] };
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
  return {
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
}

// A tree over a table's source: its rows at the top, each row `hasChildren` says has children opening on them, read through the
// source with the row's key as `parentKey` the first time it opens and again on each refresh. A row whose children could not be read,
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
        if (under) walk(under, depth + 1, text);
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
  };
}
