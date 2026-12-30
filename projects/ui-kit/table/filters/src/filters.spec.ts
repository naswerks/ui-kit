import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasTable, localRows, tableSource } from '@naswerks/ui-kit/table/source';
import { memorySource, settleTable, testPeople, type TestPerson } from '../../../test-support/table';
import { NasColumnFilter, NasFilterChips, matchColumnFilters, setColumnFilter, type NasColumnFilters } from './filters';

@Component({
  imports: [NasTable, NasColumnFilter, NasFilterChips],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-filter-chips [source]="source" [labels]="{ team: 'Team', status: 'Status' }" testId="chips" />
    <table class="table" [nasTable]="source">
      <thead>
        <tr>
          <th>Name</th>
          <th>Team</th>
          <th>Status</th>
        </tr>
        <tr>
          <th><input aria-label="Name" nasColumnFilter="name" [nasColumnFilterDelay]="20" /></th>
          <th><input aria-label="Team" nasColumnFilter="team" [nasColumnFilterDelay]="20" /></th>
          <th>
            <select aria-label="Status" nasColumnFilter="status">
              <option value=""></option>
              <option>active</option>
              <option>away</option>
            </select>
          </th>
        </tr>
      </thead>
    </table>
  `,
})
class Host {
  readonly made = memorySource<NasColumnFilters>(testPeople(30), { filter: {} });
  readonly source = this.made.source;
}

@Component({
  imports: [NasTable, NasColumnFilter, NasFilterChips],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-filter-chips [source]="source" [labels]="{ copies: 'Copies', due: 'Due' }" testId="chips" />
    <table class="table" [nasTable]="source">
      <thead>
        <tr>
          <th>
            <input type="number" aria-label="Copies from" nasColumnFilter="copies" nasColumnFilterBound="from" [nasColumnFilterDelay]="5" />
            <input type="number" aria-label="Copies to" nasColumnFilter="copies" nasColumnFilterBound="to" [nasColumnFilterDelay]="5" />
          </th>
          <th><input type="date" aria-label="Due from" nasColumnFilter="due" nasColumnFilterBound="from" /></th>
        </tr>
      </thead>
    </table>
  `,
})
class Ranged {
  readonly source = tableSource<{ id: string; copies: number; due: string }, string, NasColumnFilters>({
    key: (row) => row.id,
    pageSize: 50,
    filter: {},
    load: localRows(
      [
        { id: 'a', copies: 1, due: '2026-03-01' },
        { id: 'b', copies: 4, due: '2026-03-15' },
        { id: 'c', copies: 9, due: '2026-04-02' },
      ],
      { filter: matchColumnFilters() },
    ),
  });
}

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

