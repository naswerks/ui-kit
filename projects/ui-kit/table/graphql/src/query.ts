import type { NasTableSortKey } from '@naswerks/ui-kit/table/source';

const isEnd = (end: unknown): end is number | string =>
  (typeof end === 'number' && Number.isFinite(end)) || (typeof end === 'string' && end.trim() !== '');

/** Whether a column's value is a range: an object written as one, holding nothing but `from` and `to`. */
function isRange(value: unknown): value is { readonly from?: unknown; readonly to?: unknown } {
  return isRecord(value) && Object.keys(value).every((key) => key === 'from' || key === 'to');
}

/** Whether a column's value filters anything: an empty text, an empty list, a range with no end, `null` and `undefined` do not. */
function isSet(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (isRange(value)) return isEnd(value.from) || isEnd(value.to);
  return true;
}

/** Whether a filter holds one value per column: an object written as one, not a list, a date or an instance of a class. */
function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const made: unknown = Object.getPrototypeOf(value);
  return made === Object.prototype || made === null;
}

/**
 * One column's value as a server filters by it: a text is contained, a list holds the value, a range holds it between its ends, a
 * number or a boolean equals it. A value of another kind is refused, and so is a number JSON writes as `null`: the page says what
 * they mean in its own `where`.
 */
function conditionOf(key: string, value: unknown): unknown {
  if (typeof value === 'string') return { contains: value.trim() };
  if (Array.isArray(value)) return { in: [...(value as readonly unknown[])] };
  if (isRange(value)) return { ...(isEnd(value.from) ? { gte: value.from } : {}), ...(isEnd(value.to) ? { lte: value.to } : {}) };
  if (typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) return { eq: value };
  throw new TypeError(`The filter of "${key}" is not a text, a list, a range, a number or a boolean: pass \`where\` to send it.`);
}

// The `where` of a page that passes none. It reads the filter the kit's column filters write, one value per column, and nothing
// else: a filter of any other shape is the page's own, to map in `where` or to send from `run`, so it is sent as none. A filter it
// does read is sent whole or refused, never in part: rows that pass some of its columns would stand under chips that name them all.
/** A filter of one value per column as HotChocolate's `where`: `null` when no column is set, and for a filter of any other shape. */
export function columnsWhere(filter: unknown): unknown {
  if (!isRecord(filter)) return null;
  const conditions = Object.entries(filter)
    .filter(([, value]) => isSet(value))
    .map(([key, value]) => ({ [key]: conditionOf(key, value) }));
  return conditions.length > 1 ? { and: conditions } : (conditions[0] ?? null);
}

/** A sort as HotChocolate's `order`, key by key: `null` when there is none, so the order the server gives its list stands. */
export function sortOrder(sort: readonly NasTableSortKey[]): unknown {
  return sort.length === 0 ? null : sort.map(({ key, dir }) => ({ [key]: dir === 'asc' ? 'ASC' : 'DESC' }));
}

/** The `where` and the `order` of a request. A page's own functions write them, whatever the filter and the sort are. */
export function variablesOf<F>(
  options: { where?(filter: F): unknown; order?(sort: readonly NasTableSortKey[]): unknown },
  request: { readonly filter: F; readonly sort: readonly NasTableSortKey[] },
): { readonly where: unknown; readonly order: unknown } {
  return {
    where: options.where ? options.where(request.filter) : columnsWhere(request.filter),
    order: options.order ? options.order(request.sort) : sortOrder(request.sort),
  };
}

// A field a server left empty beside an error comes back as `null`, and a function that forgot its `return` answers `undefined`.
// Neither says the list is empty, so neither is shown as an empty list: the request fails, and the table says so.
/** What `run` returned, refused when it is nothing. */
export function answered<T>(page: T | null | undefined): T {
  if (page === null || page === undefined) {
    throw new Error('`run` returned nothing: return the field your query read, or `{ denied: true }`.');
  }
  return page;
}
