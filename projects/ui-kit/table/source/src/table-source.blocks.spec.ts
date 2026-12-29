import { tableSource, type NasTableAnswer, type NasTableOptions, type NasTableRequest } from './table-source';

interface Person {
  readonly id: string;
  readonly name: string;
}

interface Call {
  readonly request: NasTableRequest<string | undefined>;
  answer(rows: readonly Person[], total?: number | null): void;
  fail(reason: unknown): void;
}

/** A server whose every answer the test gives by hand, in the order it chooses. */
function server() {
  const calls: Call[] = [];
  const load = (request: NasTableRequest<string | undefined>) =>
    new Promise<NasTableAnswer<Person>>((resolve, reject) =>
      calls.push({ request, answer: (rows, total = null) => resolve({ rows, total }), fail: reject }),
    );
  return { calls, load };
}

const people = (start: number, count: number, tag = ''): Person[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${start + i}`, name: `Person ${start + i}${tag}` }));

/** Lets every answered promise settle. */
const settle = () => new Promise<void>((done) => setTimeout(done, 0));
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** A list of 1,000 people in blocks mode, ten to a page, that reads as soon as it is asked. Its first page has landed. */
async function make(options: Partial<NasTableOptions<Person, string, string | undefined>> = {}, total: number | null = 1000) {
  const host = server();
  const source = tableSource<Person, string, string | undefined>({
    key: (row) => row.id,
    load: host.load,
    pageSize: 10,
    mode: 'blocks',
    loadDelay: 0,
    ...options,
  });
  source.attach();
  host.calls[0]!.answer(people(0, 10), total);
  await settle();
  return { source, calls: host.calls };
}

const asked = (call: Call) => ({ start: call.request.start, count: call.request.count });
/** Answers a call with the people its request asks for, of a list `total` long. */
const give = (call: Call, total: number | null = 1000, tag = ''): void =>
  call.answer(people(call.request.start, Math.max(0, Math.min(call.request.count, (total ?? 1000) - call.request.start)), tag), total);

describe('the table source in blocks mode', () => {
  it('is as long as the whole list from its first answer, with the rows of its first page on hand', async () => {
    const { source, calls } = await make();
    expect(calls.map(asked)).toEqual([{ start: 0, count: 10 }]);
    expect([source.state(), source.total(), source.placeCount(), source.rows().length, source.tail()]).toEqual([
      'ready',
      1000,
      1000,
      10,
      'end',
    ]);
    expect(source.rowAt(0)?.id).toBe('p0');
    expect(source.rowAt(9)?.id).toBe('p9');
    expect(source.rowAt(10), 'a place whose page is not on hand').toBeUndefined();
    expect(source.rowAt(999)).toBeUndefined();
    expect(source.indexOf('p3')).toBe(3);
    expect(source.indexOf('p500')).toBe(-1);
  });

  it('reads the pages under the rows shown, wherever in the list they are, each in its own place', async () => {
    const { source, calls } = await make();
    source.setVisibleRange(495, 12);
    expect(calls.slice(1).map(asked), 'the two pages the rows shown stand in').toEqual([
      { start: 490, count: 10 },
      { start: 500, count: 10 },
    ]);
    source.setVisibleRange(495, 12);
    expect(calls.length, 'asked once, however often the same rows are named').toBe(3);
    give(calls[2]!);
    await settle();
    expect(source.rowAt(503)?.id).toBe('p503');
    expect(source.rowAt(495), 'the other page is still on its way').toBeUndefined();
    give(calls[1]!);
    await settle();
    expect(source.rowAt(495)?.id).toBe('p495');
    expect(source.indexOf('p507')).toBe(507);
    expect(
      source.rows().map((row) => row.id),
      'every row on hand, in the order of the list',
    ).toEqual([...people(0, 10), ...people(490, 20)].map((row) => row.id));
    expect(source.refreshing(), 'a page read for the first time is no refresh').toBe(false);
  });

  it('joins neighboring pages into one request, up to the most rows a request may ask for', async () => {
    const { source, calls } = await make({ maxCount: 30 });
    source.setVisibleRange(495, 12);
    expect(calls.slice(1).map(asked)).toEqual([{ start: 490, count: 20 }]);
    give(calls[1]!);
    await settle();
    expect([source.rowAt(490)?.id, source.rowAt(509)?.id]).toEqual(['p490', 'p509']);
  });

  it('reads half a page ahead in the way the rows shown last moved, and none ahead while they rest', async () => {
    const { source, calls } = await make();
    source.setVisibleRange(0, 6);
    expect(calls.length, 'at rest on rows it has: nothing').toBe(1);
    source.setVisibleRange(2, 6);
    expect(calls.slice(1).map(asked), 'moving down, the rows shown end at 8 and five more reach into the next page').toEqual([
      { start: 10, count: 10 },
    ]);
    give(calls[1]!);
    await settle();
    source.setVisibleRange(300, 4);
    give(calls[2]!);
    await settle();
    source.setVisibleRange(299, 4);
    expect(calls.slice(3).map(asked), 'moving up, five rows before the first shown').toEqual([{ start: 290, count: 10 }]);
  });

  it('reads a moment after it comes to rest on rows it lacks; moving on to more of them, it reads once it has stopped', async () => {
    const { source, calls } = await make({ loadDelay: 300 });
    await wait(350);
    source.setVisibleRange(100, 6);
    expect(calls.length, 'it waits a moment to see whether the list moves on').toBe(1);
    await wait(120);
    expect(calls.slice(1).map(asked), 'at rest, it reads').toEqual([{ start: 100, count: 10 }]);
    give(calls[1]!);
    await wait(350);
    source.setVisibleRange(300, 4);
    source.setVisibleRange(500, 4);
    source.setVisibleRange(700, 4);
    await wait(120);
    expect(calls.length, 'on its way through the list it asks for none of the pages it passes').toBe(2);
    await wait(350);
    expect(calls.slice(2).map(asked), 'stopped, it reads where it stands').toEqual([{ start: 700, count: 10 }]);
    give(calls[2]!);
    await settle();
    expect(source.rowAt(700)?.id).toBe('p700');
  });

  it('gives up a page that is still on its way when the list has moved out of its reach', async () => {
    const { source, calls } = await make();
    source.setVisibleRange(100, 6);
    source.setVisibleRange(700, 4);
    expect(calls.slice(1).map(asked)).toEqual([
      { start: 100, count: 10 },
      { start: 700, count: 10 },
    ]);
    expect(calls[1]!.request.signal.aborted, 'out of reach, it is given up').toBe(true);
    give(calls[2]!);
    await settle();
    expect([source.rowAt(700)?.id, source.rowAt(100)]).toEqual(['p700', undefined]);
  });

  it('a new sort is one request from the top: the pages on hand go, and the rows shown are read again under it', async () => {
    const { source, calls } = await make();
    source.setVisibleRange(500, 3);
    give(calls[1]!);
    await settle();
    void source.setSort('name');
    expect(calls.slice(2).map(asked)).toEqual([{ start: 0, count: 10 }]);
    expect(calls[2]!.request.sort).toEqual([{ key: 'name', dir: 'asc' }]);
    expect(source.rowAt(500)?.id, 'the rows on hand stay until the answer lands').toBe('p500');
    expect(source.refreshing()).toBe(true);
    source.setVisibleRange(501, 3);
    expect(calls.length, 'while the new question is out, no page is read for the old one').toBe(3);
    calls[2]!.answer(people(0, 10, ' sorted'), 800);
    await settle();
    expect([source.total(), source.placeCount()]).toEqual([800, 800]);
    expect(source.rowAt(0)?.name).toBe('Person 0 sorted');
    expect(calls.slice(3).map(asked), 'the list is another one: the rows shown are read').toEqual([{ start: 500, count: 10 }]);
    expect(calls[3]!.request.sort).toEqual([{ key: 'name', dir: 'asc' }]);
  });

  it('setQuestion sets the sort, the filter and the page size in one request, and question reads them back', async () => {
    const { source, calls } = await make();
    void source.setSort('name');
    void source.setQuestion({ sort: [{ key: 'id', dir: 'desc' }], filter: 'ann', pageSize: 20 });
    expect(calls[1]!.request.signal.aborted, 'the question before it is given up').toBe(true);
    expect(calls.length).toBe(3);
    const request = calls[2]!.request;
    expect([request.start, request.count, request.sort, request.filter]).toEqual([0, 20, [{ key: 'id', dir: 'desc' }], 'ann']);
    expect(source.question()).toEqual({ sort: [{ key: 'id', dir: 'desc' }], filter: 'ann', pageSize: 20 });
    void source.setQuestion({ filter: undefined });
    expect(source.question(), 'what is left out stays').toEqual({ sort: [{ key: 'id', dir: 'desc' }], filter: undefined, pageSize: 20 });
  });

  it('a refresh reads the pages near the rows shown again; a page far off is read again when it is next shown', async () => {
    const { source, calls } = await make({ near: 1 });
    source.setVisibleRange(500, 6);
    give(calls[1]!);
    await settle();
    void source.refresh();
    expect(calls.slice(2).map(asked), 'the page shown and one on each side').toEqual([
      { start: 490, count: 10 },
      { start: 500, count: 10 },
      { start: 510, count: 10 },
    ]);
    expect(source.refreshing()).toBe(true);
    expect(source.rowAt(500)?.name, 'the rows on screen stay meanwhile').toBe('Person 500');
    calls.slice(2).forEach((call) => give(call, 1000, ' again'));
    await settle();
    expect([source.rowAt(500)?.name, source.refreshing()]).toEqual(['Person 500 again', false]);
    expect(source.rowAt(0)?.name, 'the first page keeps what it held').toBe('Person 0');
    source.setVisibleRange(0, 6);
    expect(calls.slice(5).map(asked), 'shown again, it is read again').toEqual([{ start: 0, count: 10 }]);
    give(calls[5]!, 1000, ' again');
    await settle();
    expect(source.rowAt(0)?.name).toBe('Person 0 again');
  });

  it('keeps no more pages than maxBlocks, dropping the ones shown longest ago, and reads a dropped one again when it is shown', async () => {
    const { source, calls } = await make({ maxBlocks: 3 });
    for (const start of [100, 200, 300, 400]) {
      source.setVisibleRange(start, 4);
      give(calls.at(-1)!);
      await settle();
    }
    expect([0, 100, 200, 300, 400].map((at) => source.rowAt(at)?.id)).toEqual([undefined, undefined, 'p200', 'p300', 'p400']);
    expect(source.rows().length).toBe(30);
    source.select('p105');
    source.setVisibleRange(105, 4);
    give(calls.at(-1)!);
    await settle();
    expect([source.rowAt(100)?.id, source.rowAt(200)?.id]).toEqual(['p100', undefined]);
    expect(source.isSelected('p105'), 'a selection is by key: it outlives the page its row was on').toBe(true);
  });

  it('puts a row in its place, one or many at a time; a row taken out leaves its place empty until the pages near are read again', async () => {
    const { source, calls } = await make();
    source.setRow({ id: 'p3', name: 'Renamed' });
    source.setRows([
      { id: 'p4', name: 'Four' },
      { id: 'p5', name: 'Five' },
      { id: 'p900', name: 'Not on hand' },
    ]);
    expect([3, 4, 5].map((at) => source.rowAt(at)?.name)).toEqual(['Renamed', 'Four', 'Five']);
    expect(source.rows().length, 'a row that is not on hand is put nowhere').toBe(10);
    source.removeRow('p6');
    expect([source.rowAt(6), source.total(), source.rows().length]).toEqual([undefined, 999, 9]);
    await wait(5);
    expect(calls.slice(1).map(asked)[0], 'the list is read again from where it is shown').toEqual({ start: 0, count: 10 });
    calls.slice(1).forEach((call) =>
      call.answer(
        people(0, 30)
          .filter((row) => row.id !== 'p6')
          .slice(call.request.start, call.request.start + call.request.count),
        999,
      ),
    );
    await settle();
    expect([source.rowAt(6)?.id, source.rowAt(9)?.id]).toEqual(['p7', 'p10']);
  });

  it('a page that cannot be read fails alone: the rows on hand stay, and retry asks for that page again', async () => {
    const { source, calls } = await make();
    source.setVisibleRange(500, 6);
    calls[1]!.fail(new Error('lost'));
    await settle();
    expect([source.state(), source.failed(), source.rowAt(0)?.id]).toEqual(['ready', true, 'p0']);
    source.setVisibleRange(500, 6);
    expect(calls.length, 'a page that failed waits for a retry').toBe(2);
    void source.retry();
    expect(calls.slice(2).map(asked)).toEqual([{ start: 500, count: 10 }]);
    give(calls[2]!);
    await settle();
    expect([source.failed(), source.rowAt(500)?.id]).toEqual([false, 'p500']);
  });

  it('a row that arrives in two pages stands where the page read last has it, and the other page is read again when next shown', async () => {
    const { source, calls } = await make();
    source.setVisibleRange(10, 6);
    // Somebody put a row in at the top since the first page was read: every row stands a place further on.
    calls[1]!.answer([{ id: 'p9', name: 'Person 9' }, ...people(10, 9)], 1001);
    await settle();
    expect(source.indexOf('p9'), 'in the page read last').toBe(10);
    expect(source.rowAt(9), 'its place in the older page waits').toBeUndefined();
    expect(source.rows().filter((row) => row.id === 'p9').length).toBe(1);
    source.setVisibleRange(0, 6);
    expect(calls.slice(2).map(asked), 'the older page, shown again, is read again').toEqual([{ start: 0, count: 10 }]);
  });

  it('with no total it is as long as what it has read and one page more, until a page comes back short', async () => {
    const { source, calls } = await make({}, null);
    expect([source.total(), source.placeCount()]).toEqual([null, 20]);
    source.setVisibleRange(8, 6);
    expect(calls.slice(1).map(asked)).toEqual([{ start: 10, count: 10 }]);
    calls[1]!.answer(people(10, 4), null);
    await settle();
    expect([source.placeCount(), source.rows().length], 'a short page is the last').toEqual([14, 14]);
    source.setVisibleRange(10, 6);
    expect(calls.length).toBe(2);
  });

  it('a list that is empty says so, and one that empties after a refresh too', async () => {
    const host = server();
    const source = tableSource<Person, string, string | undefined>({ key: (row) => row.id, load: host.load, mode: 'blocks', loadDelay: 0 });
    source.attach();
    host.calls[0]!.answer([], 0);
    await settle();
    expect([source.state(), source.placeCount(), source.rows()]).toEqual(['empty', 0, []]);
    void source.refresh();
    host.calls[1]!.answer(people(0, 3), 3);
    await settle();
    expect([source.state(), source.placeCount(), source.rows().length]).toEqual(['ready', 3, 3]);
    void source.refresh();
    host.calls[2]!.answer([], 0);
    await settle();
    expect([source.state(), source.placeCount()]).toEqual(['empty', 0]);
  });
});

describe('the table source, several rows at once', () => {
  it('setRows puts every row on hand in its place in one pass, in pages mode and in append mode', async () => {
    for (const mode of ['pages', 'append'] as const) {
      const host = server();
      const source = tableSource<Person, string, string | undefined>({ key: (row) => row.id, load: host.load, pageSize: 10, mode });
      source.attach();
      host.calls[0]!.answer(people(0, 10), 10);
      await settle();
      const before = source.rows();
      source.setRows([
        { id: 'p2', name: 'Two' },
        { id: 'p7', name: 'Seven' },
        { id: 'p99', name: 'Not here' },
      ]);
      expect(
        source.rows().map((row) => row.name),
        mode,
      ).toEqual(before.map((row) => (row.id === 'p2' ? 'Two' : row.id === 'p7' ? 'Seven' : row.name)));
      expect(source.indexOf('p7'), 'each row keeps its place').toBe(7);
      source.setRow({ id: 'p7', name: 'Seven again' });
      expect(source.rowOf('p7')?.name).toBe('Seven again');
    }
  });
});
