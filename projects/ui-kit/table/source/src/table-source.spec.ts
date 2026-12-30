import { computed } from '@angular/core';
import { tableSource, type NasTableAnswer, type NasTableOptions, type NasTableRequest } from './table-source';

interface Person {
  readonly id: string;
  readonly name: string;
}

interface Call {
  readonly request: NasTableRequest<string | undefined>;
  answer(rows: readonly Person[], total?: number | null): void;
  fail(reason: unknown): void;
  deny(reason?: string): void;
}

/** A server whose every answer the test gives by hand, in the order it chooses. */
function server() {
  const calls: Call[] = [];
  const load = (request: NasTableRequest<string | undefined>) =>
    new Promise<NasTableAnswer<Person>>((resolve, reject) =>
      calls.push({
        request,
        answer: (rows, total = null) => resolve({ rows, total }),
        fail: reject,
        deny: (reason) => resolve({ denied: true, reason }),
      }),
    );
  return { calls, load };
}

const people = (start: number, count: number, tag = ''): Person[] =>
  Array.from({ length: count }, (_, i) => ({ id: `p${start + i}`, name: `Person ${start + i}${tag}` }));

/** Lets every answered promise settle. */
const settle = () => new Promise<void>((done) => setTimeout(done, 0));

function make(options: Partial<NasTableOptions<Person, string, string | undefined>> = {}) {
  const host = server();
  const source = tableSource<Person, string, string | undefined>({ key: (row) => row.id, load: host.load, pageSize: 10, ...options });
  return { source, calls: host.calls };
}

const asked = (call: Call) => ({ start: call.request.start, count: call.request.count });