describe('filters', () => {
  it("a column's filter slot sets its key: typing waits for a pause, a pick asks at once; each a new version", async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const { source, requests } = fixture.componentInstance.made;
    const team = el.querySelector('input[aria-label="Team"]') as HTMLInputElement;
    team.value = 'So';
    team.dispatchEvent(new Event('input'));
    team.value = 'South';
    team.dispatchEvent(new Event('input'));
    const asked = requests.length;
    await wait(5);
    expect(requests.length, 'nothing while typing').toBe(asked);
    await wait(30);
    await settleTable(fixture);
    expect(source.filter()).toEqual({ team: 'South' });
    expect(requests.length, 'one request for the pause').toBe(asked + 1);

    const status = el.querySelector('select') as HTMLSelectElement;
    status.value = 'away';
    status.dispatchEvent(new Event('change'));
    await settleTable(fixture);
    expect(source.filter()).toEqual({ team: 'South', status: 'away' });
    expect(source.rows().every((p) => p.team === 'South' && p.status === 'away')).toBe(true);
  });

  it('the chips show the filter, a chip removes its column, Clear all removes every one, and the slots follow', async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const { source } = fixture.componentInstance.made;
    expect(el.querySelector('nas-filter-chips li'), 'no filter, no chips').toBeNull();
    void source.setFilter({ team: 'North', status: 'active' });
    await settleTable(fixture);
    const chips = () => [...el.querySelectorAll('[data-part="filter-chip"]')].map((c) => c.textContent?.trim());
    expect(chips()).toEqual(['Team: North', 'Status: active']);
    expect((el.querySelector('input[aria-label="Team"]') as HTMLInputElement).value, 'the slot shows the filter').toBe('North');
    const remove = el.querySelector('[data-testid="chips-remove-team"]') as HTMLButtonElement;
    expect(remove.getAttribute('aria-label')).toBe('Remove Team: North');
    remove.click();
    await settleTable(fixture);
    expect([source.filter(), chips()]).toEqual([{ status: 'active' }, ['Status: active']]);
    expect((el.querySelector('input[aria-label="Team"]') as HTMLInputElement).value).toBe('');
    expect(document.activeElement?.getAttribute('data-part'), 'focus moves to the chip now in its place').toBe('filter-chip-remove');
    (el.querySelector('[data-testid="chips-clear"]') as HTMLButtonElement).click();
    await settleTable(fixture);
    expect([source.filter(), chips()]).toEqual([{}, []]);
  });

  it('typing that has been asked for is not asked for again as the slot loses focus', async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const { source, requests } = fixture.componentInstance.made;
    const team = (fixture.nativeElement as HTMLElement).querySelector('input[aria-label="Team"]') as HTMLInputElement;
    team.value = 'South';
    team.dispatchEvent(new Event('input'));
    await wait(30);
    await settleTable(fixture);
    void source.setPage(2);
    await settleTable(fixture);
    const asked = requests.length;
    // A browser fires `change` as focus leaves a box whose text has changed since focus came.
    team.dispatchEvent(new Event('change'));
    await settleTable(fixture);
    expect([requests.length, source.filter()]).toEqual([asked, { team: 'South' }]);
  });

  it('with every chip gone, by Clear all or one by one, focus stays where the chips were', async () => {
    for (const last of ['chips-clear', 'chips-remove-team']) {
      const fixture = TestBed.createComponent(Host);
      document.body.append(fixture.nativeElement as HTMLElement);
      await settleTable(fixture);
      const el = fixture.nativeElement as HTMLElement;
      const chips = el.querySelector('nas-filter-chips') as HTMLElement;
      expect([chips.hasAttribute('tabindex'), chips.hasAttribute('role')]).toEqual([false, false]);
      void fixture.componentInstance.source.setFilter({ team: 'North' });
      await settleTable(fixture);
      const button = el.querySelector(`[data-testid="${last}"]`) as HTMLButtonElement;
      button.focus();
      button.click();
      await settleTable(fixture);
      expect(chips.querySelector('button')).toBeNull();
      expect(document.activeElement === chips, last).toBe(true);
      expect([chips.getAttribute('role'), chips.getAttribute('aria-label'), chips.getAttribute('tabindex')]).toEqual([
        'group',
        'Filters',
        '-1',
      ]);
      chips.blur();
      await settleTable(fixture);
      expect([chips.hasAttribute('tabindex'), chips.hasAttribute('role'), chips.hasAttribute('aria-label')]).toEqual([false, false, false]);
      fixture.destroy();
    }
  });
});

interface Book {
  readonly title: string;
  readonly shelf?: string | null;
  readonly copies: number;
  readonly lent: boolean;
}

const BOOKS: readonly Book[] = [
  { title: 'Dune', shelf: 'Fiction', copies: 3, lent: false },
  { title: 'Emma', shelf: 'Classics', copies: 12, lent: true },
  { title: 'The Dunes of Mars', shelf: 'Science', copies: 0, lent: false },
  { title: 'Untitled', shelf: null, copies: 1, lent: true },
  { title: 'Loose pages', copies: 2, lent: false },
];

/** The titles of the books a filter keeps. */
const kept = (filter: NasColumnFilters): string[] => {
  const matches = matchColumnFilters<Book>();
  return BOOKS.filter((book) => matches(book, filter)).map((book) => book.title);
};

