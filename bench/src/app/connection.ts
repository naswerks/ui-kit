import type { Row } from './data';

/** A server list's filter: one value per column, as the kit's column filters write it. */
export type Filters = Readonly<Record<string, unknown>>;

/** What a grid asks its server for: rows from a place, in a sort's order, under a filter. */
export interface Question {
  readonly start: number;
  readonly count: number;
  readonly sort: readonly { readonly key: string; readonly dir: 'asc' | 'desc' }[];
  readonly filter: Filters | null;
}

/** One answer: its rows, the number of rows in the whole list, and the cursor after its last row where the paging has cursors. */
export interface Page {
  readonly rows: Row[];
  readonly total: number;
  readonly endCursor: string | null;
}

const FIELDS = 'id n name status owner amount due';

/** A list paged by offset, as HotChocolate's offset paging shapes it. */
export const OFFSET_QUERY = `query Rows($skip: Int, $take: Int, $where: RowFilterInput, $order: [RowSortInput!]) {
  rows(skip: $skip, take: $take, where: $where, order: $order) { items { ${FIELDS} } totalCount }
}`;

/** The same list as a connection, paged by cursor. */
export const CURSOR_QUERY = `query RowsAfter($first: Int, $after: String, $where: RowFilterInput, $order: [RowSortInput!]) {
  rowsConnection(first: $first, after: $after, where: $where, order: $order) {
    nodes { ${FIELDS} } pageInfo { endCursor hasNextPage } totalCount
  }
}`;

/** Sends a query and answers its data; a server's error is thrown. */
export async function post<Data>(api: string, query: string, variables: object, signal?: AbortSignal): Promise<Data> {
  const response = await fetch(api, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal: signal ?? null,
  });
  const answer = (await response.json()) as { data?: Data | null; errors?: readonly { message: string }[] };
  if (answer.errors?.length || !answer.data) throw new Error(answer.errors?.[0]?.message ?? 'The server answered no data.');
  return answer.data;
}

/** A filter as the server's `where`: a text is contained, a list holds the value; several columns are joined by `and`. */
export function whereOf(filter: Filters | null): unknown {
  const conditions = Object.entries(filter ?? {}).map(([key, value]) => ({
    [key]: Array.isArray(value) ? { in: value } : { contains: value },
  }));
  return conditions.length > 1 ? { and: conditions } : (conditions[0] ?? null);
}

/** A sort as the server's `order`; `null` for none. */
export function orderOf(sort: Question['sort']): unknown {
  return sort.length === 0 ? null : sort.map(({ key, dir }) => ({ [key]: dir === 'asc' ? 'ASC' : 'DESC' }));
}

/** One page by offset. */
export async function offsetPage(api: string, question: Question, signal?: AbortSignal): Promise<Page> {
  const variables = { skip: question.start, take: question.count, where: whereOf(question.filter), order: orderOf(question.sort) };
  const { rows } = await post<{ rows: { items: Row[]; totalCount: number } }>(api, OFFSET_QUERY, variables, signal);
  return { rows: rows.items, total: rows.totalCount, endCursor: null };
}

/** One page after a cursor; `null` reads from the start of the list. */
export async function cursorPage(api: string, question: Question, after: string | null, signal?: AbortSignal): Promise<Page> {
  const variables = { first: question.count, after, where: whereOf(question.filter), order: orderOf(question.sort) };
  const { rowsConnection: page } = await post<{
    rowsConnection: { nodes: Row[]; pageInfo: { endCursor: string | null }; totalCount: number };
  }>(api, CURSOR_QUERY, variables, signal);
  return { rows: page.nodes, total: page.totalCount, endCursor: page.pageInfo.endCursor };
}
