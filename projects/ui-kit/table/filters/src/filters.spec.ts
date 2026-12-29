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
