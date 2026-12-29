import { cursorRows, offsetRows, type NasCursorPage, type NasOffsetPage } from '@naswerks/ui-kit/table/graphql';
import type { NasTableAnswer, NasTableRequest } from '@naswerks/ui-kit/table/source';
import { CURSOR_QUERY, OFFSET_QUERY, post, type Filters } from '../app/connection';
import type { Row } from '../app/data';

type Load = (request: NasTableRequest<Filters, string>) => Promise<NasTableAnswer<Row>>;

/** A source's `load` over the list paged by offset: the kit writes the variables, the page sends the query. */
export function offsetLoad(api: string): Load {
  return offsetRows<Row, Filters>({
    run: async (variables, signal) => (await post<{ rows: NasOffsetPage<Row> }>(api, OFFSET_QUERY, variables, signal)).rows,
  });
}

/** A source's `load` over the same list as a connection: the kit keeps the cursors. */
export function cursorLoad(api: string): Load {
  return cursorRows<Row, Filters>({
    run: async (variables, signal) =>
      (await post<{ rowsConnection: NasCursorPage<Row> }>(api, CURSOR_QUERY, variables, signal)).rowsConnection,
  });
}