describe('a range, one control an end', () => {
  const mount = async () => {
    const fixture = TestBed.createComponent(Ranged);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const box = (label: string) => el.querySelector(`input[aria-label="${label}"]`) as HTMLInputElement;
    const type = async (label: string, value: string, event = 'input') => {
      box(label).value = value;
      box(label).dispatchEvent(new Event(event));
      await wait(15);
      await settleTable(fixture);
    };
    const { source } = fixture.componentInstance;
    return { fixture, el, box, type, source, ids: () => source.rows().map((row) => row.id) };
  };

  it('each control writes its end of the range and keeps the other; a number input writes a number, any other its text', async () => {
    const { type, source, ids } = await mount();
    await type('Copies from', '2');
    expect([source.filter(), ids()]).toEqual([{ copies: { from: 2 } }, ['b', 'c']]);
    await type('Copies to', '5');
    expect([source.filter(), ids()]).toEqual([{ copies: { from: 2, to: 5 } }, ['b']]);
    await type('Due from', '2026-03-10', 'change');
    expect([source.filter(), ids()], 'a date input writes the text a date sorts by').toEqual([
      { copies: { from: 2, to: 5 }, due: { from: '2026-03-10' } },
      ['b'],
    ]);
  });

  it('an end emptied is open again, and with both empty the column has no filter; the chips word a range in signs', async () => {
    const { el, type, source, ids } = await mount();
    const chips = () => [...el.querySelectorAll('[data-part="filter-chip"]')].map((chip) => chip.textContent?.replace(/\s+/g, ' ').trim());
    await type('Copies from', '2');
    await type('Copies to', '5');
    expect(chips().some((words) => words?.includes('Copies: 2 – 5'))).toBe(true);
    await type('Copies from', '');
    expect([source.filter(), ids()]).toEqual([{ copies: { from: null, to: 5 } }, ['a', 'b']]);
    expect(chips().some((words) => words?.includes('Copies: ≤ 5'))).toBe(true);
    await type('Copies to', '');
    expect([source.filter(), ids(), chips()]).toEqual([{}, ['a', 'b', 'c'], []]);
    await type('Copies from', '9');
    expect(chips().some((words) => words?.includes('Copies: ≥ 9'))).toBe(true);
  });

  it('the controls follow the filter: a range set from the page shows in both, and a chip removed empties both', async () => {
    const { el, box, source, fixture } = await mount();
    await setColumnFilter(source, 'copies', { from: 3, to: 8 });
    await settleTable(fixture);
    expect([box('Copies from').value, box('Copies to').value]).toEqual(['3', '8']);
    (el.querySelector('[data-part="filter-chip-remove"]') as HTMLButtonElement).click();
    await settleTable(fixture);
    expect([box('Copies from').value, box('Copies to').value, source.filter()]).toEqual(['', '', {}]);
  });
});

