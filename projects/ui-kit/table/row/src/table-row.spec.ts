import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasTable } from '@naswerks/ui-kit/table/source';
import { memorySource, settleTable, testPeople } from '../../../test-support/table';
import { NasTableRow, NasTableRowLink } from './table-row';

@Component({
  imports: [NasTable, NasTableRow, NasTableRowLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <table class="table" [nasTable]="source">
      <thead>
        <tr>
          <th>Name</th>
          <th>Act</th>
        </tr>
      </thead>
      <tbody>
        @for (row of source.rows(); track row.id) {
          <tr [nasTableRow]="row.id">
            <td>
              <button type="button" nasTableRowLink (click)="opened.set(row.id)">{{ row.name }}</button> <span>{{ row.team }}</span>
            </td>
            <td><button type="button" data-own (click)="acted.set(row.id)">Star</button></td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
class Host {
  readonly made = memorySource(testPeople(12), { mode: 'append' });
  readonly source = this.made.source;
  readonly opened = signal<string | null>(null);
  readonly acted = signal<string | null>(null);
}

/** A table whose rows the page holds: no source around them. */
@Component({
  imports: [NasTableRow, NasTableRowLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table class="table">
      <tbody>
        @for (room of rooms; track room) {
          <tr nasTableRow>
            <td>
              <button type="button" nasTableRowLink (click)="opened.set(room)">{{ room }}</button> <span>Free</span>
            </td>
            <td><button type="button" data-own (click)="acted.set(room)">Book</button></td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
class PlainTable {
  protected readonly rooms = ['Oak', 'Elm'];
  readonly opened = signal<string | null>(null);
  readonly acted = signal<string | null>(null);
}

/** Rows with a panel of each kind drawn inside them, as a dialog and an inline popover are. */
@Component({
  imports: [NasTableRow, NasTableRowLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table>
      <tbody>
        <tr nasTableRow>
          <td>
            <button type="button" nasTableRowLink (click)="opened.set(true)">Oak</button> <span data-row>Free</span>
            <dialog open><p data-in="dialog">Twelve seats</p></dialog>
            <div role="dialog"><p data-in="role">Twelve seats</p></div>
            <div popover="manual"><p data-in="popover">Twelve seats</p></div>
            <div role="dialog" #going><p data-in="going" (click)="going.remove()">Close</p></div>
          </td>
        </tr>
      </tbody>
    </table>
  `,
})
class Panels {
  readonly opened = signal(false);
}

describe('table row', () => {
  it("a press on the row outside its own controls presses its link; a press on its own button is the button's", async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const row = el.querySelectorAll('tbody tr')[2] as HTMLTableRowElement;
    expect(row.classList.contains('cursor-pointer')).toBe(true);
    (row.querySelector('span') as HTMLElement).click();
    expect(fixture.componentInstance.opened()).toBe('p2');

    fixture.componentInstance.opened.set(null);
    (row.querySelector('[data-own]') as HTMLButtonElement).click();
    expect([fixture.componentInstance.acted(), fixture.componentInstance.opened()]).toEqual(['p2', null]);
  });

  it("the link is the row's one tab stop; the row itself takes no focus and no arrow moves between rows", async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const row = (fixture.nativeElement as HTMLElement).querySelector('tbody tr') as HTMLTableRowElement;
    expect([row.hasAttribute('tabindex'), row.getAttribute('role')]).toEqual([false, null]);
    expect(row.querySelector('[nasTableRowLink]')?.localName).toBe('button');
  });

  it("carries aria-rowindex, its place after the header row, while only some of the list's rows are drawn", async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const rows = [...(fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr')];
    expect(fixture.componentInstance.source.tail(), 'append mode with more to come').toBe('idle');
    expect(rows.slice(0, 3).map((r) => r.getAttribute('aria-rowindex'))).toEqual(['2', '3', '4']);
    expect((fixture.nativeElement as HTMLElement).querySelector('table')?.getAttribute('aria-rowcount')).toBe('13');
  });

  it('opens in a table with no source too: a press on it is its link, its own button stays its own, and it has no index and no pick', async () => {
    const fixture = TestBed.createComponent(PlainTable);
    await settleTable(fixture);
    const row = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr')[1] as HTMLTableRowElement;
    expect([row.getAttribute('data-part'), row.classList.contains('cursor-pointer')]).toEqual(['table-row', true]);
    expect([row.hasAttribute('aria-rowindex'), row.hasAttribute('data-selected')]).toEqual([false, false]);
    (row.querySelector('span') as HTMLElement).click();
    expect(fixture.componentInstance.opened()).toBe('Elm');
    fixture.componentInstance.opened.set(null);
    (row.querySelector('[data-own]') as HTMLButtonElement).click();
    expect([fixture.componentInstance.acted(), fixture.componentInstance.opened()]).toEqual(['Elm', null]);
  });

  it("a press on words in a dialog or a popover drawn inside a row is the panel's, even one that takes the panel away", async () => {
    const fixture = TestBed.createComponent(Panels);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    for (const panel of ['dialog', 'role', 'popover', 'going']) {
      (el.querySelector(`[data-in="${panel}"]`) as HTMLElement).click();
      expect(fixture.componentInstance.opened(), panel).toBe(false);
    }
    (el.querySelector('[data-row]') as HTMLElement).click();
    expect(fixture.componentInstance.opened(), "the row's own words").toBe(true);
  });
});