describe('the table source', () => {
  it('waits for its first table or call, then asks for the first page: a start, a count, the sort, the filter and a signal', async () => {
    const { source, calls } = make({ sort: [{ key: 'name', dir: 'asc' }], filter: 'ann' });
    expect(calls.length, 'nothing asked before a table draws it').toBe(0);
    expect(source.state()).toBe('loading');
    source.attach();
    source.attach();
    expect(calls.length, 'a second table asks nothing more').toBe(1);
    const request = calls[0]!.request;
    expect([request.start, request.count, request.sort, request.filter, request.signal.aborted]).toEqual([
      0,
      10,
      [{ key: 'name', dir: 'asc' }],
      'ann',
      false,
    ]);
    calls[0]!.answer(people(0, 10), 42);
    await settle();
    expect([source.state(), source.rows().length, source.total(), source.page(), source.pages()]).toEqual(['ready', 10, 42, 1, 5]);
  });

  it('pages mode: a page by number; a page asked over an earlier one still out drops the earlier, aborted', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 30);
    await settle();
    void source.setPage(2);
    void source.setPage(3);
    expect(calls.map(asked).slice(1)).toEqual([
      { start: 10, count: 10 },
      { start: 20, count: 10 },
    ]);
    expect(calls[1]!.request.signal.aborted, 'page 2 is no longer wanted').toBe(true);
    expect(source.refreshing(), 'the rows on screen stay while the page loads').toBe(true);
    calls[2]!.answer(people(20, 10), 30);
    calls[1]!.answer(people(10, 10), 30);
    await settle();
    expect([source.page(), source.rows()[0]!.id, source.refreshing()]).toEqual([3, 'p20', false]);
  });

  it("two versions answered out of order: the old version's request is aborted and its late answer dropped", async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 100);
    await settle();
    void source.setFilter('a');
    void source.setFilter('ab');
    expect(calls[1]!.request.signal.aborted).toBe(true);
    expect(calls[2]!.request.filter).toBe('ab');
    calls[2]!.answer(people(0, 3, ' ab'), 3);
    await settle();
    calls[1]!.answer(people(0, 10, ' a'), 50);
    await settle();
    expect([source.rows().map((p) => p.name), source.total(), source.filter()]).toEqual([
      ['Person 0 ab', 'Person 1 ab', 'Person 2 ab'],
      3,
      'ab',
    ]);
  });

  it('inside one version the next page and one row read again, out at once, both apply', async () => {
    let rowAnswer: (row: Person | null) => void = () => undefined;
    const { source, calls } = make({
      mode: 'append',
      loadRow: () => new Promise<Person | null>((done) => (rowAnswer = done)),
    });
    source.attach();
    calls[0]!.answer(people(0, 10), 30);
    await settle();
    void source.loadMore();
    void source.refreshRow('p3');
    rowAnswer({ id: 'p3', name: 'Person 3 renamed' });
    calls[1]!.answer(people(10, 10), 30);
    await settle();
    expect(source.rows().length).toBe(20);
    expect(source.rowOf('p3')!.name).toBe('Person 3 renamed');
    rowAnswer(null);
  });

  it('append mode: the next page once, the tail loading then idle, the end when the list is done', async () => {
    const { source, calls } = make({ mode: 'append' });
    source.attach();
    calls[0]!.answer(people(0, 10), 25);
    await settle();
    void source.loadMore();
    void source.loadMore();
    expect(calls.length, 'one request while the tail is out').toBe(2);
    expect(source.tail()).toBe('loading');
    calls[1]!.answer(people(10, 10), 25);
    await settle();
    expect(source.tail()).toBe('idle');
    void source.loadMore();
    calls[2]!.answer(people(20, 5), 25);
    await settle();
    expect([source.tail(), source.rows().length]).toEqual(['end', 25]);
    void source.loadMore();
    expect(calls.length, 'nothing asked at the end').toBe(3);
  });

  it('a total the server does not know: null, and the end comes with a short page', async () => {
    const { source, calls } = make({ mode: 'append' });
    source.attach();
    calls[0]!.answer(people(0, 10), null);
    await settle();
    expect([source.total(), source.pages(), source.tail()]).toEqual([null, null, 'idle']);
    void source.loadMore();
    calls[1]!.answer(people(10, 4), null);
    await settle();
    expect([source.tail(), source.rows().length]).toEqual(['end', 14]);
  });

  it('a next page that fails is the tail, the rows above it stay, and retry() asks for that page alone', async () => {
    const { source, calls } = make({ mode: 'append' });
    source.attach();
    calls[0]!.answer(people(0, 10), 50);
    await settle();
    for (let page = 1; page < 3; page += 1) {
      void source.loadMore();
      calls[page]!.answer(people(page * 10, 10), 50);
      await settle();
    }
    void source.loadMore();
    calls[3]!.fail(new Error('page 4 could not be read'));
    await settle();
    expect([source.tail(), source.state(), source.rows().length, (source.error() as Error).message]).toEqual([
      'error',
      'ready',
      30,
      'page 4 could not be read',
    ]);
    void source.retry();
    expect(calls.slice(4).map(asked), 'only the page that failed').toEqual([{ start: 30, count: 10 }]);
    calls[4]!.answer(people(30, 10), 50);
    await settle();
    expect([source.tail(), source.rows().length, source.error()]).toEqual(['idle', 40, null]);
  });

  it('a first load that fails is the list in error; retry() asks for the list again', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.fail(new Error('down'));
    await settle();
    expect(source.state()).toBe('error');
    void source.retry();
    expect(calls.map(asked)).toEqual([
      { start: 0, count: 10 },
      { start: 0, count: 10 },
    ]);
    calls[1]!.answer([], 0);
    await settle();
    expect(source.state()).toBe('empty');
  });

  it('a refresh that fails keeps its rows on screen', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 10);
    await settle();
    void source.refresh();
    calls[1]!.fail(new Error('blip'));
    await settle();
    expect([source.state(), source.rows().length, source.refreshing()]).toEqual(['ready', 10, false]);
    expect([source.failed(), (source.error() as Error).message]).toEqual([true, 'blip']);
    void source.retry();
    calls[2]!.answer(people(0, 10), 10);
    await settle();
    expect([source.failed(), source.error()]).toEqual([false, null]);
  });

  it('a new question that fails empties the list into its error state; with keepRowsOnError it keeps the rows, as a failed page does', async () => {
    for (const keep of [false, true]) {
      const { source, calls } = make({ keepRowsOnError: keep, filter: '' });
      source.attach();
      calls[0]!.answer(people(0, 10), 30);
      await settle();
      void source.setPage(2);
      calls[1]!.answer(people(10, 10), 30);
      await settle();
      void source.setFilter('pat');
      calls[2]!.fail(new Error('search down'));
      await settle();
      expect((source.error() as Error).message).toBe('search down');
      expect(source.filter()).toBe('pat');
      if (!keep) {
        expect([source.state(), source.rows().length]).toEqual(['error', 0]);
        continue;
      }
      expect([source.state(), source.rows().map((p) => p.id)[0], source.page(), source.total()], 'the rows on screen stay').toEqual([
        'ready',
        'p10',
        2,
        30,
      ]);
      void source.refresh();
      expect(asked(calls[3]!), "a refresh asks the page on screen, under the new question's filter").toEqual({ start: 10, count: 10 });
      expect(calls[3]!.request.filter).toBe('pat');
      calls[3]!.fail(new Error('still down'));
      await settle();
      void source.retry();
      expect(asked(calls[4]!), 'retry() asks what failed').toEqual({ start: 10, count: 10 });
    }
  });

  it('denied is its own state: no rows, its reason, and nothing to retry', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.deny('Only an admin may see these');
    await settle();
    expect([source.state(), source.deniedReason(), source.rows().length]).toEqual(['denied', 'Only an admin may see these', 0]);
    void source.retry();
    expect(calls.length, 'a refusal is never asked again by Retry').toBe(1);
  });

  it('append mode: a refresh reads only the pages near the screen, in requests of at most maxCount, the rest marked stale', async () => {
    const { source, calls } = make({ mode: 'append', maxCount: 20, near: 1 });
    source.attach();
    calls[0]!.answer(people(0, 10), 100);
    await settle();
    for (let page = 1; page < 8; page += 1) {
      void source.loadMore();
      calls[page]!.answer(people(page * 10, 10), 100);
      await settle();
    }
    source.setVisibleRange(40, 10);
    const before = calls.length;
    void source.refresh();
    const refreshed = calls.slice(before).map(asked);
    expect(refreshed, 'pages 30 to 59, joined into requests of at most 20').toEqual([
      { start: 30, count: 20 },
      { start: 50, count: 10 },
    ]);
    expect(refreshed.every((r) => r.count <= 20)).toBe(true);
    expect(source.rows().length, 'every row stays on screen meanwhile').toBe(80);
    calls[before]!.answer(people(30, 20, ' new'), 100);
    calls[before + 1]!.answer(people(50, 10, ' new'), 100);
    await settle();
    expect(source.rowOf('p40')!.name).toBe('Person 40 new');
    expect(source.rowOf('p0')!.name, 'a stale page keeps its rows until it comes near').toBe('Person 0');
    const quiet = calls.length;
    source.setVisibleRange(0, 10);
    expect(calls.slice(quiet).map(asked), 'the stale pages near the top are read again as they come near').toEqual([
      { start: 0, count: 20 },
    ]);
  });

  it('a row that arrives twice, rows having moved between pages, is kept once, in its first place, with its newest words', async () => {
    const { source, calls } = make({ mode: 'append' });
    source.attach();
    calls[0]!.answer(people(0, 10), 30);
    await settle();
    void source.loadMore();
    // One row was added on the server: the second page starts with the first page's last row again.
    calls[1]!.answer([{ id: 'p9', name: 'Person 9 again' }, ...people(10, 9)], 31);
    await settle();
    const ids = source.rows().map((p) => p.id);
    expect(ids.filter((id) => id === 'p9').length).toBe(1);
    expect(ids.indexOf('p9')).toBe(9);
    expect(ids.length).toBe(19);
  });

  it('a refresh while paused is held, and runs once on the last resume', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 10);
    await settle();
    source.pause();
    source.pause();
    const held = source.refresh();
    void source.refresh();
    expect([calls.length, source.paused()]).toEqual([1, true]);
    source.resume();
    expect(calls.length, 'one pause still holds').toBe(1);
    source.resume();
    expect(calls.length, 'the held refreshes run as one').toBe(2);
    calls[1]!.answer(people(0, 10, ' fresh'), 10);
    await held;
    expect(source.rows()[0]!.name).toBe('Person 0 fresh');
  });

  it('nothing applies while a save is out; the load dropped for it runs again after', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 10);
    await settle();
    let done: () => void = () => undefined;
    const saved = source.saving(new Promise<void>((resolve) => (done = resolve)));
    void source.refresh();
    calls[1]!.answer(people(0, 10, ' read during the save'), 10);
    await settle();
    expect(source.rows()[0]!.name, 'the answer that landed during the save is dropped').toBe('Person 0');
    done();
    await saved;
    await settle();
    expect(calls.length, 'the dropped load runs again').toBe(3);
    calls[2]!.answer(people(0, 10, ' after'), 10);
    await settle();
    expect(source.rows()[0]!.name).toBe('Person 0 after');
  });

  it('sort: a press turns ascending, descending, then off; Shift adds a second key', async () => {
    const { source } = make();
    void source.setSort('name');
    expect(source.sort()).toEqual([{ key: 'name', dir: 'asc' }]);
    void source.setSort('name');
    expect(source.sort()).toEqual([{ key: 'name', dir: 'desc' }]);
    void source.setSort('date', { add: true });
    expect(source.sort()).toEqual([
      { key: 'name', dir: 'desc' },
      { key: 'date', dir: 'asc' },
    ]);
    void source.setSort('name');
    expect(source.sort(), 'off: no sort, no arrow').toEqual([]);
    void source.setSort('date');
    void source.setSort('date', { dir: 'desc' });
    expect(source.sort()).toEqual([{ key: 'date', dir: 'desc' }]);
  });

  it('selection: by key across pages, all loaded, all matching less the unticked, and a locked row never picked', async () => {
    const { source, calls } = make({ locked: (row) => (row.id === 'p1' ? 'The owner cannot be removed' : null) });
    source.attach();
    calls[0]!.answer(people(0, 10), 5000);
    await settle();
    source.select('p2');
    void source.setPage(2);
    calls[1]!.answer(people(10, 10), 5000);
    await settle();
    source.select('p12');
    expect([...source.selection().keys], 'kept across pages').toEqual(['p2', 'p12']);
    source.select('p12');
    expect(source.isSelected('p12')).toBe(false);
    source.selectLoaded(true);
    expect(source.selectedCount()).toBe(11);
    void source.setPage(1);
    calls[2]!.answer(people(0, 10), 5000);
    await settle();
    source.selectMatching();
    source.select('p3', false);
    expect([source.isSelected('p0'), source.isSelected('p3'), source.isSelected('p1'), source.lockOf('p1')]).toEqual([
      true,
      false,
      false,
      'The owner cannot be removed',
    ]);
    expect(source.selectedCount(), 'every matching row less the unticked and the locked one in view').toBe(4998);
    expect(source.targetsOf('p0'), 'an act leaves out the unticked row and the locked one').toEqual({
      keys: [],
      matching: true,
      except: ['p3', 'p1'],
    });
    expect(source.targetsOf('p3'), 'an act on a row outside the selection reaches that row alone').toEqual({
      keys: ['p3'],
      matching: false,
      except: [],
    });
    void source.setFilter('x');
    expect(source.selection().matching, 'all matching ends with its filter').toBe(false);
  });

  it("a host's own answer: a row put in place, a row gone with the total one lower", async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 30);
    await settle();
    source.setRow({ id: 'p4', name: 'Saved' });
    source.setRow({ id: 'p99', name: 'Not on screen' });
    expect([source.rowOf('p4')!.name, source.rowOf('p99'), source.rows().length]).toEqual(['Saved', undefined, 10]);
    source.removeRow('p4');
    expect([source.rowOf('p4'), source.total(), source.indexOf('p5')]).toEqual([undefined, 29, 4]);
  });

  it('rows put in one after another show together, and a list a page has read is never changed under it', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 30);
    await settle();
    const before = source.rows();
    source.setRow({ id: 'p1', name: 'First' });
    source.setRow({ id: 'p2', name: 'Second' });
    source.setRows([
      { id: 'p3', name: 'Third' },
      { id: 'p1', name: 'First again' },
    ]);
    const between = source.rows();
    expect(between.slice(0, 5).map((row) => row.name)).toEqual(['Person 0', 'First again', 'Second', 'Third', 'Person 4']);
    expect(
      before.slice(0, 5).map((row) => row.name),
      'the list read before',
    ).toEqual(people(0, 5).map((row) => row.name));
    source.setRow({ id: 'p4', name: 'Fourth' });
    expect(between[4]!.name, 'the list read between').toBe('Person 4');
    expect([source.rows()[4]!.name, source.rowOf('p4')!.name, source.indexOf('p4')]).toEqual(['Fourth', 'Fourth', 4]);
    source.setRow({ id: 'p5', name: 'Fifth' });
    source.removeRow('p2');
    expect(
      source
        .rows()
        .map((row) => row.name)
        .slice(0, 5),
    ).toEqual(['Person 0', 'First again', 'Third', 'Fourth', 'Fifth']);
  });

  it("the kit's own readers are told of each row put in, and no list is copied for them while no page reads it", async () => {
    const { source, calls } = make();
    source.attach();
    const brought = people(0, 10);
    calls[0]!.answer(brought, 30);
    await settle();
    let read = 0;
    const second = computed(() => {
      read += 1;
      return source.ɵheld()[1]!.name;
    });
    expect([second(), read]).toEqual(['Person 1', 1]);
    const own = source.ɵheld();
    expect(own, "the list is the source's own, made from the rows the answer brought").not.toBe(brought);
    source.setRow({ id: 'p1', name: 'First' });
    expect(source.ɵheld(), 'the first row put in goes into it').toBe(own);
    expect([second(), read]).toEqual(['First', 2]);
    source.setRow({ id: 'p1', name: 'First again' });
    source.setRow({ id: 'p2', name: 'Second' });
    expect(source.ɵheld(), 'and so does every further row').toBe(own);
    expect([second(), read], 'a reader is told, and reads once for the two').toEqual(['First again', 3]);
    expect([source.rowAt(2)!.name, source.rowOf('p2')!.name, source.placeCount(), source.indexOf('p2')]).toEqual([
      'Second',
      'Second',
      10,
      2,
    ]);
    expect(brought[1]!.name, 'the rows the answer brought are as they were').toBe('Person 1');

    // A page reads the list: it is the page's from then on, and the next row put in goes into another.
    const kept = source.rows();
    expect(kept).toBe(own);
    source.setRow({ id: 'p3', name: 'Third' });
    expect(source.ɵheld()).not.toBe(kept);
    expect([kept[3]!.name, source.ɵheld()[3]!.name, source.rows()[3]!.name, second()]).toEqual([
      'Person 3',
      'Third',
      'Third',
      'First again',
    ]);

    // The list a refresh brings is the source's own again.
    void source.refresh();
    calls[1]!.answer(people(0, 10, ' read again'), 30);
    await settle();
    const again = source.ɵheld();
    source.setRow({ id: 'p4', name: 'Fourth' });
    expect([source.ɵheld() === again, source.rowOf('p4')!.name, source.rowOf('p3')!.name]).toEqual([true, 'Fourth', 'Person 3 read again']);
  });

  it('a list read after a row was put in shows the row as the server has it, and one read before it keeps the row put in', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 30);
    await settle();
    source.setRow({ id: 'p1', name: 'Put in' });
    void source.refresh();
    calls[1]!.answer(people(0, 10, ' read after'), 30);
    await settle();
    expect(source.rowOf('p1')!.name, 'asked for after the row was put in').toBe('Person 1 read after');
    void source.refresh();
    source.setRow({ id: 'p2', name: 'Put in while it was read' });
    calls[2]!.answer(people(0, 10, ' read before'), 30);
    await settle();
    expect([source.rowOf('p1')!.name, source.rowOf('p2')!.name]).toEqual(['Person 1 read before', 'Put in while it was read']);
    void source.refresh();
    calls[3]!.answer(people(0, 10, ' read last'), 30);
    await settle();
    expect(source.rowOf('p2')!.name, 'and the next list has the row as the server has it').toBe('Person 2 read last');
  });

  it('a table destroyed and drawn again: the source keeps its rows, its open rows and the scroll its area kept', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 10);
    await settle();
    source.expansion.toggle('p3');
    source.keepScroll(240);
    source.attach();
    expect([calls.length, source.rows().length, source.expansion.has('p3'), source.keptScroll()]).toEqual([1, 10, true, 240]);
  });

  it('reset() forgets the list, its open rows and kept scroll, aborts what is out, and the next table loads it afresh', async () => {
    const { source, calls } = make({ filter: 'start' });
    source.attach();
    calls[0]!.answer(people(0, 10), 30);
    await settle();
    void source.setFilter('later');
    source.select('p1');
    source.expansion.toggle('p2');
    source.keepScroll(90);
    source.reset();
    expect(calls[1]!.request.signal.aborted, 'the request out is aborted').toBe(true);
    expect([source.rows().length, source.total(), source.state(), source.filter(), source.selectedCount(), source.keptScroll()]).toEqual([
      0,
      null,
      'loading',
      'start',
      0,
      null,
    ]);
    expect(source.expansion.open().size).toBe(0);
    calls[1]!.answer(people(0, 3, ' late'), 3);
    await settle();
    expect(source.rows().length, "the forgotten list's late answer is dropped").toBe(0);
    source.attach();
    expect(calls.length, 'the next table loads it').toBe(3);
  });

  it("a tree's children are asked with their parent's key, and read again on a refresh", async () => {
    const { source, calls } = make({ mode: 'append' });
    source.attach();
    calls[0]!.answer(people(0, 3), 3);
    await settle();
    void source.loadChildren('p1');
    expect(calls[1]!.request.parentKey).toBe('p1');
    calls[1]!.answer([{ id: 'c1', name: 'Child' }], 1);
    await settle();
    expect(source.childrenOf('p1')!.map((c) => c.id)).toEqual(['c1']);
    void source.refresh();
    calls[2]!.answer(people(0, 3), 3);
    await settle();
    expect(calls.slice(3).map((call) => call.request.parentKey)).toEqual(['p1']);
  });

  it('a page asked for over a refresh or a new sort still out shows, whichever answers last', async () => {
    for (const first of ['refresh', 'sort'] as const) {
      const { source, calls } = make();
      source.attach();
      calls[0]!.answer(people(0, 10), 30);
      await settle();
      void (first === 'refresh' ? source.refresh() : source.setSort('name'));
      void source.setPage(2);
      calls[2]!.answer(people(10, 10), 30);
      await settle();
      calls[1]!.answer(people(0, 10), 30);
      await settle();
      expect([source.page(), source.rows()[0]!.id], first).toEqual([2, 'p10']);
      expect(calls[1]!.request.signal.aborted, `the ${first} is no longer wanted`).toBe(true);
      expect(calls[2]!.request.sort, 'the page is asked for in the sort of now').toEqual(
        first === 'sort' ? [{ key: 'name', dir: 'asc' }] : [],
      );
    }
  });

  it('a last page that empties gives way to the last page there is', async () => {
    const { source, calls } = make({ pageSize: 2 });
    source.attach();
    calls[0]!.answer(people(0, 2), 5);
    await settle();
    void source.setPage(3);
    calls[1]!.answer(people(4, 1), 5);
    await settle();
    void source.refresh();
    calls[2]!.answer([], 4);
    await settle();
    expect(asked(calls[3]!), 'the last page of four rows').toEqual({ start: 2, count: 2 });
    calls[3]!.answer(people(2, 2), 4);
    await settle();
    expect([source.state(), source.page(), source.pages(), source.rows().map((p) => p.id)]).toEqual(['ready', 2, 2, ['p2', 'p3']]);
  });

  it('a page that empties while the total is unknown gives way to the page before it; a list with none left is empty at page 1', async () => {
    const { source, calls } = make({ pageSize: 2 });
    source.attach();
    calls[0]!.answer(people(0, 2), null);
    await settle();
    void source.setPage(2);
    calls[1]!.answer([], null);
    await settle();
    expect(asked(calls[2]!)).toEqual({ start: 0, count: 2 });
    calls[2]!.answer(people(0, 2), null);
    await settle();
    expect([source.state(), source.page()]).toEqual(['ready', 1]);
    void source.setPage(2);
    calls[3]!.answer([], 0);
    await settle();
    expect([source.state(), source.page(), calls.length]).toEqual(['empty', 1, 4]);
  });

  it('a save that throws before it starts is a save that failed: the answers after it apply', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 10);
    await settle();
    const failed = source.saving(() => {
      throw new Error('nothing to save');
    });
    await expect(failed).rejects.toThrow('nothing to save');
    void source.refresh();
    calls[1]!.answer(people(0, 10, ' after'), 10);
    await settle();
    expect(source.rows()[0]!.name).toBe('Person 0 after');
  });

  it('a load that throws before it asks is a load that failed', async () => {
    const source = tableSource<Person>({
      key: (row) => row.id,
      load: () => {
        throw new Error('no address');
      },
    });
    expect(() => source.attach()).not.toThrow();
    await settle();
    expect([source.state(), (source.error() as Error).message]).toEqual(['error', 'no address']);
  });

  it('a save out: only the page on screen last is read again after it, never the one it took the place of', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 30);
    await settle();
    let done: () => void = () => undefined;
    const saved = source.saving(new Promise<void>((resolve) => (done = resolve)));
    void source.refresh();
    calls[1]!.answer(people(0, 10), 30);
    await settle();
    void source.setPage(2);
    calls[2]!.answer(people(10, 10), 30);
    await settle();
    done();
    await saved;
    await settle();
    expect(calls.slice(3).map(asked)).toEqual([{ start: 10, count: 10 }]);
  });

  it('append mode: after a removal the next page starts where the rows now end, so no row is skipped', async () => {
    const list = people(0, 6);
    const { source, calls } = make({ mode: 'append', pageSize: 2 });
    /** Answers a request from the list as the server holds it now. */
    const answer = (at: number) => {
      const { start, count } = calls[at]!.request;
      calls[at]!.answer(list.slice(start, start + count), list.length);
    };
    source.attach();
    answer(0);
    await settle();
    void source.loadMore();
    answer(1);
    await settle();
    list.splice(1, 1);
    source.removeRow('p1');
    void source.loadMore();
    answer(2);
    await settle();
    expect([source.rows().map((p) => p.id), source.tail()]).toEqual([['p0', 'p2', 'p3', 'p4', 'p5'], 'end']);
  });

  it('append mode: a row removed while the next page is on its way: the page takes its place after the rows left, none skipped', async () => {
    const { source, calls } = make({ mode: 'append', pageSize: 2 });
    source.attach();
    calls[0]!.answer(people(0, 2), 6);
    await settle();
    void source.loadMore();
    source.removeRow('p0');
    expect([calls[1]!.request.signal.aborted, source.tail(), source.total()]).toEqual([false, 'loading', 5]);
    calls[1]!.answer(people(2, 2), 6);
    await settle();
    expect([source.rows().map((p) => p.id), source.total()]).toEqual([['p1', 'p2', 'p3'], 5]);
    expect(calls.slice(2).map(asked), 'and the list is read once more, in case the page was read after the row went').toEqual([
      { start: 0, count: 2 },
      { start: 2, count: 2 },
    ]);
  });

  it('append mode with no window of rows: a refresh reads every page again', async () => {
    const { source, calls } = make({ mode: 'append', maxCount: 20 });
    source.attach();
    calls[0]!.answer(people(0, 10), 80);
    await settle();
    for (let page = 1; page < 6; page += 1) {
      void source.loadMore();
      calls[page]!.answer(people(page * 10, 10), 80);
      await settle();
    }
    void source.refresh();
    expect(calls.slice(6).map(asked)).toEqual([
      { start: 0, count: 20 },
      { start: 20, count: 20 },
      { start: 40, count: 20 },
    ]);
  });

  it('append mode: a refresh while the next page is out asks for that page again; after a failed one Retry still asks for it', async () => {
    const { source, calls } = make({ mode: 'append' });
    source.attach();
    calls[0]!.answer(people(0, 10), 50);
    await settle();
    void source.loadMore();
    void source.refresh();
    expect([source.tail(), calls.slice(2).map(asked)]).toEqual([
      'loading',
      [
        { start: 0, count: 10 },
        { start: 10, count: 10 },
      ],
    ]);
    calls[2]!.answer(people(0, 10), 50);
    calls[3]!.fail(new Error('page 2 failed'));
    await settle();
    expect(source.tail()).toBe('error');
    void source.refresh();
    calls[4]!.answer(people(0, 10), 50);
    await settle();
    expect([source.tail(), (source.error() as Error).message]).toEqual(['error', 'page 2 failed']);
    void source.retry();
    expect([source.tail(), asked(calls[5]!)]).toEqual(['loading', { start: 10, count: 10 }]);
  });

  it('retry() never asks again for a page that failed before another one was read', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 50);
    await settle();
    void source.setPage(2);
    calls[1]!.fail(new Error('page 2'));
    await settle();
    void source.setPage(3);
    calls[2]!.answer(people(20, 10), 50);
    await settle();
    expect(source.error()).toBeNull();
    void source.setPage(4);
    calls[3]!.fail(new Error('page 4'));
    await settle();
    void source.retry();
    expect(calls.slice(4).map(asked)).toEqual([{ start: 30, count: 10 }]);
  });

  it('a page turn that failed is still there to retry after a refresh of the page on screen', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 50);
    await settle();
    void source.setPage(2);
    calls[1]!.fail(new Error('page 2'));
    await settle();
    void source.refresh();
    calls[2]!.answer(people(0, 10), 50);
    await settle();
    expect((source.error() as Error).message).toBe('page 2');
    void source.retry();
    expect(asked(calls[3]!)).toEqual({ start: 10, count: 10 });
  });

  it('a row that could not be read again is asked for by retry()', async () => {
    const rows: string[] = [];
    const { source, calls } = make({
      loadRow: async (key) => {
        rows.push(key);
        if (rows.length === 1) throw new Error('row');
        return { id: key, name: 'Read again' };
      },
    });
    source.attach();
    calls[0]!.answer(people(0, 10), 10);
    await settle();
    await source.refreshRow('p3');
    expect((source.error() as Error).message).toBe('row');
    await source.retry();
    expect([rows, source.rowOf('p3')!.name, source.error()]).toEqual([['p3', 'p3'], 'Read again', null]);
  });

  it('removing the only row leaves an empty list; removing the last one on a page shows the page before', async () => {
    const { source, calls } = make({ pageSize: 2 });
    source.attach();
    calls[0]!.answer(people(0, 1), 1);
    await settle();
    source.removeRow('p0');
    expect([source.state(), source.rows().length, calls.length]).toEqual(['empty', 0, 1]);

    const paged = make({ pageSize: 2 });
    paged.source.attach();
    paged.calls[0]!.answer(people(0, 2), 3);
    await settle();
    void paged.source.setPage(2);
    paged.calls[1]!.answer(people(2, 1), 3);
    await settle();
    paged.source.removeRow('p2');
    expect(asked(paged.calls[2]!)).toEqual({ start: 0, count: 2 });
    paged.calls[2]!.answer(people(0, 2), 2);
    await settle();
    expect([paged.source.state(), paged.source.page(), paged.source.rows().length]).toEqual(['ready', 1, 2]);
  });

  it('refresh() while the first load is out lets it finish, then reads the list once more', async () => {
    const { source, calls } = make();
    source.attach();
    void source.refresh();
    const refreshed = source.refresh();
    expect([calls.length, calls[0]!.request.signal.aborted]).toEqual([1, false]);
    calls[0]!.answer(people(0, 10), 10);
    await settle();
    expect([source.state(), calls.length], 'the first answer shows, and one refresh follows').toEqual(['ready', 2]);
    calls[1]!.answer(people(0, 10, ' fresh'), 10);
    await refreshed;
    expect(source.rows()[0]!.name).toBe('Person 0 fresh');
    expect(calls.length).toBe(2);
  });

  it('refresh() while a page is out lets the page land, then reads that page once more', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 30);
    await settle();
    void source.setPage(2);
    void source.refresh();
    expect(calls.length).toBe(2);
    calls[1]!.answer(people(10, 10), 30);
    await settle();
    expect(calls.slice(2).map(asked)).toEqual([{ start: 10, count: 10 }]);
  });

  it('all matching: a locked row on hand is left out of the selection, and the count is right whatever is removed', async () => {
    const { source, calls } = make({ pageSize: 3, locked: (row) => (row.id === 'p1' || row.id === 'p4' ? 'Locked' : null) });
    source.attach();
    calls[0]!.answer(people(0, 3), 9);
    await settle();
    source.selectMatching();
    expect([source.selectedCount(), source.targetsOf('p0').except]).toEqual([8, ['p1']]);
    void source.setPage(2);
    calls[1]!.answer(people(3, 3), 9);
    await settle();
    expect([...source.selection().except], 'the locked rows of both pages read').toEqual(['p1', 'p4']);
    expect([source.selectedCount(), source.targetsOf('p3').except]).toEqual([7, ['p1', 'p4']]);
    source.select('p3', false);
    expect(source.selectedCount()).toBe(6);
    source.removeRow('p3');
    expect([source.total(), source.selectedCount()], 'the row unticked, then gone').toEqual([8, 6]);
  });

  it('all matching, one unticked: ticking every row shown keeps the rest of the list picked', async () => {
    const { source, calls } = make({ pageSize: 3 });
    source.attach();
    calls[0]!.answer(people(0, 3), 9);
    await settle();
    source.selectMatching();
    source.select('p1', false);
    source.selectLoaded(true);
    expect([source.selection().matching, source.selectedCount(), source.isSelected('p1')]).toEqual([true, 9, true]);
    source.selectLoaded(false);
    expect([source.selection().matching, source.selectedCount()]).toEqual([false, 0]);
  });

  it("a row's children follow a new sort, a new filter and a refresh, in either mode", async () => {
    for (const mode of ['pages', 'append'] as const) {
      const { source, calls } = make({ mode });
      source.attach();
      calls[0]!.answer(people(0, 3), 3);
      await settle();
      void source.loadChildren('p1');
      calls[1]!.answer([{ id: 'c1', name: 'First' }], 1);
      await settle();
      let at = 2;
      for (const ask of [() => source.setSort('name'), () => source.setFilter('x'), () => source.refresh()]) {
        void ask();
        calls[at]!.answer(people(0, 3), 3);
        await settle();
        expect(calls[at + 1]!.request, `${mode}, request ${at + 1}`).toMatchObject({
          parentKey: 'p1',
          sort: source.sort(),
          filter: source.filter(),
        });
        calls[at + 1]!.answer([{ id: 'c1', name: `Read ${at}` }], 1);
        await settle();
        expect(source.childrenOf('p1')!.map((c) => c.name)).toEqual([`Read ${at}`]);
        at += 2;
      }
    }
  });

  it("a row gone from the list has its children asked for no more, and a child removed leaves the list's total alone", async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 3), 3);
    await settle();
    void source.loadChildren('p1');
    calls[1]!.answer(
      [
        { id: 'c1', name: 'One' },
        { id: 'c2', name: 'Two' },
      ],
      2,
    );
    await settle();
    source.removeRow('c1');
    expect([source.total(), source.childrenOf('p1')!.map((c) => c.id)]).toEqual([3, ['c2']]);
    void source.refresh();
    calls[2]!.answer([people(0, 1)[0]!, people(2, 1)[0]!], 2);
    await settle();
    expect(calls.length).toBe(3);
  });

  it("a row's children asked for twice: the later answer stands", async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 3), 3);
    await settle();
    void source.loadChildren('p1');
    void source.loadChildren('p1');
    calls[2]!.answer([{ id: 'c1', name: 'Later' }], 1);
    await settle();
    calls[1]!.answer([{ id: 'c1', name: 'Earlier' }], 1);
    await settle();
    expect(source.childrenOf('p1')!.map((c) => c.name)).toEqual(['Later']);
  });

  it('all matching: a row unticked, then removed, is counted out once', async () => {
    const { source, calls } = make({ pageSize: 4 });
    source.attach();
    calls[0]!.answer(people(0, 4), 4);
    await settle();
    source.selectMatching();
    source.select('p1', false);
    source.removeRow('p1');
    expect([source.total(), source.selectedCount()]).toEqual([3, 3]);
  });

  it('append mode: no next page is asked for while a new question is on its way', async () => {
    const { source, calls } = make({ mode: 'append' });
    source.attach();
    calls[0]!.answer(people(0, 10), 50);
    await settle();
    void source.setSort('name');
    void source.loadMore();
    expect(calls.slice(1).map(asked)).toEqual([{ start: 0, count: 10 }]);
  });

  it('a row picked and then locked by a refresh leaves the selection', async () => {
    let lockedId = '';
    const { source, calls } = make({ locked: (row) => (row.id === lockedId ? 'Locked' : null) });
    source.attach();
    calls[0]!.answer(people(0, 10), 10);
    await settle();
    source.select('p1');
    source.select('p2');
    lockedId = 'p2';
    void source.refresh();
    calls[1]!.answer(people(0, 10), 10);
    await settle();
    expect([[...source.selection().keys], source.selectedCount(), source.targetsOf('p1').keys]).toEqual([['p1'], 1, ['p1']]);
  });

  it('setPageSize() asks once for the page that holds the first row on screen; the rows shown stay where they are meanwhile', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 312);
    await settle();
    void source.setPage(5);
    calls[1]!.answer(people(40, 10), 312);
    await settle();
    void source.setPageSize(25);
    expect(calls.slice(2).map(asked)).toEqual([{ start: 25, count: 25 }]);
    expect([source.pageSize(), source.page(), source.pages(), source.start(), source.indexOf('p41')]).toEqual([25, 2, 13, 40, 41]);
    calls[2]!.answer(people(25, 25), 312);
    await settle();
    expect([source.page(), source.start(), source.rows().length, source.indexOf('p41')]).toEqual([2, 25, 25, 41]);
    void source.setPageSize(25);
    expect(calls.length, 'the size it has asks nothing').toBe(3);
    source.reset();
    expect(source.pageSize(), 'the size it opened with').toBe(10);
  });

  it('setPageSize() while the list or a page is on its way asks for that one in the new size, once', async () => {
    const { source, calls } = make();
    void source.setPageSize(5);
    expect(calls.length, 'nothing before a table draws it').toBe(0);
    source.attach();
    void source.setPageSize(20);
    expect([calls[0]!.request.signal.aborted, calls.map(asked)]).toEqual([
      true,
      [
        { start: 0, count: 5 },
        { start: 0, count: 20 },
      ],
    ]);
    calls[1]!.answer(people(0, 20), 100);
    await settle();
    void source.setPage(3);
    void source.setPageSize(50);
    expect(asked(calls[3]!), 'the page that holds row 40, where the person was going').toEqual({ start: 0, count: 50 });
  });

  it('a page size never passes the maxCount option; in append mode the next page is the first of the new size', async () => {
    const { source, calls } = make({ mode: 'append', maxCount: 15 });
    source.attach();
    calls[0]!.answer(people(0, 10), 100);
    await settle();
    void source.setPageSize(50);
    expect([source.pageSize(), source.maxCount(), calls.length]).toEqual([15, 15, 1]);
    void source.loadMore();
    expect(asked(calls[1]!)).toEqual({ start: 10, count: 15 });
    calls[1]!.answer(people(10, 15), 100);
    await settle();
    void source.refresh();
    expect(calls.slice(2).map(asked), 'a refresh reads every row held').toEqual([
      { start: 0, count: 15 },
      { start: 15, count: 15 },
    ]);
  });

  it("a row's children stand in a state of their own; a failure is asked for again by retry(), a refusal is not", async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 4), 4);
    await settle();
    expect(source.childrenStateOf('p0')).toBeNull();
    for (const key of ['p0', 'p1', 'p2', 'p3']) void source.loadChildren(key);
    expect(source.childrenStateOf('p0')).toBe('loading');
    calls[1]!.answer([{ id: 'c1', name: 'Child' }], 1);
    calls[2]!.answer([], 0);
    calls[3]!.fail(new Error('children'));
    calls[4]!.deny('Only its owner may look inside');
    await settle();
    expect(['p0', 'p1', 'p2', 'p3'].map((key) => source.childrenStateOf(key))).toEqual(['ready', 'empty', 'error', 'denied']);
    expect(['p0', 'p1', 'p2', 'p3'].map((key) => source.childrenOf(key)?.length ?? null)).toEqual([1, 0, null, null]);
    expect([source.childrenDeniedReasonOf('p3'), source.childrenDeniedReasonOf('p2')]).toEqual(['Only its owner may look inside', null]);
    expect([source.state(), source.failed(), (source.error() as Error).message]).toEqual(['ready', true, 'children']);
    void source.retry();
    expect(calls.slice(5).map((call) => call.request.parentKey)).toEqual(['p2']);
    expect([source.childrenStateOf('p2'), source.failed()]).toEqual(['loading', false]);
    calls[5]!.answer([{ id: 'c2', name: 'Child' }], 1);
    await settle();
    expect(source.childrenOf('p2')!.map((c) => c.id)).toEqual(['c2']);
  });

  it("a refresh that cannot read a row's children again keeps the ones shown, and says so", async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 3), 3);
    await settle();
    void source.loadChildren('p1');
    calls[1]!.answer([{ id: 'c1', name: 'Child' }], 1);
    await settle();
    void source.refresh();
    calls[2]!.answer(people(0, 3), 3);
    await settle();
    calls[3]!.fail(new Error('children'));
    await settle();
    expect([source.childrenStateOf('p1'), source.childrenOf('p1')!.length, source.failed()]).toEqual(['ready', 1, true]);
    source.forgetChildren('p1');
    expect([source.childrenStateOf('p1'), source.failed()]).toEqual([null, false]);
  });

  it('a list refused after it had rows forgets them all, its children and its failures with them', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 3), 3);
    await settle();
    void source.loadChildren('p1');
    calls[1]!.fail(new Error('children'));
    await settle();
    void source.refresh();
    calls[2]!.deny();
    await settle();
    expect([source.state(), source.rows().length, source.childrenStateOf('p1'), source.failed()]).toEqual(['denied', 0, null, false]);
  });

  it('a new page size that could not be read keeps the rows and their places; a refresh then reads the page that holds them', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 100);
    await settle();
    void source.setPage(5);
    calls[1]!.answer(people(40, 10), 100);
    await settle();
    void source.setPageSize(50);
    calls[2]!.fail(new Error('page'));
    await settle();
    expect([source.page(), source.start(), source.rows()[0]!.id, source.failed()]).toEqual([1, 40, 'p40', true]);
    void source.refresh();
    expect(asked(calls[3]!)).toEqual({ start: 0, count: 50 });
  });

  it('append mode: a stale page that comes near while a new question is on its way is not asked for: it belongs to the old one', async () => {
    const { source, calls } = make({ mode: 'append', near: 0 });
    source.attach();
    calls[0]!.answer(people(0, 10), 50);
    await settle();
    void source.loadMore();
    calls[1]!.answer(people(10, 10), 50);
    await settle();
    source.setVisibleRange(0, 5);
    void source.refresh();
    calls[2]!.answer(people(0, 10), 50);
    await settle();
    void source.setSort('name');
    source.setVisibleRange(10, 5);
    expect(calls.slice(3).map(asked)).toEqual([{ start: 0, count: 10 }]);
  });

  it('append mode: rows kept over a question that failed are never joined by rows of that question; a refresh asks it again', async () => {
    const { source, calls } = make({ mode: 'append', keepRowsOnError: true });
    source.attach();
    calls[0]!.answer(people(0, 10), 50);
    await settle();
    void source.setFilter('pat');
    calls[1]!.fail(new Error('search down'));
    await settle();
    expect([source.state(), source.rows().length, source.failed()]).toEqual(['ready', 10, true]);
    void source.loadMore();
    expect(calls.length).toBe(2);
    void source.refresh();
    calls[2]!.answer(people(70, 3, ' pat'), 3);
    await settle();
    expect([asked(calls[2]!), source.rows().map((p) => p.id), source.failed()]).toEqual([
      { start: 0, count: 10 },
      ['p70', 'p71', 'p72'],
      false,
    ]);
  });

  it("a row's children are read to the last, maxCount at a time, and a server that repeats itself ends the reading", async () => {
    const child = (id: number): Person => ({ id: `c${id}`, name: `Child ${id}` });
    const { source, calls } = make({ pageSize: 2 });
    source.attach();
    calls[0]!.answer(people(0, 2), 2);
    await settle();
    void source.loadChildren('p0');
    calls[1]!.answer([child(1), child(2)], 5);
    await settle();
    expect([asked(calls[2]!), calls[2]!.request.parentKey]).toEqual([{ start: 2, count: 2 }, 'p0']);
    expect(source.childrenStateOf('p0'), 'not a part of them as if it were all').toBe('loading');
    calls[2]!.answer([child(3), child(4)], 5);
    await settle();
    calls[3]!.answer([child(5)], 5);
    await settle();
    expect([source.childrenOf('p0')!.map((c) => c.id), calls.length]).toEqual([['c1', 'c2', 'c3', 'c4', 'c5'], 4]);

    void source.loadChildren('p1');
    calls[4]!.answer([child(6), child(7)], null);
    await settle();
    calls[5]!.answer([child(6), child(7)], null);
    await settle();
    expect([source.childrenOf('p1')!.map((c) => c.id), calls.length]).toEqual([['c6', 'c7'], 6]);
  });

  it("with childPageSize a row's children are read a page at a time: the first as it opens, the next when asked for, to the last", async () => {
    const child = (id: number): Person => ({ id: `c${id}`, name: `Child ${id}` });
    const { source, calls } = make({ pageSize: 2, maxCount: 10, childPageSize: 3 });
    source.attach();
    calls[0]!.answer(people(0, 2), 2);
    await settle();
    expect([source.childrenTailOf('p0'), source.childrenTotalOf('p0')], 'a row never opened has neither').toEqual([null, null]);
    void source.loadChildren('p0');
    expect([asked(calls[1]!), calls[1]!.request.parentKey]).toEqual([{ start: 0, count: 3 }, 'p0']);
    calls[1]!.answer([child(1), child(2), child(3)], 8);
    await settle();
    expect(calls.length, 'the rest stay on the server until they are asked for').toBe(2);
    expect([
      source.childrenOf('p0')!.map((c) => c.id),
      source.childrenStateOf('p0'),
      source.childrenTailOf('p0'),
      source.childrenTotalOf('p0'),
    ]).toEqual([['c1', 'c2', 'c3'], 'ready', 'idle', 8]);

    void source.loadMoreChildren('p0');
    expect(
      [asked(calls[2]!), source.childrenTailOf('p0'), source.childrenStateOf('p0')],
      'the ones shown stay while the next are read',
    ).toEqual([{ start: 3, count: 3 }, 'loading', 'ready']);
    void source.loadMoreChildren('p0');
    expect(calls.length, 'asked for twice while on their way: read once').toBe(3);
    calls[2]!.answer([child(4), child(5), child(6)], 8);
    await settle();
    expect([source.childrenOf('p0')!.length, source.childrenTailOf('p0')]).toEqual([6, 'idle']);
    void source.loadMoreChildren('p0');
    calls[3]!.answer([child(7), child(8)], 8);
    await settle();
    expect([
      source
        .childrenOf('p0')!
        .map((c) => c.id)
        .join(' '),
      source.childrenTailOf('p0'),
    ]).toEqual(['c1 c2 c3 c4 c5 c6 c7 c8', 'end']);
    void source.loadMoreChildren('p0');
    expect(calls.length, 'at the end there is no more to ask for').toBe(4);
  });

  it('a page of children larger than one request may ask for is read in as many requests as it takes, and no child past it', async () => {
    const child = (id: number): Person => ({ id: `c${id}`, name: `Child ${id}` });
    const { source, calls } = make({ pageSize: 2, childPageSize: 3 });
    source.attach();
    calls[0]!.answer(people(0, 2), 2);
    await settle();
    void source.loadChildren('p0');
    expect(asked(calls[1]!), 'two at the most in a request').toEqual({ start: 0, count: 2 });
    calls[1]!.answer([child(1), child(2)], 8);
    await settle();
    expect(asked(calls[2]!), 'then the one still wanted').toEqual({ start: 2, count: 1 });
    calls[2]!.answer([child(3)], 8);
    await settle();
    expect([source.childrenOf('p0')!.length, source.childrenTailOf('p0'), calls.length]).toEqual([3, 'idle', 3]);
  });

  it('a server that gives no total has more while it fills a page; a row with fewer children than a page ends at once', async () => {
    const child = (id: number): Person => ({ id: `c${id}`, name: `Child ${id}` });
    const { source, calls } = make({ pageSize: 2, childPageSize: 2 });
    source.attach();
    calls[0]!.answer(people(0, 2), 2);
    await settle();
    void source.loadChildren('p0');
    calls[1]!.answer([child(1), child(2)], null);
    await settle();
    expect([source.childrenTailOf('p0'), source.childrenTotalOf('p0')]).toEqual(['idle', null]);
    void source.loadMoreChildren('p0');
    calls[2]!.answer([child(3)], null);
    await settle();
    expect([source.childrenOf('p0')!.length, source.childrenTailOf('p0')]).toEqual([3, 'end']);
    void source.loadChildren('p1');
    calls[3]!.answer([child(9)], 1);
    await settle();
    expect([source.childrenOf('p1')!.length, source.childrenTailOf('p1'), calls.length]).toEqual([1, 'end', 4]);
  });

  it('a refresh reads as many children again as were on screen, from the first, and leaves the rest on the server', async () => {
    const child = (id: number, tag = ''): Person => ({ id: `c${id}`, name: `Child ${id}${tag}` });
    const { source, calls } = make({ pageSize: 2, childPageSize: 2 });
    source.attach();
    calls[0]!.answer(people(0, 2), 2);
    await settle();
    void source.loadChildren('p0');
    calls[1]!.answer([child(1), child(2)], 6);
    await settle();
    void source.loadMoreChildren('p0');
    calls[2]!.answer([child(3), child(4)], 6);
    await settle();
    void source.refresh();
    calls[3]!.answer(people(0, 2), 2);
    await settle();
    expect([asked(calls[4]!), calls[4]!.request.parentKey]).toEqual([{ start: 0, count: 2 }, 'p0']);
    calls[4]!.answer([child(1, ' again'), child(2, ' again')], 6);
    await settle();
    expect(asked(calls[5]!), 'on to the fourth, which was on screen').toEqual({ start: 2, count: 2 });
    calls[5]!.answer([child(3, ' again'), child(4, ' again')], 6);
    await settle();
    expect([source.childrenOf('p0')!.map((c) => c.name), source.childrenTailOf('p0'), calls.length]).toEqual([
      ['Child 1 again', 'Child 2 again', 'Child 3 again', 'Child 4 again'],
      'idle',
      6,
    ]);
  });

  it('the next children that cannot be read leave the ones shown, say so, and are asked for again by another try', async () => {
    const child = (id: number): Person => ({ id: `c${id}`, name: `Child ${id}` });
    const { source, calls } = make({ pageSize: 2, childPageSize: 2 });
    source.attach();
    calls[0]!.answer(people(0, 2), 2);
    await settle();
    void source.loadChildren('p0');
    calls[1]!.answer([child(1), child(2)], 4);
    await settle();
    void source.loadMoreChildren('p0');
    calls[2]!.fail(new Error('offline'));
    await settle();
    expect([source.childrenOf('p0')!.map((c) => c.id), source.childrenStateOf('p0'), source.childrenTailOf('p0')]).toEqual([
      ['c1', 'c2'],
      'ready',
      'error',
    ]);
    void source.loadMoreChildren('p0');
    expect([asked(calls[3]!), source.childrenTailOf('p0')]).toEqual([{ start: 2, count: 2 }, 'loading']);
    calls[3]!.answer([child(3), child(4)], 4);
    await settle();
    expect([source.childrenOf('p0')!.length, source.childrenTailOf('p0')]).toEqual([4, 'end']);
  });

  it("without childPageSize nothing changes: a row's children are read whole, their total is told, and there is no more to load", async () => {
    const child = (id: number): Person => ({ id: `c${id}`, name: `Child ${id}` });
    const { source, calls } = make({ pageSize: 2 });
    source.attach();
    calls[0]!.answer(people(0, 2), 2);
    await settle();
    void source.loadChildren('p0');
    calls[1]!.answer([child(1), child(2)], 3);
    await settle();
    calls[2]!.answer([child(3)], 3);
    await settle();
    expect([source.childrenOf('p0')!.length, source.childrenTailOf('p0'), source.childrenTotalOf('p0')]).toEqual([3, 'end', 3]);
    void source.loadMoreChildren('p0');
    expect(calls.length).toBe(3);
  });

  it('a locked row under another is never picked: not by itself, its parent, the rows shown or all matching, and the count says so', async () => {
    const child = (id: string): Person => ({ id, name: id });
    const { source, calls } = make({ locked: (row) => (row.id === 'c1' || row.id === 'g1' ? 'Locked' : null) });
    source.attach();
    calls[0]!.answer(people(0, 3), 3);
    await settle();
    void source.loadChildren('p0');
    calls[1]!.answer([child('c1'), child('c2')], 2);
    await settle();
    void source.loadChildren('c2');
    calls[2]!.answer([child('g1'), child('g2')], 2);
    await settle();
    const picked = () => ['p0', 'c1', 'c2', 'g1', 'g2'].filter((key) => source.isSelected(key));
    expect([source.lockOf('c1'), source.lockOf('g1'), source.lockOf('c2')]).toEqual(['Locked', 'Locked', null]);

    source.select('c1');
    source.select('g1', true);
    expect([picked(), source.selectedCount()], 'by itself').toEqual([[], 0]);
    source.select('c2');
    source.select('p0');
    expect([picked(), source.selectedCount()], 'by its parent').toEqual([['p0', 'c2'], 2]);
    source.selectLoaded(true);
    expect([picked(), source.selectedCount()], 'by the rows shown').toEqual([['p0', 'c2'], 4]);

    source.selectMatching();
    expect(picked(), 'by all matching').toEqual(['p0', 'c2', 'g2']);
    expect([...source.targetsOf('p0').except].sort(), 'an act leaves them out').toEqual(['c1', 'g1']);
    expect(source.selectedCount(), "the total counts the list's own rows, and all three are picked").toBe(3);
    source.select('g2', false);
    expect([picked(), source.selectedCount()]).toEqual([['p0', 'c2'], 3]);
    source.forgetChildren('c2');
    expect([source.targetsOf('p0').except.includes('g1'), source.selectedCount()], 'read once, it stays left out').toEqual([true, 3]);
  });

  it('a row that locks while it is picked leaves the pick at any depth, and does not come back as it unlocks', async () => {
    const locks = new Set<string>();
    const child = (id: string): Person => ({ id, name: id });
    const { source, calls } = make({ locked: (row) => (locks.has(row.id) ? 'Locked' : null) });
    /** Refreshes the list, and answers it and its open row's children as they stand now. */
    const refresh = async (at: number) => {
      void source.refresh();
      calls[at]!.answer(people(0, 2), 2);
      await settle();
      calls[at + 1]!.answer([child('c1'), child('c2')], 2);
      await settle();
    };
    source.attach();
    calls[0]!.answer(people(0, 2), 2);
    await settle();
    void source.loadChildren('p0');
    calls[1]!.answer([child('c1'), child('c2')], 2);
    await settle();
    for (const key of ['p1', 'c1', 'c2']) source.select(key);
    expect(source.selectedCount()).toBe(3);

    locks.add('c1');
    await refresh(2);
    expect([[...source.selection().keys], source.selectedCount(), source.targetsOf('c2').keys]).toEqual([['p1', 'c2'], 2, ['p1', 'c2']]);
    locks.delete('c1');
    await refresh(4);
    expect([source.isSelected('c1'), source.lockOf('c1'), source.selectedCount()], 'unlocked again').toEqual([false, null, 2]);

    for (const key of ['p1', 'c2']) {
      locks.add(key);
      source.setRow({ id: key, name: 'Locked by its save' });
      expect(source.isSelected(key), `${key} locked`).toBe(false);
      locks.delete(key);
      source.setRow({ id: key, name: 'Unlocked by its save' });
      expect(source.isSelected(key), `${key} unlocked`).toBe(false);
    }
    expect(source.selectedCount()).toBe(0);
  });

  it('a locked row stays out of all matching when its rows leave: its children refused, or a new sort that fails', async () => {
    const { source, calls } = make({ locked: (row) => (row.id === 'c1' || row.id === 'p1' ? 'Locked' : null) });
    source.attach();
    calls[0]!.answer(people(0, 3), 3);
    await settle();
    void source.loadChildren('p0');
    calls[1]!.answer([{ id: 'c1', name: 'c1' }], 1);
    await settle();
    source.selectMatching();
    void source.loadChildren('p0');
    calls[2]!.deny();
    await settle();
    expect([...source.selection().except].sort(), 'its children refused').toEqual(['c1', 'p1']);
    void source.setSort('name');
    calls[3]!.fail(new Error('sort'));
    await settle();
    expect([source.state(), [...source.selection().except].sort()], 'a sort that failed').toEqual(['error', ['c1', 'p1']]);
  });

  it('a refresh on its way as a save is made brings nothing back over what the page put in, and the list is read once more', async () => {
    for (const mode of ['pages', 'append'] as const) {
      const { source, calls } = make({ mode });
      source.attach();
      calls[0]!.answer(people(0, 10), 10);
      await settle();
      void source.refresh();
      const saved = await source.saving(async (): Promise<Person> => ({ id: 'p0', name: 'Saved' }));
      source.setRow(saved);
      calls[1]!.answer(people(0, 10, ' before the save'), 10);
      await settle();
      expect(
        source
          .rows()
          .map((p) => p.name)
          .slice(0, 2),
        mode,
      ).toEqual(['Saved', 'Person 1 before the save']);
      expect(calls.slice(2).map(asked)).toEqual([{ start: 0, count: 10 }]);
      calls[2]!.answer(people(0, 10, ' after'), 10);
      await settle();
      expect([source.rows()[0]!.name, source.refreshing()]).toEqual(['Person 0 after', false]);
    }
  });

  it('a list asked for while a save is out never puts back what the page showed for it before the save was answered', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 10);
    await settle();
    let done: () => void = () => undefined;
    source.setRow({ id: 'p0', name: 'Hoped for' });
    void source.saving(new Promise<void>((resolve) => (done = resolve)));
    void source.refresh();
    calls[1]!.answer(people(0, 10), 10);
    await settle();
    done();
    await settle();
    expect(source.rows()[0]!.name).toBe('Hoped for');
  });

  it('two saves of one row, answered the wrong way round: the later one stands', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 10);
    await settle();
    const answers: ((row: Person) => void)[] = [];
    const save = () => void source.saving(new Promise<Person>((done) => answers.push(done))).then((row) => source.setRow(row));
    save();
    save();
    answers[1]!({ id: 'p0', name: 'Second' });
    await settle();
    answers[0]!({ id: 'p0', name: 'First' });
    await settle();
    expect(source.rows()[0]!.name).toBe('Second');
  });

  it('pages mode: a row removed from a page that another follows makes room for the next one, read once for all that go', async () => {
    const { source, calls } = make({ pageSize: 3 });
    source.attach();
    calls[0]!.answer(people(0, 3), 7);
    await settle();
    source.removeRow('p0');
    source.removeRow('p1');
    await settle();
    expect(calls.slice(1).map(asked)).toEqual([{ start: 0, count: 3 }]);
    calls[1]!.answer(people(2, 3), 5);
    await settle();
    expect([source.rows().map((p) => p.id), source.total()]).toEqual([['p2', 'p3', 'p4'], 5]);
  });

  it('an empty list says so while it is read again: it does not go back to loading', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer([], 0);
    await settle();
    void source.refresh();
    expect([source.state(), source.refreshing()]).toEqual(['empty', true]);
    calls[1]!.answer(people(0, 1), 1);
    await settle();
    expect(source.state()).toBe('ready');
  });

  it('a refresh that a save overtook while a person edits waits for them, as any refresh does', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 10);
    await settle();
    void source.refresh();
    source.pause();
    await source.saving(async () => undefined);
    await settle();
    expect(calls.length, 'nothing lands under their hands').toBe(2);
    source.resume();
    expect(calls.slice(2).map(asked)).toEqual([{ start: 0, count: 10 }]);
  });

  it('a row put in, or read again, stands over an answer asked for before it, and gives way to one asked for after', async () => {
    const { source, calls } = make({ loadRow: async (key) => ({ id: key, name: 'Read again' }) });
    source.attach();
    calls[0]!.answer(people(0, 10), 10);
    await settle();
    void source.refresh();
    source.setRow({ id: 'p1', name: 'Put in' });
    await source.refreshRow('p2');
    calls[1]!.answer(people(0, 10, ' older'), 10);
    await settle();
    expect(
      source
        .rows()
        .map((p) => p.name)
        .slice(0, 3),
    ).toEqual(['Person 0 older', 'Put in', 'Read again']);
    void source.refresh();
    calls[2]!.answer(people(0, 10, ' newer'), 10);
    await settle();
    expect(
      source
        .rows()
        .map((p) => p.name)
        .slice(0, 3),
    ).toEqual(['Person 0 newer', 'Person 1 newer', 'Person 2 newer']);
  });

  it('one row removed lowers the total once, however often and by whom the list is told', async () => {
    let answer: (row: Person | null) => void = () => undefined;
    const { source, calls } = make({ loadRow: () => new Promise<Person | null>((done) => (answer = done)) });
    source.attach();
    calls[0]!.answer(people(0, 5), 5);
    await settle();
    void source.refreshRow('p1');
    source.removeRow('p1');
    answer(null);
    await settle();
    expect([source.rows().length, source.total()], 'read again while it is removed').toEqual([4, 4]);
    void source.refreshRow('p1');
    answer(null);
    await settle();
    source.removeRow('p1');
    expect([source.rows().length, source.total()], 'told twice more').toEqual([4, 4]);
    void source.loadChildren('p0');
    calls[1]!.answer([{ id: 'c1', name: 'Child' }], 1);
    await settle();
    source.removeRow('c1');
    void source.refreshRow('c1');
    answer(null);
    await settle();
    source.removeRow('c1');
    expect([source.total(), source.childrenOf('p0')], "a child is none of the list's own rows").toEqual([4, []]);
    source.removeRow('p40');
    expect(source.total(), 'a row of a page not shown still counts').toBe(3);
  });

  it('a refresh on its way as rows are removed never brings them back: it is asked for again, once for them all', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 30);
    await settle();
    void source.refresh();
    for (const key of ['p1', 'p2', 'p3']) source.removeRow(key);
    calls[1]!.answer(people(0, 10), 30);
    await settle();
    expect([source.rows().length, source.total(), source.rowOf('p1')]).toEqual([7, 27, undefined]);
    expect(calls.slice(2).map(asked)).toEqual([{ start: 0, count: 10 }]);
  });

  it('the only row, removed while a refresh is out, stays gone', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 1), 1);
    await settle();
    void source.refresh();
    source.removeRow('p0');
    calls[1]!.answer(people(0, 1), 1);
    await settle();
    expect([source.state(), source.rows().length, source.total()]).toEqual(['empty', 0, 0]);
  });

  it('append mode: a row somebody else removed, told after the next page came, costs no other row', async () => {
    let answer: (row: Person | null) => void = () => undefined;
    const { source, calls } = make({
      mode: 'append',
      pageSize: 3,
      loadRow: () => new Promise<Person | null>((done) => (answer = done)),
    });
    source.attach();
    calls[0]!.answer(people(0, 3), 6);
    await settle();
    // p1 goes on the server: the rows after it move up one, and the next page starts one row later than it should.
    const left = [people(0, 1)[0]!, ...people(2, 4)];
    void source.refreshRow('p1');
    void source.loadMore();
    calls[1]!.answer(left.slice(3), 5);
    await settle();
    answer(null);
    await settle();
    for (const call of calls.slice(2)) {
      const { start, count } = call.request;
      call.answer(left.slice(start, start + count), 5);
    }
    await settle();
    expect([source.rows().map((p) => p.id), source.total(), source.tail()]).toEqual([['p0', 'p2', 'p3', 'p4', 'p5'], 5, 'end']);
  });

  it('a row answer gives way to a page asked for after it, whichever lands last', async () => {
    let answer: (row: Person | null) => void = () => undefined;
    const { source, calls } = make({ loadRow: () => new Promise<Person | null>((done) => (answer = done)) });
    source.attach();
    calls[0]!.answer(people(0, 10), 10);
    await settle();
    void source.refreshRow('p1');
    void source.setPage(1);
    calls[1]!.answer(people(0, 10, ' newer'), 10);
    await settle();
    answer({ id: 'p1', name: 'Older' });
    await settle();
    expect(source.rowOf('p1')!.name).toBe('Person 1 newer');
  });

  it('saves that settle faster than the list loads never keep it from showing', async () => {
    const { source, calls } = make();
    source.attach();
    for (let i = 0; i < 3; i += 1) {
      await source.saving(async () => undefined);
      await settle();
    }
    expect([calls.length, calls[0]!.request.signal.aborted], 'the first load is let be').toEqual([1, false]);
    calls[0]!.answer(people(0, 10), 10);
    await settle();
    expect([source.state(), source.rows().length], 'shown').toEqual(['ready', 10]);
    expect(calls.length, 'and read once more, since the saves may have changed it').toBe(2);
  });

  it('a row of another page that could not be read is still to be retried, until a list asked for later has come', async () => {
    let lose: () => void = () => undefined;
    const { source, calls } = make({ loadRow: () => new Promise<Person | null>((_, failed) => (lose = () => failed(new Error('row')))) });
    source.attach();
    calls[0]!.answer(people(0, 10), 30);
    await settle();
    void source.loadChildren('p0');
    void source.refreshRow('p20');
    lose();
    await settle();
    calls[1]!.answer([], 0);
    await settle();
    expect(source.failed(), "a row's children say nothing of it").toBe(true);
    void source.refresh();
    calls[2]!.answer(people(0, 10), 29);
    await settle();
    expect([source.failed(), source.total()]).toEqual([false, 29]);
  });

  it('a save from before a reset() puts nothing into the list opened after it', async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 10), 10);
    await settle();
    const answers: ((row: Person) => void)[] = [];
    const save = () => void source.saving(new Promise<Person>((done) => answers.push(done))).then((row) => source.setRow(row));
    save();
    save();
    answers[1]!({ id: 'p0', name: 'Second' });
    await settle();
    source.reset();
    source.attach();
    calls[1]!.answer([{ id: 'p0', name: 'Second' }, ...people(1, 9)], 10);
    answers[0]!({ id: 'p0', name: 'First' });
    await settle();
    expect(source.rows()[0]!.name).toBe('Second');
  });

  it('a list refreshed faster than it loads still changes: a refresh lands, then one more runs for all that came meanwhile', async () => {
    for (const mode of ['pages', 'append'] as const) {
      const { source, calls } = make({ mode });
      source.attach();
      calls[0]!.answer(people(0, 10), 10);
      await settle();
      void source.refresh();
      for (let i = 1; i <= 3; i += 1) {
        const last = source.refresh();
        void source.refresh();
        expect([calls.length, calls[i]!.request.signal.aborted], mode).toEqual([i + 1, false]);
        calls[i]!.answer(people(0, 10, ` read ${i}`), 10);
        await settle();
        expect(source.rows()[0]!.name).toBe(`Person 0 read ${i}`);
        if (i === 3) {
          calls[4]!.answer(people(0, 10, ' last'), 10);
          await last;
          await settle();
        }
      }
      expect([source.rows()[0]!.name, calls.length, source.refreshing()]).toEqual(['Person 0 last', 5, false]);
    }
  });

  it("an open row's children change too, however often the list is refreshed", async () => {
    const { source, calls } = make();
    source.attach();
    calls[0]!.answer(people(0, 3), 3);
    await settle();
    void source.loadChildren('p0');
    calls[1]!.answer([{ id: 'c1', name: 'First' }], 1);
    await settle();
    void source.refresh();
    // Each list answer finds another refresh waiting, and the children's answers come one list behind.
    let at = 2;
    for (let i = 1; i <= 3; i += 1) {
      void source.refresh();
      const open = calls.slice(at);
      at = calls.length;
      for (const call of open)
        if (call.request.parentKey === undefined) call.answer(people(0, 3), 3);
        else call.answer([{ id: 'c1', name: `Read ${i}` }], 1);
      await settle();
    }
    expect(source.childrenOf('p0')![0]!.name).toBe('Read 3');
  });
});
