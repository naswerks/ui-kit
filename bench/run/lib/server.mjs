/**
 * The server of the server scenarios: one list of 100,000 rows, served the way a HotChocolate server serves a list, in both of
 * its paging shapes, with its `where` and its `order`:
 *
 *   rows(skip, take, where, order)                  { items, pageInfo, totalCount }
 *   rowsConnection(first, after, where, order)      { nodes, edges, pageInfo { endCursor hasNextPage }, totalCount }
 *
 * A request may ask for at most 200 rows, and every answer is held back 50 ms: the server is that far away. Each sorted and
 * filtered list is made once and kept, and each request is written down with the time its own work took, so a reading can leave
 * the server's work out.
 */
import { Buffer } from 'node:buffer';
import http from 'node:http';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';
import { setTimeout } from 'node:timers';

const { buildSchema, graphql } = createRequire(import.meta.url)('graphql');

export const SERVER_ROWS = 100_000;
export const SERVER_DELAY_MS = 50;
export const MOST_ROWS = 200;

const schema = buildSchema(`
  enum SortEnumType { ASC DESC }
  input StringOperationFilterInput { eq: String contains: String in: [String!] }
  input RowFilterInput {
    and: [RowFilterInput!]
    name: StringOperationFilterInput
    status: StringOperationFilterInput
    owner: StringOperationFilterInput
  }
  input RowSortInput { n: SortEnumType name: SortEnumType status: SortEnumType owner: SortEnumType amount: SortEnumType due: SortEnumType }
  type Row { id: ID! n: Int! name: String! status: String! owner: String! amount: Float! due: String! }
  type CollectionSegmentInfo { hasNextPage: Boolean! hasPreviousPage: Boolean! }
  type RowsCollectionSegment { items: [Row!] pageInfo: CollectionSegmentInfo! totalCount: Int! }
  type PageInfo { hasNextPage: Boolean! hasPreviousPage: Boolean! startCursor: String endCursor: String }
  type RowsEdge { cursor: String! node: Row! }
  type RowsConnection { nodes: [Row!] edges: [RowsEdge!] pageInfo: PageInfo! totalCount: Int! }
  type Query {
    rows(skip: Int, take: Int, where: RowFilterInput, order: [RowSortInput!]): RowsCollectionSegment
    rowsConnection(first: Int, after: String, where: RowFilterInput, order: [RowSortInput!]): RowsConnection
  }
`);

const FIRST = ['Ada', 'Ben', 'Cleo', 'Dev', 'Eli', 'Faye', 'Gus', 'Hana'];
const LAST = ['Park', 'Ortiz', 'Varga', 'Lund', 'Moss', 'Reyes', 'Holm'];
const STATUS = ['Open', 'Waiting', 'Done'];
const ROWS = Array.from({ length: SERVER_ROWS }, (_, at) => ({
  id: `r${at + 1}`,
  n: at + 1,
  name: `${FIRST[(at * 7919) % FIRST.length]} ${LAST[(at * 104729) % LAST.length]} ${(at * 7919) % 100003}`,
  status: STATUS[at % STATUS.length],
  owner: `${FIRST[at % FIRST.length]} ${LAST[(at * 7) % LAST.length]}`,
  amount: ((at * 37) % 9973) + 0.5,
  due: `2026-${String(1 + (at % 12)).padStart(2, '0')}-${String(1 + (at % 28)).padStart(2, '0')}`,
}));

/** Whether a row passes a `where`: every column named, and every part of an `and`. */
function passes(row, where) {
  if (!where) return true;
  return Object.entries(where).every(([key, test]) => {
    if (key === 'and') return test.every((part) => passes(row, part));
    return (
      (test.eq == null || row[key] === test.eq) &&
      (test.contains == null || String(row[key]).includes(test.contains)) &&
      (test.in == null || test.in.includes(row[key]))
    );
  });
}

const lists = new Map();

/** The whole list under a `where` and an `order`, made on its first request and kept. */
function listOf(where, order) {
  const key = JSON.stringify([where ?? null, order ?? null]);
  let list = lists.get(key);
  if (!list) {
    list = where ? ROWS.filter((row) => passes(row, where)) : ROWS;
    const keys = (order ?? []).flatMap((each) => Object.entries(each));
    if (keys.length > 0) {
      list = [...list].sort((a, b) => {
        for (const [column, way] of keys) if (a[column] !== b[column]) return (a[column] < b[column] ? -1 : 1) * (way === 'ASC' ? 1 : -1);
        return 0;
      });
    }
    lists.set(key, list);
  }
  return list;
}

function atMost(count) {
  if (count > MOST_ROWS) throw new Error(`A request may ask for at most ${MOST_ROWS} rows.`);
  return Math.max(0, count);
}

const cursorOf = (place) => Buffer.from(String(place)).toString('base64');
const placeOf = (cursor) => Number(Buffer.from(cursor, 'base64').toString());

const rootValue = {
  rows: ({ skip, take, where, order }) => {
    const list = listOf(where, order);
    const start = Math.max(0, skip ?? 0);
    const end = start + atMost(take ?? 50);
    return {
      items: list.slice(start, end),
      totalCount: list.length,
      pageInfo: { hasNextPage: end < list.length, hasPreviousPage: start > 0 },
    };
  },
  rowsConnection: ({ first, after, where, order }) => {
    const list = listOf(where, order);
    const start = after == null ? 0 : placeOf(after) + 1;
    const nodes = list.slice(start, start + atMost(first ?? 50));
    const end = start + nodes.length;
    return {
      nodes,
      edges: nodes.map((node, at) => ({ node, cursor: cursorOf(start + at) })),
      totalCount: list.length,
      pageInfo: {
        hasNextPage: end < list.length,
        hasPreviousPage: start > 0,
        startCursor: nodes.length > 0 ? cursorOf(start) : null,
        endCursor: nodes.length > 0 ? cursorOf(end - 1) : null,
      },
    };
  },
};

const HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-max-age': '600',
  'content-type': 'application/json',
};

/**
 * Starts the server on a free port. `log` holds each request since the last `reset()`: its variables and the milliseconds of the
 * server's own work on it.
 */
export function startServer() {
  const log = [];
  return new Promise((ready) => {
    const server = http.createServer((request, response) => {
      if (request.method === 'OPTIONS') {
        response.writeHead(204, HEADERS);
        response.end();
        return;
      }
      let body = '';
      request.on('data', (chunk) => (body += chunk));
      request.on('end', async () => {
        const start = performance.now();
        let answer;
        try {
          const { query, variables } = JSON.parse(body);
          answer = await graphql({ schema, source: query, rootValue, variableValues: variables });
          log.push({ variables, ms: performance.now() - start, failed: Boolean(answer.errors?.length) });
        } catch (error) {
          answer = { errors: [{ message: String(error?.message ?? error) }] };
        }
        setTimeout(() => {
          response.writeHead(200, HEADERS);
          response.end(JSON.stringify(answer));
        }, SERVER_DELAY_MS);
      });
    });
    server.listen(0, () =>
      ready({
        url: `http://localhost:${server.address().port}/graphql`,
        log,
        reset: () => log.splice(0),
        close: () => server.close(),
      }),
    );
  });
}
