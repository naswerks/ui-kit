import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasTable, tableSource, type NasTableAnswer } from '@naswerks/ui-kit/table/source';
import type { ComponentFixture } from '@angular/core/testing';
import { testPeople, type TestPerson } from '../../../test-support/table';
import { NasTableState } from './table-state';

/**
 * Renders and lets answered promises land, without waiting for the application to be stable: a list loading by a hand that has
 * not answered yet keeps it unstable.
 */
async function settleTable(fixture: ComponentFixture<unknown>): Promise<void> {
  for (let i = 0; i < 4; i += 1) {
    fixture.detectChanges();
    await new Promise<void>((done) => setTimeout(done, 0));
  }
  fixture.detectChanges();
}

/** A source whose every answer the test gives by hand. */
function handSource(mode: 'pages' | 'append' = 'pages') {
  const answers: ((answer: NasTableAnswer<TestPerson> | Error) => void)[] = [];
  const source = tableSource<TestPerson>({
    key: (row) => row.id,
    pageSize: 5,
    mode,
    load: () => new Promise((resolve, reject) => answers.push((answer) => (answer instanceof Error ? reject(answer) : resolve(answer)))),
  });
  return { source, answer: (at: number, value: NasTableAnswer<TestPerson> | Error) => answers[at]!(value) };
}

@Component({
  imports: [NasTable, NasTableState],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <table class="table" [nasTable]="made.source">
      <thead>
        <tr>
          <th class="w-1/2">Name</th>
          <th class="hidden md:table-cell">Team</th>
        </tr>
      </thead>
      <tbody>
        @for (row of made.source.rows(); track row.id) {
          <tr>
            <td>{{ row.name }}</td>
            <td>{{ row.team }}</td>
          </tr>
        }
      </tbody>
      <tbody nasTableState testId="people"></tbody>
    </table>
  `,
})
class Host {
  made = handSource();
}

@Component({
  imports: [NasTable, NasTableState],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <table class="table" [nasTable]="made.source">
      <thead>
        <tr>
          <th>Name</th>
        </tr>
      </thead>
      <tbody nasTableState>
        <span state-empty>Nobody yet</span>
      </tbody>
    </table>
  `,
})
class OwnEmpty {
  made = handSource();
}

