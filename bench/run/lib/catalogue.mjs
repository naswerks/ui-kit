/**
 * What the comparison measures: every row of its results, in the order they are printed, and the pages that are opened to fill
 * them. A page is opened once for each grid in each round and fills several rows, in steps that run in the order written.
 */
import { SERVER_ROWS } from './server.mjs';

const count = (n) => n.toLocaleString('en-US');
const sized = (rows, columns = 6) => `${count(rows)} × ${columns}`;

/**
 * One reading of a row: its name in a run's values, how it is printed, and whether the verdict reads it. A row's first reading is
 * the one its ratio is of.
 */
const M = {
  ms: { key: 'ms', label: '', unit: ' ms', digits: 0, judged: true },
  cpu: { key: 'cpu', label: '', unit: ' ms a frame', digits: 1, judged: true },
  blank: { key: 'blank', label: 'frames with a blank area', unit: '%', digits: 0, judged: true },
  script: { key: 'script', label: 'script', unit: ' ms', digits: 1 },
  layout: { key: 'layout', label: 'layout', unit: ' ms', digits: 1 },
  elements: { key: 'elements', label: 'elements', unit: '', digits: 0 },
  jumps: { key: 'jumps', label: 'frames with a row out of place', unit: '%', digits: 0, judged: true },
  farthest: { key: 'farthest', label: 'the farthest', unit: ' px', digits: 0 },
  lands: { key: 'lands', label: 'lands on row', unit: '', digits: 0 },
  mb: { key: 'mb', label: '', unit: ' MB', digits: 1, judged: true },
  kb: { key: 'kb', label: '', unit: ' kB', digits: 1, judged: true },
  requests: { key: 'requests', label: 'requests', unit: '', digits: 0, judged: true },
  drag: { key: 'drag', label: 'the drag', unit: ' s', digits: 2, judged: true },
  after: { key: 'ms', label: 'rows after letting go', unit: ' ms', digits: 0, judged: true },
  holes: { key: 'holes', label: 'frames showing a placeholder', unit: '%', digits: 0, judged: true },
  own: { key: 'ms', label: "less the server's own time", unit: ' ms', digits: 0, judged: true },
  kept: { key: 'kept', label: 'rows kept', unit: '', digits: 0, judged: true },
  twice: { key: 'twice', label: 'rows held twice', unit: '', digits: 0 },
  rate: { key: 'rate', label: 'put in a second', unit: '', digits: 0 },
  late: { key: 'late', label: 'the last one shows after', unit: ' ms', digits: 0 },
};

const SCROLL = [M.cpu, M.blank, M.script, M.layout];
const ROWS_SIZES = [5000, 100_000, 500_000, 1_000_000];
/** The wide tables: rows by columns. */
const WIDE = { fifty: sized(10_000, 50), twoHundred: sized(10_000, 200), thousands: sized(1000, 5000) };
/** The streams of updates: how many a second, into how many rows. */
const STREAMS = [
  { rate: 1000, rows: 100_000 },
  { rate: 10_000, rows: 100_000 },
  { rate: 100_000, rows: 100_000 },
  { rate: 10_000, rows: 1_000_000 },
];
const streamName = (rate) => `A stream of updates, ${count(rate)} a second`;

/**
 * The rows of the results. `needs` names a part of the kit without which the row reads "not in this kit"; `uses` names one the
 * kit's side is built with when it has it, and says so when it has not. `lands` is the row a jump must show, give or take `within`.
 */
