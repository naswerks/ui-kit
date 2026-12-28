/**
 * A record grid's widths in one tier. A column is always shown, or
 * `hidden md:table-cell` (from md), or `hidden xl:table-cell` (from xl), on its `th` and every `td`; its width per tier is
 * `w-[N%] md:w-[N%] xl:w-[N%]`, a tier without its own width taking the one below it. Each tier's widths — of the columns
 * that tier shows — sum to 100, the chevron and Actions included.
 *
 *   expect(sum(widthsAt(table, 'base'))).toBe(100);
 *   expect(widthsAt(table, 'xl')).toEqual([3, 22, 9, 9, 16, 12, 8, 10, 11]); // the desktop, unchanged
 *
 * A shown column with no width reads `NaN`, so a sum that forgot one is never quietly short.
 */
export type Tier = 'base' | 'md' | 'xl';

const ORDER: readonly Tier[] = ['base', 'md', 'xl'];
const PREFIX: Readonly<Record<Tier, string>> = { base: '', md: 'md:', xl: 'xl:' };

/** The header cells of a table (its own `thead`, never a nested table's). */
export function headerCells(table: Element): Element[] {
  return [...table.querySelectorAll(':scope > thead > tr > th')];
}

/** Whether a cell shows in a tier, read from its classes. */
export function shownAt(cell: Element, tier: Tier): boolean {
  const classes = cell.className.split(/\s+/);
  if (!classes.includes('hidden')) return true;
  const from = ORDER.findIndex((t) => t !== 'base' && classes.includes(`${PREFIX[t]}table-cell`));
  return from >= 0 && ORDER.indexOf(tier) >= from;
}

/** A cell's width in a tier: its own `{tier}:w-[N%]`, else the nearest tier below's. */
export function widthAt(cell: Element, tier: Tier): number {
  const classes = cell.className.split(/\s+/);
  for (let i = ORDER.indexOf(tier); i >= 0; i--) {
    const found = classes.map((c) => new RegExp(`^${PREFIX[ORDER[i]]}w-\\[(\\d+(?:\\.\\d+)?)%\\]$`).exec(c)).find(Boolean);
    if (found) return Number(found[1]);
  }
  return NaN;
}

/** The widths of the columns a tier shows, in order. */
export function widthsAt(table: Element, tier: Tier): number[] {
  return headerCells(table)
    .filter((cell) => shownAt(cell, tier))
    .map((cell) => widthAt(cell, tier));
}

/** The header words of the columns a tier shows, in order — what a phone, a tablet or a desktop reads across. */
export function headersAt(table: Element, tier: Tier): string[] {
  return headerCells(table)
    .filter((cell) => shownAt(cell, tier))
    .map((cell) => cell.textContent?.trim() ?? '');
}

/** The tier a cell is shown from, read from its classes: `base` (always), `md`, `xl`, or `never` (`hidden` and no tier). */
export function tierOf(cell: Element): Tier | 'never' {
  const classes = cell.className.split(/\s+/);
  if (!classes.includes('hidden')) return 'base';
  return ORDER.find((t) => t !== 'base' && classes.includes(`${PREFIX[t]}table-cell`)) ?? 'never';
}

/**
 * The other half: every body cell of a tiered column carries its header's tier, so a tier never shows a header over an
 * empty column or a value under no header (a `td` left always shown under a `hidden md:table-cell` header pushes every cell
 * after it one column across on a phone). Each row of the table's own `tbody` whose cells line up with the header — a row
 * with a `colspan` (an expand, a fold line, an empty state) is not a grid row and is skipped — is read cell by cell. Returns
 * each disagreement, named by its header and row; empty when every row agrees.
 *
 *   expect(tierMismatches(table)).toEqual([]);
 */
export function tierMismatches(table: Element): string[] {
  const headers = headerCells(table);
  const rows = [...table.querySelectorAll(':scope > tbody > tr')].filter((row) => {
    const cells = [...row.children].filter((c) => c.tagName === 'TD' || c.tagName === 'TH');
    return cells.length === headers.length && cells.every((c) => (c as HTMLTableCellElement).colSpan <= 1);
  });
  return rows.flatMap((row, r) =>
    [...row.children].flatMap((cell, i) => {
      const want = tierOf(headers[i]);
      const got = tierOf(cell);
      return got === want
        ? []
        : [`row ${r + 1}, "${headers[i].textContent?.trim() || `column ${i + 1}`}": the cell is ${got}, its header ${want}`];
    }),
  );
}

/** How many of a table's body rows line up with its header — the subject `tierMismatches` reads (a spec asserts it is real). */
export function gridRows(table: Element): number {
  const columns = headerCells(table).length;
  return [...table.querySelectorAll(':scope > tbody > tr')].filter(
    (row) => row.children.length === columns && [...row.children].every((c) => (c as HTMLTableCellElement).colSpan <= 1),
  ).length;
}