@Component({
  imports: [NasTable, NasTableState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table class="table" [nasTable]="made.source">
      <thead>
        <tr>
          <th>Name</th>
          @if (team()) {
            <th>Team</th>
          }
        </tr>
      </thead>
      <tbody nasTableState></tbody>
    </table>
  `,
})
class HiddenColumn {
  readonly made = handSource();
  readonly team = signal(true);
}

const state = (el: HTMLElement) => el.querySelector('tbody[nasTableState]') as HTMLElement;

describe('table state', () => {
  it("while the list loads: placeholder rows, a placeholder in each cell, each cell taking its header cell's classes", async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const rows = [...state(fixture.nativeElement).querySelectorAll('[data-part="table-placeholder"]')];
    expect(rows).toHaveLength(3);
    expect([...rows[0]!.querySelectorAll('td')].map((td) => td.className)).toEqual(['w-1/2', 'hidden md:table-cell']);
    expect(rows[0]!.querySelectorAll('.skeleton')).toHaveLength(2);
    expect(rows[0]!.textContent?.trim(), 'the first cell names the wait to a screen reader').toBe('Loading rows');
    expect((fixture.nativeElement as HTMLElement).querySelector('table')?.getAttribute('aria-busy')).toBe('true');
  });

  it('a list with no rows says so across the table; a failed one shows its error with Retry, which asks again', async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    fixture.componentInstance.made.answer(0, { rows: [], total: 0 });
    await settleTable(fixture);
    const empty = state(fixture.nativeElement).querySelector('[data-part="table-empty"] td') as HTMLTableCellElement;
    expect([empty.textContent?.trim(), empty.getAttribute('colspan')]).toEqual(['No rows', '2']);

    const failing = TestBed.createComponent(Host);
    await settleTable(failing);
    failing.componentInstance.made.answer(0, new Error('down'));
    await settleTable(failing);
    const error = state(failing.nativeElement).querySelector('[data-part="table-error"]') as HTMLElement;
    expect(error.textContent).toContain('Could not load rows');
    (error.querySelector('[data-testid="people-error-retry"]') as HTMLButtonElement).click();
    await settleTable(failing);
    failing.componentInstance.made.answer(1, { rows: testPeople(2), total: 2 });
    await settleTable(failing);
    expect(state(failing.nativeElement).querySelector('tr'), 'the list answered: no state row').toBeNull();
    expect((failing.nativeElement as HTMLElement).querySelectorAll('tbody:not([nasTableState]) tr')).toHaveLength(2);
  });

  it('a refused list says so in its own words, with no Retry', async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    fixture.componentInstance.made.answer(0, { denied: true });
    await settleTable(fixture);
    const denied = state(fixture.nativeElement).querySelector('[data-part="table-denied"]') as HTMLElement;
    expect(denied.textContent?.trim()).toBe("You don't have access to these rows");
    expect(denied.querySelector('button')).toBeNull();
  });

  it("a page's own empty content replaces the kit's sentence", async () => {
    const fixture = TestBed.createComponent(OwnEmpty);
    await settleTable(fixture);
    fixture.componentInstance.made.answer(0, { rows: [], total: 0 });
    await settleTable(fixture);
    expect(state(fixture.nativeElement).textContent?.trim()).toBe('Nobody yet');
  });

  it("append mode: the next page's loading row, then its error with Retry, the rows above it staying", async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.made = handSource('append');
    await settleTable(fixture);
    const made = fixture.componentInstance.made;
    made.answer(0, { rows: testPeople(5), total: 20 });
    await settleTable(fixture);
    void made.source.loadMore();
    await settleTable(fixture);
    expect(state(fixture.nativeElement).querySelector('[data-part="table-more-loading"]')?.textContent).toContain('Loading more rows');
    made.answer(1, new Error('page 2 failed'));
    await settleTable(fixture);
    const more = state(fixture.nativeElement).querySelector('[data-part="table-more-error"]') as HTMLElement;
    expect(more.textContent).toContain('Could not load more rows');
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('tbody:not([nasTableState]) tr')).toHaveLength(5);
    (more.querySelector('[data-testid="people-more-retry"]') as HTMLButtonElement).click();
    made.answer(2, { rows: testPeople(5, 5), total: 20 });
    await settleTable(fixture);
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('tbody:not([nasTableState]) tr')).toHaveLength(10);
  });

  it('a page, a refresh or a row that could not be read is said under the rows, which stay, with Retry', async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const { source, answer } = fixture.componentInstance.made;
    const line = () => state(el).querySelector('[data-part="table-kept-error"]') as HTMLElement | null;
    const rows = () => el.querySelectorAll('tbody:not([nasTableState]) tr').length;
    answer(0, { rows: testPeople(5), total: 20 });
    await settleTable(fixture);
    expect(state(el).querySelector('tr')).toBeNull();

    void source.setPage(2);
    answer(1, new Error('page 2 failed'));
    await settleTable(fixture);
    expect([line()?.textContent?.includes('Some rows could not be loaded'), rows()]).toEqual([true, 5]);
    expect(line()!.querySelector('td')?.getAttribute('colspan')).toBe('2');
    (line()!.querySelector('[data-testid="people-kept-retry"]') as HTMLButtonElement).click();
    answer(2, { rows: testPeople(5, 5), total: 20 });
    await settleTable(fixture);
    expect([line(), source.page()]).toEqual([null, 2]);

    void source.refresh();
    answer(3, new Error('the refresh failed'));
    await settleTable(fixture);
    expect([line() !== null, rows()]).toEqual([true, 5]);
  });

  it('Retry keeps focus at the state rows, whose button goes as the list is asked for again', async () => {
    const fixture = TestBed.createComponent(Host);
    document.body.append(fixture.nativeElement as HTMLElement);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.made.answer(0, new Error('down'));
    await settleTable(fixture);
    const retry = el.querySelector('[data-testid="people-error-retry"]') as HTMLButtonElement;
    retry.focus();
    retry.click();
    await settleTable(fixture);
    expect(retry.isConnected).toBe(false);
    expect(document.activeElement === state(el)).toBe(true);
    fixture.destroy();
  });

  it("a row's children that could not be read are said under the rows too; children refused are not a failure", async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const { source, answer } = fixture.componentInstance.made;
    answer(0, { rows: testPeople(5), total: 5 });
    await settleTable(fixture);
    void source.loadChildren('p1');
    void source.loadChildren('p2');
    answer(1, { denied: true });
    await settleTable(fixture);
    expect(state(el).querySelector('tr')).toBeNull();
    answer(2, new Error('children'));
    await settleTable(fixture);
    (state(el).querySelector('[data-testid="people-kept-retry"]') as HTMLButtonElement).click();
    answer(3, { rows: testPeople(1, 9), total: 1 });
    await settleTable(fixture);
    expect([state(el).querySelector('tr'), source.childrenOf('p2')!.length]).toEqual([null, 1]);
  });

  it('a state row spans the columns there are now, one hidden or shown again while it stands', async () => {
    const fixture = TestBed.createComponent(HiddenColumn);
    await settleTable(fixture);
    fixture.componentInstance.made.answer(0, { rows: [], total: 0 });
    await settleTable(fixture);
    const span = () => state(fixture.nativeElement).querySelector('[data-part="table-empty"] td')?.getAttribute('colspan');
    expect(span()).toBe('2');
    fixture.componentInstance.team.set(false);
    await settleTable(fixture);
    expect(span()).toBe('1');
    fixture.componentInstance.team.set(true);
    await settleTable(fixture);
    expect(span()).toBe('2');
  });
});