export const RESULTS = [
  ...[5000, 100_000, 1_000_000].map((n) => ({ id: 'L1', name: 'First draw', size: sized(n), measures: [M.ms] })),
  { id: 'L1', name: 'First draw', size: WIDE.thousands, measures: [M.ms], uses: 'virtual-columns' },
  ...ROWS_SIZES.map((n) => ({ id: 'L2', name: 'Steady scroll, 96 px a frame', size: sized(n), measures: SCROLL })),
  ...ROWS_SIZES.map((n) => ({ id: 'L3', name: 'Fast scroll, 960 px a frame', size: sized(n), measures: SCROLL })),
  ...Object.values(WIDE).map((size) => ({
    id: 'L4',
    name: 'Wide table scrolled down',
    size,
    measures: [...SCROLL, M.elements],
    uses: 'virtual-columns',
  })),
  ...[WIDE.twoHundred, WIDE.thousands].map((size) => ({
    id: 'L5',
    name: 'Wide table scrolled sideways',
    size,
    measures: [...SCROLL, M.elements],
    uses: 'virtual-columns',
  })),
  { id: 'L6', name: 'Rows of three heights', size: sized(20_000), measures: [M.cpu, M.jumps, M.farthest] },
  { id: 'L7', name: 'Cells that are Angular components', size: sized(10_000), measures: [M.cpu] },
  ...[100_000, 1_000_000].flatMap((n) => [
    { id: 'L8', name: 'Jump to the middle', size: sized(n), measures: [M.ms, M.lands], lands: { row: n / 2, within: n / 100 } },
    { id: 'L8', name: 'Jump to the end', size: sized(n), measures: [M.ms, M.lands], lands: { row: n, within: 0 } },
  ]),
  ...[100_000, 1_000_000].flatMap((n) => [
    { id: 'L9', name: 'Sort by number', size: sized(n), measures: [M.ms] },
    { id: 'L9', name: 'Sort by text', size: sized(n), measures: [M.ms] },
    { id: 'L9', name: 'Filter by text', size: sized(n), measures: [M.ms] },
  ]),
  ...[5000, 100_000, 1_000_000].flatMap((n) => [
    { id: 'L10', name: '100 updates, one by one', size: sized(n), measures: [M.ms] },
    { id: 'L10', name: '1,000 updates in one call', size: sized(n), measures: [M.ms], needs: 'set-rows' },
  ]),
  ...[100_000, 1_000_000].map((n) => ({ id: 'L11', name: 'Memory, the rows left out', size: sized(n), measures: [M.mb] })),
  { id: 'L12', name: 'JavaScript added to an app, gzipped', size: 'every table entry', measures: [M.kb] },
  ...STREAMS.map(({ rate, rows }) => ({
    id: 'L13',
    name: streamName(rate),
    size: sized(rows),
    measures: [M.cpu, M.script, M.layout, M.rate, M.late],
  })),
  { id: 'L14', name: 'Four selects in every row', size: sized(10_000), measures: [M.cpu] },
  { id: 'S1', name: 'First rows', size: count(SERVER_ROWS), measures: [M.ms], needs: 'blocks', uses: 'graphql' },
  {
    id: 'S2',
    name: 'Jump to row 50,000',
    size: count(SERVER_ROWS),
    measures: [M.ms, M.requests, M.lands],
    lands: { row: 50_001, within: 2 },
    needs: 'blocks',
    uses: 'graphql',
  },
  {
    id: 'S3',
    name: 'Drag the scrollbar to row 80,000 in 60 steps',
    size: count(SERVER_ROWS),
    measures: [M.drag, M.requests, M.after, M.lands],
    lands: { row: 80_001, within: 2 },
    needs: 'blocks',
    uses: 'graphql',
  },
  {
    id: 'S4',
    name: 'Steady scroll through 2,000 rows',
    size: count(SERVER_ROWS),
    measures: [M.holes, M.requests],
    needs: 'blocks',
    uses: 'graphql',
  },
  { id: 'S5', name: 'Sort on the server', size: count(SERVER_ROWS), measures: [M.own, M.requests], needs: 'blocks', uses: 'graphql' },
  { id: 'S5', name: 'Filter on the server', size: count(SERVER_ROWS), measures: [M.own, M.requests], needs: 'blocks', uses: 'graphql' },
  {
    id: 'S6',
    name: 'Memory after 100 blocks with a limit of 10',
    size: count(SERVER_ROWS),
    measures: [M.mb, M.kept],
    needs: 'blocks',
    uses: 'graphql',
  },
  {
    id: 'S7',
    name: 'Page after page on cursor paging',
    size: '2,000 rows',
    measures: [M.requests, M.twice],
    uses: 'graphql',
  },
].map((row) => ({ ...row, key: `${row.id} ${row.name} ${row.size}` }));

const keyOf = (id, name, size) => {
  const found = RESULTS.find((row) => row.id === id && row.name.startsWith(name) && row.size === size);
  if (!found) throw new Error(`the results have no row ${id} ${name} ${size}`);
  return found.key;
};

/** The steps that fill the scroll rows of a list of rows the page holds. */
const scrolls = (n) => [
  { step: 'scroll', row: keyOf('L2', 'Steady', sized(n)), axis: 'y', px: 96 },
  { step: 'scroll', row: keyOf('L3', 'Fast', sized(n)), axis: 'y', px: 960 },
];
const jumps = (n) => [
  { step: 'jump', row: keyOf('L8', 'Jump to the middle', sized(n)), where: 'middle' },
  { step: 'jump', row: keyOf('L8', 'Jump to the end', sized(n)), where: 'end' },
];
const updates = (n) => [
  { step: 'update', row: keyOf('L10', '100 updates', sized(n)) },
  { step: 'updateAll', row: keyOf('L10', '1,000 updates', sized(n)) },
];
const sorts = (n) => [
  { step: 'sort', row: keyOf('L9', 'Sort by number', sized(n)), column: 'amount' },
  { step: 'sort', row: keyOf('L9', 'Sort by text', sized(n)), column: 'name' },
  { step: 'filter', row: keyOf('L9', 'Filter by text', sized(n)), column: 'name', text: 'Park' },
];
const streams = (n) =>
  STREAMS.filter(({ rows }) => rows === n).map(({ rate }) => ({ step: 'stream', row: keyOf('L13', streamName(rate), sized(n)), rate }));
