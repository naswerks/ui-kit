import type { NasTableAnswer, NasTableRequest } from '@naswerks/ui-kit/table/source';
import { cursorPage, offsetPage, type Filters } from '../app/connection';
import type { Row } from '../app/data';

type Load = (request: NasTableRequest<Filters, string>) => Promise<NasTableAnswer<Row>>;

/** A source's `load` over the list paged by offset, through the page's own connection, as AG Grid's side reads it. */
export function offsetLoad(api: string): Load {
  return async ({ start, count, sort, filter, signal }) => {
    const page = await offsetPage(api, { start, count, sort, filter }, signal);
    return { rows: page.rows, total: page.total };
  };
}

/**
 * A source's `load` over the same list as a connection. A source asks by place and a connection answers by cursor, so the cursor
 * after each page is kept by the place the next page starts at; a list read from its start is a new list, with new cursors.
 */
export function cursorLoad(api: string): Load {
  const after = new Map<number, string | null>();
  return async ({ start, count, sort, filter, signal }) => {
    if (start === 0) after.clear();
    const page = await cursorPage(api, { start, count, sort, filter }, after.get(start) ?? null, signal);
    after.set(start + page.rows.length, page.endCursor);
    return { rows: page.rows, total: page.total };
  };
}
