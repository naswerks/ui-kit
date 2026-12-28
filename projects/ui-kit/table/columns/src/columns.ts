/** A column, with its key, label and width. */
export interface NasColumn {
  readonly key: string;
  readonly label: string;
  readonly width: number;
}

/** The options for `columnsOf`. */
export interface NasColumnsOptions {
  /** Keys to leave out. */
  readonly skip?: readonly string[];
  /** Returns the label of a column. By default, `readingAt` becomes "Reading at". */
  readonly label?: (key: string) => string;
  /** The smallest width, in pixels. The default is 72. */
  readonly min?: number;
  /** The largest width, in pixels. The default is 320. */
  readonly max?: number;
  /** The width of a character, in pixels. The default is 8. */
  readonly charWidth?: number;
}

/** A key's own words: camel case and underscores split, the first letter capital. */
function wordsOf(key: string): string {
  const words = key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// The columns of rows whose fields are known only at run time (a reading of fifty or more measures): one column a key, in the
// order the keys first appear, each as wide as its widest value or its header, within `min` and `max`, plus the cell's padding.
// The page writes one `<th>` and one `<td>` a column in an `@for`, each `[style.width.px]`; the table is then as wide as its
// columns and scrolls sideways in its area, its first column pinned at the start.
/** Creates a column for each key in your data, with a width that fits its content. */
export function columnsOf(rows: readonly Readonly<Record<string, unknown>>[], options: NasColumnsOptions = {}): NasColumn[] {
  const skip = new Set(options.skip ?? []);
  const min = options.min ?? 72;
  const max = options.max ?? 320;
  const char = options.charWidth ?? 8;
  const widest = new Map<string, number>();
  for (const row of rows) {
    for (const [key, value] of Object.entries(row)) {
      if (skip.has(key)) continue;
      const length = value === null || value === undefined ? 1 : String(value).length;
      widest.set(key, Math.max(widest.get(key) ?? 0, length));
    }
  }
  return [...widest].map(([key, length]) => {
    const label = options.label?.(key) ?? wordsOf(key);
    const width = Math.round(Math.min(max, Math.max(min, Math.max(length, label.length) * char + 32)));
    return { key, label, width };
  });
}