const server = (id, name) => keyOf(id, name, count(SERVER_ROWS));

/**
 * The pages. `query` is the case the page draws (src/app/case.ts); the grid and, for a server's list, the server's address are
 * added when it is opened.
 */
export const PAGES = [
  {
    title: '5,000 rows',
    query: { rows: 5000 },
    steps: [{ step: 'draw', row: keyOf('L1', 'First draw', sized(5000)) }, ...scrolls(5000), ...updates(5000)],
  },
  {
    title: '100,000 rows',
    query: { rows: 100_000 },
    steps: [
      { step: 'draw', row: keyOf('L1', 'First draw', sized(100_000)) },
      { step: 'memory', row: keyOf('L11', 'Memory', sized(100_000)) },
      ...scrolls(100_000),
      ...jumps(100_000),
      ...updates(100_000),
      ...sorts(100_000),
    ],
  },
  { title: '500,000 rows', query: { rows: 500_000 }, steps: scrolls(500_000) },
  {
    title: '1,000,000 rows',
    query: { rows: 1_000_000 },
    steps: [
      { step: 'draw', row: keyOf('L1', 'First draw', sized(1_000_000)) },
      { step: 'memory', row: keyOf('L11', 'Memory', sized(1_000_000)) },
      ...scrolls(1_000_000),
      ...jumps(1_000_000),
      ...updates(1_000_000),
      ...sorts(1_000_000),
    ],
  },
  { title: '100,000 rows, updates streamed', query: { rows: 100_000 }, steps: streams(100_000) },
  { title: '1,000,000 rows, updates streamed', query: { rows: 1_000_000 }, steps: streams(1_000_000) },
  {
    title: '50 columns',
    query: { rows: 10_000, columns: 50 },
    steps: [{ step: 'scroll', row: keyOf('L4', 'Wide', WIDE.fifty), axis: 'y', px: 96 }],
  },
  {
    title: '200 columns',
    query: { rows: 10_000, columns: 200 },
    steps: [
      { step: 'scroll', row: keyOf('L4', 'Wide', WIDE.twoHundred), axis: 'y', px: 96 },
      { step: 'scroll', row: keyOf('L5', 'Wide', WIDE.twoHundred), axis: 'x', px: 96 },
    ],
  },
  {
    title: '5,000 columns',
    query: { rows: 1000, columns: 5000 },
    steps: [
      { step: 'draw', row: keyOf('L1', 'First draw', WIDE.thousands) },
      { step: 'scroll', row: keyOf('L4', 'Wide', WIDE.thousands), axis: 'y', px: 96 },
      { step: 'scroll', row: keyOf('L5', 'Wide', WIDE.thousands), axis: 'x', px: 96 },
    ],
  },
  {
    title: 'three heights',
    query: { rows: 20_000, heights: 3 },
    steps: [
      { step: 'scroll', row: keyOf('L6', 'Rows of three heights', sized(20_000)), axis: 'y', px: 96 },
      { step: 'drift', row: keyOf('L6', 'Rows of three heights', sized(20_000)) },
    ],
  },
  {
    title: 'component cells',
    query: { rows: 10_000, cells: 'components' },
    steps: [{ step: 'scroll', row: keyOf('L7', 'Cells', sized(10_000)), axis: 'y', px: 96 }],
  },
  {
    title: 'select cells',
    query: { rows: 10_000, cells: 'selects' },
    steps: [{ step: 'scroll', row: keyOf('L14', 'Four selects', sized(10_000)), axis: 'y', px: 96 }],
  },
  {
    title: "a server's list",
    query: { list: 'server', paging: 'offset', wait: 100 },
    steps: [
      { step: 'draw', row: server('S1', 'First rows') },
      { step: 'toRow', row: server('S2', 'Jump'), index: 50_000 },
      { step: 'drag', row: server('S3', 'Drag'), index: 80_000, steps: 60 },
      { step: 'walk', row: server('S4', 'Steady'), px: 192, frames: 500 },
      { step: 'serverSort', row: server('S5', 'Sort'), column: 'name' },
      { step: 'serverFilter', row: server('S5', 'Filter'), column: 'status', text: 'Open' },
    ],
  },
  {
    title: "a server's list, ten blocks kept",
    query: { list: 'server', paging: 'offset', wait: 0, limit: 10 },
    steps: [{ step: 'blocks', row: server('S6', 'Memory'), count: 100, size: 100 }],
  },
  {
    title: "a server's list by cursor",
    query: { list: 'server', paging: 'cursor' },
    steps: [{ step: 'pages', row: keyOf('S7', 'Page after page', '2,000 rows'), want: 2000, size: 100 }],
  },
];

/** The row of the JavaScript's weight, which no page fills: three builds do. */
export const SIZE_ROW = keyOf('L12', 'JavaScript', 'every table entry');
