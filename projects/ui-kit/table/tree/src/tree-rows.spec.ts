import { signal } from '@angular/core';
import { tableSource, type NasTableAnswer } from '@naswerks/ui-kit/table/source';
import { testPeople, type TestPerson } from '../../../test-support/table';
import { groupRows, treeRows } from './tree-rows';

const settle = () => new Promise<void>((done) => setTimeout(done, 0));

describe('tree rows', () => {
  it('groups rows under headings, two levels, each with its count; a closed group stays closed as the rows change', () => {
    const rows = signal(testPeople(6));
    const grouped = groupRows(rows, { by: (p) => [p.team, p.status], key: (p) => p.id });
    const shape = () => grouped.rows().map((r) => `${'  '.repeat(r.depth)}${r.kind === 'group' ? `${r.label} (${r.count})` : r.key}`);
    expect(shape()).toEqual([
      'North (2)',
      '  away (2)',
      '    p0',
      '    p3',
      'South (2)',
      '  active (2)',
      '    p1',
      '    p4',
      'East (2)',
      '  active (2)',
      '    p2',
      '    p5',
    ]);
    grouped.toggle('group:South');
    rows.set(testPeople(6).filter((p) => p.id !== 'p0'));
    expect(shape(), 'a search keeps each heading over its rows, in the order they now first appear; South stays closed').toEqual([
      'South (2)',
      'East (2)',
      '  active (2)',
      '    p2',
      '    p5',
      'North (1)',
      '  away (1)',
      '    p3',
    ]);
    expect(grouped.isOpen('group:South')).toBe(false);
  });

  it("totals of the page's own making: one for each group over every row under it, one for the whole list, and none worked out until read", () => {
    const orders = signal([
      { id: 'a', region: 'West', kind: 'Parts', amount: 10 },
      { id: 'b', region: 'West', kind: 'Labor', amount: 25 },
      { id: 'c', region: 'East', kind: 'Parts', amount: 40 },
      { id: 'd', region: 'West', kind: 'Parts', amount: 5 },
    ]);
    const asked: (string | null)[] = [];
    const grouped = groupRows(orders, {
      by: (order) => [order.region, order.kind],
      key: (order) => order.id,
      totals: (rows, group) => {
        asked.push(group ? group.path.join(' > ') : null);
        return { amount: rows.reduce((sum, order) => sum + order.amount, 0), orders: rows.length };
      },
    });
    expect(grouped.rows().length, 'the rows are drawn as without totals').toBe(9);
    expect(asked, 'nothing is totalled until a total is read').toEqual([]);
    expect(grouped.totalsOf('group:West')).toEqual({ amount: 40, orders: 3 });
    expect(grouped.totalsOf('group:West/Parts')).toEqual({ amount: 15, orders: 2 });
    expect(grouped.totalsOf('group:East')).toEqual({ amount: 40, orders: 1 });
    expect(grouped.total()).toEqual({ amount: 80, orders: 4 });
    expect(asked, 'each group once, by its path, and the whole list with no group').toEqual([
      'West',
      'West > Parts',
      'West > Labor',
      'East',
      'East > Parts',
      null,
    ]);
    expect(grouped.totalsOf('group:North'), 'a key that is no group has none').toBeUndefined();
    expect(grouped.totalsOf('a'), 'nor has a row').toBeUndefined();

    grouped.toggle('group:West');
    expect(grouped.totalsOf('group:West'), 'a closed group keeps its totals').toEqual({ amount: 40, orders: 3 });
    orders.update((now) => [...now, { id: 'e', region: 'East', kind: 'Labor', amount: 1 }]);
    expect([grouped.totalsOf('group:East'), grouped.total()], 'and they follow the rows').toEqual([
      { amount: 41, orders: 2 },
      { amount: 81, orders: 5 },
    ]);
  });

  it('a group can answer what a server said for it: the function gets the group, and its rows are whatever is loaded', () => {
    const loaded = signal([{ id: 'a', region: 'West', amount: 10 }]);
    const said: Record<string, number> = { 'group:West': 5300 };
    const grouped = groupRows(loaded, {
      by: (order) => [order.region],
      key: (order) => order.id,
      totals: (rows, group) => (group ? (said[group.key] ?? null) : rows.length),
    });
    expect([grouped.totalsOf('group:West'), grouped.total()]).toEqual([5300, 1]);
    const plain = groupRows(loaded, { by: (order) => [order.region], key: (order) => order.id });
    expect('totalsOf' in plain || 'total' in plain, 'with no totals asked for, the groups have no totals to read').toBe(false);
  });

  it("a tree over a source: a row opened reads its children with its key as parentKey, its open state the source's", async () => {
    const asked: (string | undefined)[] = [];
    const source = tableSource<TestPerson>({
      key: (row) => row.id,
      load: async (request): Promise<NasTableAnswer<TestPerson>> => {
        asked.push(request.parentKey);
        return request.parentKey
          ? { rows: [{ id: `${request.parentKey}-a`, name: 'Child', status: 'active', team: 'North' }], total: 1 }
          : { rows: testPeople(2), total: 2 };
      },
    });
    source.attach();
    await settle();
    const tree = treeRows(source, { hasChildren: (row) => !row.id.includes('-') });
    tree.toggle('p1');
    await settle();
    expect(tree.rows().map((r) => [r.key, r.depth, r.open])).toEqual([
      ['p0', 0, false],
      ['p1', 0, true],
      ['p1-a', 1, false],
    ]);
    expect([asked, source.expansion.has('p1')]).toEqual([[undefined, 'p1'], true]);
  });

  it('an open row says how its children stand: on their way, none, not read, or refused; opened again, it asks again', async () => {
    const answers: Record<string, () => NasTableAnswer<TestPerson>> = {
      p0: () => ({ rows: [], total: 0 }),
      p1: () => {
        throw new Error('children');
      },
      p2: () => ({ denied: true }),
    };
    const source = tableSource<TestPerson>({
      key: (row) => row.id,
      load: async ({ parentKey }) => (parentKey ? answers[parentKey]!() : { rows: testPeople(3), total: 3 }),
    });
    source.attach();
    await settle();
    const tree = treeRows(source, { hasChildren: () => true });
    const states = () => tree.rows().map((r) => r.children);
    expect(states()).toEqual([null, null, null]);
    for (const key of ['p0', 'p1', 'p2']) tree.toggle(key);
    expect(states()).toEqual(['loading', 'loading', 'loading']);
    await settle();
    expect(states()).toEqual(['empty', 'error', 'denied']);
    answers['p1'] = () => ({ rows: testPeople(2, 7), total: 2 });
    tree.toggle('p1');
    expect(states(), 'a closed row says nothing of them').toEqual(['empty', null, 'denied']);
    tree.toggle('p1');
    await settle();
    expect(tree.rows().map((r) => [r.key, r.children])).toEqual([
      ['p0', 'empty'],
      ['p1', 'ready'],
      ['p7', null],
      ['p8', null],
      ['p2', 'denied'],
    ]);
    expect(source.failed()).toBe(false);
  });

  it('groups from a server, a page of a group at a time: a `more` row stands under the loaded rows while the server holds more', async () => {
    interface Line {
      readonly id: string;
      readonly name: string;
      readonly orders?: number;
    }
    const regions: Line[] = [
      { id: 'West', name: 'West', orders: 5 },
      { id: 'East', name: 'East', orders: 2 },
    ];
    const asked: string[] = [];
    const source = tableSource<Line>({
      key: (row) => row.id,
      childPageSize: 2,
      load: async (request): Promise<NasTableAnswer<Line>> => {
        asked.push(`${request.parentKey ?? 'groups'} ${request.start}+${request.count}`);
        if (!request.parentKey) return { rows: regions, total: regions.length };
        const total = regions.find((region) => region.id === request.parentKey)!.orders!;
        const rows = Array.from({ length: total }, (_, at) => ({ id: `${request.parentKey}-${at + 1}`, name: `Order ${at + 1}` }));
        return { rows: rows.slice(request.start, request.start + request.count), total };
      },
    });
    source.attach();
    await settle();
    const tree = treeRows(source, { hasChildren: (row) => row.orders !== undefined });
    const shape = () =>
      tree.rows().map((r) => `${'  '.repeat(r.depth)}${r.kind === 'more' ? `more (${r.count} left, ${r.children})` : r.key}`);
    tree.toggle('West');
    await settle();
    expect(shape()).toEqual(['West', '  West-1', '  West-2', '  more (3 left, ready)', 'East']);
    expect(tree.rows()[3]).toMatchObject({ kind: 'more', key: 'more:West', parent: 'West', row: null, opens: false });
    tree.loadMore('West');
    expect(shape()[3], 'while the next ones are on their way').toBe('  more (3 left, loading)');
    await settle();
    expect(shape()).toEqual(['West', '  West-1', '  West-2', '  West-3', '  West-4', '  more (1 left, ready)', 'East']);
    tree.loadMore('West');
    await settle();
    expect(shape(), 'the last ones loaded: no more row').toEqual([
      'West',
      '  West-1',
      '  West-2',
      '  West-3',
      '  West-4',
      '  West-5',
      'East',
    ]);
    tree.toggle('East');
    await settle();
    expect(shape().slice(6), 'a group that fits a page has none').toEqual(['East', '  East-1', '  East-2']);
    expect(asked).toEqual(['groups 0+20', 'West 0+2', 'West 2+2', 'West 4+2', 'East 0+2']);
    tree.toggle('more:West');
    tree.loadMore('nobody');
    expect(asked.length, 'a `more` row opens nothing, and a key of no row loads nothing').toBe(5);
  });
});