describe('matching the column filters', () => {
  it('a text keeps the rows whose value contains it, whatever its case and the spaces around it', () => {
    expect(kept({ title: ' dune ' })).toEqual(['Dune', 'The Dunes of Mars']);
    expect(kept({ shelf: 'CLASS' })).toEqual(['Emma']);
    expect(kept({ copies: '1' }), 'a number is read as its text').toEqual(['Emma', 'Untitled']);
    expect(kept({ title: 'dune buggy' })).toEqual([]);
  });

  it('a list keeps the rows whose value is one of its items, compared as text', () => {
    expect(kept({ shelf: ['Fiction', 'Science'] })).toEqual(['Dune', 'The Dunes of Mars']);
    expect(kept({ copies: ['3', 0] })).toEqual(['Dune', 'The Dunes of Mars']);
    expect(kept({ shelf: ['Fic'] }), 'an item is the whole value, not a part of it').toEqual([]);
  });

  it('a number and a boolean keep the rows whose value equals them', () => {
    expect(kept({ copies: 0 })).toEqual(['The Dunes of Mars']);
    expect(kept({ copies: 12 })).toEqual(['Emma']);
    expect(kept({ lent: true })).toEqual(['Emma', 'Untitled']);
    expect(kept({ lent: false })).toEqual(['Dune', 'The Dunes of Mars', 'Loose pages']);
    expect(kept({ title: 3 }), 'a number equals no text').toEqual([]);
  });

  it('a value that is unset filters nothing', () => {
    const all = BOOKS.map((book) => book.title);
    expect(kept({})).toEqual(all);
    expect(kept({ title: '', shelf: [], copies: null, lent: undefined })).toEqual(all);
    expect(kept({ title: '   ' })).toEqual(all);
  });

  it('a row with no value in a filtered column is not kept', () => {
    expect(kept({ shelf: 'i' })).toEqual(['Dune', 'Emma', 'The Dunes of Mars']);
    expect(kept({ shelf: ['null', 'undefined'] })).toEqual([]);
    expect(kept({ author: 'herbert' })).toEqual([]);
  });

  it('a range keeps the rows whose value lies from one end to the other, both ends included; an end left out is open', () => {
    expect(kept({ copies: { from: 1, to: 3 } })).toEqual(['Dune', 'Untitled', 'Loose pages']);
    expect(kept({ copies: { from: 3 } })).toEqual(['Dune', 'Emma']);
    expect(kept({ copies: { to: 0 } }), 'zero is an end').toEqual(['The Dunes of Mars']);
    expect(kept({ copies: { from: null, to: 1 } })).toEqual(['The Dunes of Mars', 'Untitled']);
    expect(kept({ copies: { from: 5, to: 2 } }), 'ends the wrong way round hold nothing').toEqual([]);
    expect(kept({ shelf: { from: 'D', to: 'G' } }), 'texts are held as they sort').toEqual(['Dune']);
    expect(kept({ title: { from: 3 } }), 'a text that is no number lies in no range of numbers').toEqual([]);
  });

  it('beside ends that are numbers, an empty text and a value that is neither number, date nor text have no size and lie in no range', () => {
    const cells: readonly { readonly n: unknown }[] = [{ n: '' }, { n: '  ' }, { n: true }, { n: [] }, { n: '0' }, { n: 0 }, { n: ' 4 ' }];
    const matches = matchColumnFilters<(typeof cells)[number]>();
    expect(cells.filter((cell) => matches(cell, { n: { to: 5 } })).map((cell) => cell.n)).toEqual(['0', 0, ' 4 ']);
  });

  it('a range of dates takes its ends as texts that sort as dates do, or as times, for a date and for its text alike', () => {
    const days = [
      { title: 'first', due: '2026-03-01' },
      { title: 'second', due: new Date('2026-03-15T00:00:00.000Z') },
      { title: 'third', due: '2026-04-02' },
    ];
    const matches = matchColumnFilters<(typeof days)[number]>();
    const titles = (filter: NasColumnFilters) => days.filter((day) => matches(day, filter)).map((day) => day.title);
    expect(titles({ due: { from: '2026-03-01', to: '2026-03-31' } })).toEqual(['first', 'second']);
    expect(titles({ due: { from: '2026-03-10' } })).toEqual(['second', 'third']);
    expect(titles({ due: { from: Date.UTC(2026, 2, 10), to: Date.UTC(2026, 2, 20) } }), 'ends as times hold a date by its time').toEqual([
      'second',
    ]);
  });

  it('a range with no end filters nothing, and an object that holds more than `from` and `to` is no range', () => {
    const all = BOOKS.map((book) => book.title);
    expect(kept({ copies: {} })).toEqual(all);
    expect(kept({ copies: { from: null, to: undefined } })).toEqual(all);
    expect(kept({ copies: { from: '  ', to: Number.NaN } })).toEqual(all);
    expect(kept({ copies: { from: 1, step: 2 } }), 'held to equal it, as any value of another kind').toEqual([]);
  });

  it("a column's own rule takes the place of the kit's for that column alone, asked only when the column has a filter; `value` says how a row is read", () => {
    const asked: unknown[] = [];
    const matches = matchColumnFilters<Book>({
      value: (book, key) => (key === 'first' ? book.title.charAt(0) : book[key as keyof Book]),
      columns: {
        title: (cell, filter, book) => {
          asked.push([cell, filter, book.title]);
          return String(cell).startsWith(String(filter));
        },
      },
    });
    const titles = (filter: NasColumnFilters) => BOOKS.filter((book) => matches(book, filter)).map((book) => book.title);
    expect(titles({ title: 'The' }), 'starts with, where the kit would look for it anywhere').toEqual(['The Dunes of Mars']);
    expect(asked[0]).toEqual(['Dune', 'The', 'Dune']);
    asked.length = 0;
    expect(titles({ title: '', lent: true })).toEqual(['Emma', 'Untitled']);
    expect(asked, 'no filter on the column: its rule is not asked').toEqual([]);
    expect(titles({ first: ['D', 'E'] }), 'a column that is no property of the row').toEqual(['Dune', 'Emma']);
    expect(titles({ title: 'D', copies: { from: 1 } }), "the other columns keep the kit's rules").toEqual(['Dune']);
  });

  it('every filtered column has to match', () => {
    expect(kept({ title: 'dune', lent: false })).toEqual(['Dune', 'The Dunes of Mars']);
    expect(kept({ title: 'dune', lent: false, copies: 3 })).toEqual(['Dune']);
    expect(kept({ title: 'dune', lent: true })).toEqual([]);
  });

  it('filters the rows of an array by the filter each column sets, with no filter function of the page', async () => {
    const source = tableSource<TestPerson, string, NasColumnFilters>({
      key: (row) => row.id,
      pageSize: 50,
      filter: {},
      load: localRows(testPeople(30), { filter: matchColumnFilters() }),
    });
    source.attach();
    await wait(0);
    expect([source.state(), source.total()]).toEqual(['ready', 30]);

    await setColumnFilter(source, 'team', 'north');
    expect([source.total(), source.rows().every((row) => row.team === 'North')]).toEqual([10, true]);
    await setColumnFilter(source, 'name', 'person 1');
    expect(source.rows().map((row) => row.name)).toEqual(['Person 12', 'Person 15', 'Person 18']);
    await setColumnFilter(source, 'status', ['active']);
    expect([source.state(), source.total()], 'no one in the team is active').toEqual(['empty', 0]);

    await setColumnFilter(source, 'status', []);
    await setColumnFilter(source, 'team', '');
    expect(source.filter()).toEqual({ name: 'person 1' });
    expect(source.rows().map((row) => row.id)).toEqual(['p1', 'p10', 'p11', 'p12', 'p13', 'p14', 'p15', 'p16', 'p17', 'p18', 'p19']);
  });
});
