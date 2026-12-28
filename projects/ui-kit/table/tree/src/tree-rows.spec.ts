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
});
