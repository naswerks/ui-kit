import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { memorySource, testPeople } from '../../../test-support/table';
import { tableView, type NasTableView, type NasTableViewValue } from './table-view';

const settle = () => new Promise<void>((done) => setTimeout(done, 0));

/** A source over thirty people with no filter, ten a page, and a view of it. */
const made = (options: { storageKey?: string } = {}) => {
  const { source, requests } = memorySource<string | null>(testPeople(30), { filter: null });
  return { source, requests, view: tableView(source, options) };
};

describe('a table view', () => {
  it('is one value: what the list is asked, with nothing set for a column and the page own order', () => {
    const { view } = made();
    expect(view.value()).toEqual({ sort: [], filter: null, pageSize: 10, columns: {}, order: null });
    expect(view.changed()).toBe(false);
  });

  it("a width, a pin and a hidden column are read back, each with the page's own where a user set none", () => {
    const { view } = made();
    expect([view.widthOf('name'), view.widthOf('name', 240), view.isHidden('name'), view.isHidden('notes', true)]).toEqual([
      null,
      240,
      false,
      true,
    ]);
    expect([view.pinOf('name'), view.pinOf('name', 'start')]).toEqual([null, 'start']);
    view.setWidth('name', 180.4);
    view.setPin('name', null);
    view.setHidden('notes', false);
    view.setPin('actions', 'end');
    expect([view.widthOf('name', 240), view.pinOf('name', 'start'), view.isHidden('notes', true), view.pinOf('actions')]).toEqual([
      180,
      null,
      false,
      'end',
    ]);
    expect(view.value().columns, 'one entry a column, holding what was set and no more').toEqual({
      name: { width: 180, pin: null },
      notes: { hidden: false },
      actions: { pin: 'end' },
    });
    expect(view.changed()).toBe(true);
  });

  it('a width given back, or one that is no width, leaves the column its own; a column with nothing left is gone from the value', () => {
    const { view } = made();
    view.setWidth('name', 180);
    view.setHidden('name', true);
    view.setWidth('name', null);
    expect(view.value().columns).toEqual({ name: { hidden: true } });
    for (const width of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      view.setWidth('team', width);
      expect(view.value().columns['team'], String(width)).toBeUndefined();
    }
    view.setWidth('team', 90);
    view.setWidth('team', null);
    expect(Object.keys(view.value().columns)).toEqual(['name']);
  });

  it('the columns to draw are the ones not hidden, in the order a user gave them; a column the order does not name keeps its place after', () => {
    const { view } = made();
    const all = [{ key: 'name' }, { key: 'team' }, { key: 'status' }, { key: 'notes' }];
    const keys = () => view.shown(all).map((column) => column.key);
    expect(keys()).toEqual(['name', 'team', 'status', 'notes']);
    view.setHidden('team', true);
    view.setOrder(['status', 'gone', 'name']);
    expect(keys(), 'a key of no column is passed over').toEqual(['status', 'name', 'notes']);
    view.setHidden('team', false);
    expect(keys()).toEqual(['status', 'name', 'team', 'notes']);
    view.setOrder(null);
    expect(keys()).toEqual(['name', 'team', 'status', 'notes']);
  });

  it('a saved view comes back in one request: its sort, filter and page size together, and its columns', async () => {
    const { source, requests, view } = made();
    source.attach();
    await settle();
    const before = requests.length;
    await view.set({
      sort: [{ key: 'name', dir: 'desc' }],
      filter: 'person 1',
      pageSize: 5,
      columns: { name: { width: 200 }, notes: { hidden: true } },
      order: ['team', 'name'],
    });
    expect(requests.length - before, 'one request, where a sort and then a filter would make two').toBe(1);
    expect(requests.at(-1)).toMatchObject({ sort: [{ key: 'name', dir: 'desc' }], filter: 'person 1', count: 5 });
    expect(view.value()).toEqual({
      sort: [{ key: 'name', dir: 'desc' }],
      filter: 'person 1',
      pageSize: 5,
      columns: { name: { width: 200 }, notes: { hidden: true } },
      order: ['team', 'name'],
    });
  });

  it('what a view leaves out stays as it is, and a view of columns alone asks the list for nothing', async () => {
    const { source, requests, view } = made();
    source.attach();
    await settle();
    await source.setSort('name');
    const before = requests.length;
    await view.set({ columns: { name: { width: 150 } } });
    expect([requests.length - before, view.value().sort, view.widthOf('name')]).toEqual([0, [{ key: 'name', dir: 'asc' }], 150]);
    await view.set({ filter: 'person 2' });
    expect([requests.length - before, view.value().sort, view.value().filter, view.widthOf('name')]).toEqual([
      1,
      [{ key: 'name', dir: 'asc' }],
      'person 2',
      150,
    ]);
    await view.set(null);
    await view.set(undefined);
    expect(requests.length - before, 'no view is nothing to apply').toBe(1);
  });

  it('a value that was not written by a view is taken for what holds, and the rest is passed over', async () => {
    const { source, requests, view } = made();
    source.attach();
    await settle();
    const before = requests.length;
    const odd = {
      sort: [{ key: 'name', dir: 'sideways' }],
      pageSize: 'many',
      columns: { name: { width: '200', hidden: 'yes', pin: 'middle' }, team: { width: 120, pin: 'end', more: 1 }, notes: 7 },
      order: ['team', 4, 'name'],
    } as unknown as Partial<NasTableViewValue<string | null>>;
    await view.set(odd);
    expect(requests.length - before, 'a sort that is none and a page size that is none ask for nothing').toBe(0);
    expect(view.value()).toEqual({
      sort: [],
      filter: null,
      pageSize: 10,
      columns: { team: { width: 120, pin: 'end' } },
      order: ['team', 'name'],
    });
    await view.set('a text' as unknown as Partial<NasTableViewValue<string | null>>);
    await view.set([] as unknown as Partial<NasTableViewValue<string | null>>);
    expect(view.value().columns).toEqual({ team: { width: 120, pin: 'end' } });
  });

  it('reset goes back to the view the table started with, in one request, and the view is unchanged again', async () => {
    const { source, requests, view } = made();
    source.attach();
    await settle();
    await view.set({ sort: [{ key: 'team', dir: 'asc' }], filter: 'person', columns: { name: { width: 200 } }, order: ['team'] });
    expect(view.changed()).toBe(true);
    const before = requests.length;
    await view.reset();
    expect(requests.length - before).toBe(1);
    expect([view.value(), view.changed()]).toEqual([{ sort: [], filter: null, pageSize: 10, columns: {}, order: null }, false]);
  });

  describe('remembered in the browser', () => {
    beforeEach(() => localStorage.clear());

    /** A view made where a component makes its fields, as `storageKey` asks. */
    const mount = async (storageKey: string | undefined, before?: (view: NasTableView<string | null>) => void) => {
      let held!: ReturnType<typeof made>;
      @Component({ template: '' })
      class Host {
        constructor() {
          held = made(storageKey === undefined ? {} : { storageKey });
          before?.(held.view);
        }
      }
      const fixture = TestBed.createComponent(Host);
      fixture.detectChanges();
      await fixture.whenStable();
      await settle();
      return { ...held, fixture };
    };

    it('a view kept from last time is applied before the table asks for its rows: one request, for the saved view', async () => {
      localStorage.setItem(
        'spec.people',
        JSON.stringify({
          sort: [{ key: 'name', dir: 'desc' }],
          filter: 'person 1',
          pageSize: 5,
          columns: { name: { width: 200 } },
          order: null,
        }),
      );
      const { source, requests, view } = await mount('spec.people');
      source.attach();
      await settle();
      expect(requests.length, 'the table that attaches afterwards asks for nothing more').toBe(1);
      expect(requests[0]).toMatchObject({ sort: [{ key: 'name', dir: 'desc' }], filter: 'person 1', count: 5 });
      expect([view.widthOf('name'), view.changed()]).toEqual([200, true]);
    });

    it('a view kept while the list had no filter brings back no filter, though the table starts with one', async () => {
      localStorage.setItem('spec.people', JSON.stringify({ sort: [], pageSize: 10, columns: {}, order: null }));
      let held!: ReturnType<typeof memorySource<string | undefined>>;
      @Component({ template: '' })
      class Host {
        constructor() {
          held = memorySource<string | undefined>(testPeople(30), { filter: 'person 1' });
          tableView(held.source, { storageKey: 'spec.people' });
        }
      }
      TestBed.createComponent(Host).detectChanges();
      await settle();
      held.source.attach();
      await settle();
      expect(held.requests.map((request) => request.filter)).toEqual([undefined]);
    });

    it('every change is kept under the key, as the one value', async () => {
      const { fixture, source, view } = await mount('spec.people');
      view.setWidth('name', 220);
      await source.setSort('team');
      fixture.detectChanges();
      await fixture.whenStable();
      expect(JSON.parse(localStorage.getItem('spec.people')!)).toEqual({
        sort: [{ key: 'team', dir: 'asc' }],
        filter: null,
        pageSize: 10,
        columns: { name: { width: 220 } },
        order: null,
      });
    });

    it('a kept value that cannot be read, and storage that refuses, leave the table its own view and raise nothing', async () => {
      localStorage.setItem('spec.people', '{ not json');
      const broken = await mount('spec.people');
      expect(broken.view.value()).toEqual({ sort: [], filter: null, pageSize: 10, columns: {}, order: null });
      TestBed.resetTestingModule();
      const refuse = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('full');
      });
      const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('refused');
      });
      const refused = await mount('spec.people', (view) => view.setWidth('name', 100));
      expect(refused.view.widthOf('name')).toBe(100);
      refuse.mockRestore();
      read.mockRestore();
    });

    it('with no key nothing is read from the browser and nothing kept in it', async () => {
      localStorage.setItem('spec.people', JSON.stringify({ columns: { name: { width: 200 } } }));
      const write = vi.spyOn(Storage.prototype, 'setItem');
      const { view } = await mount(undefined, (each) => each.setWidth('team', 90));
      expect([view.widthOf('name'), write.mock.calls.length]).toEqual([null, 0]);
      write.mockRestore();
    });
  });
});
