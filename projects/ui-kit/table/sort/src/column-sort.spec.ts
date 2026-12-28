import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasTable } from '@naswerks/ui-kit/table/source';
import { memorySource, settleTable, testPeople } from '../../../test-support/table';
import { NasColumnSort } from './column-sort';

@Component({
  imports: [NasTable, NasColumnSort],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <table class="table" [nasTable]="source">
      <thead>
        <tr>
          <th nasColumnSort="name">Name</th>
          <th nasColumnSort="team">Team</th>
          <th>Status</th>
        </tr>
      </thead>
    </table>
  `,
})
class Host {
  readonly made = memorySource(testPeople(30));
  readonly source = this.made.source;
}

const header = (el: HTMLElement, at: number) => el.querySelectorAll('th')[at] as HTMLTableCellElement;
const button = (el: HTMLElement, at: number) => header(el, at).querySelector('button') as HTMLButtonElement;

describe('column sort', () => {
  it('a press sorts ascending, then descending, then not at all; aria-sort and the arrow follow', async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const { source, requests } = fixture.componentInstance.made;
    const arrow = () => header(el, 0).querySelector('[data-part="column-sort-arrow"]')!;
    expect([header(el, 0).getAttribute('aria-sort'), arrow().classList.contains('invisible')], 'no sort, no arrow').toEqual([null, true]);
    expect(button(el, 0).textContent?.trim()).toBe('Name');

    button(el, 0).click();
    await settleTable(fixture);
    expect([source.sort(), header(el, 0).getAttribute('aria-sort'), arrow().classList.contains('rotate-180')]).toEqual([
      [{ key: 'name', dir: 'asc' }],
      'ascending',
      true,
    ]);
    expect(requests.at(-1)!.sort, 'the source asks with the sort').toEqual([{ key: 'name', dir: 'asc' }]);
    expect(button(el, 0).getAttribute('aria-description')).toBe('Sorted ascending');

    button(el, 0).click();
    await settleTable(fixture);
    expect(header(el, 0).getAttribute('aria-sort')).toBe('descending');

    button(el, 0).click();
    await settleTable(fixture);
    expect([source.sort(), header(el, 0).getAttribute('aria-sort'), arrow().classList.contains('invisible')]).toEqual([[], null, true]);
  });

  it('Shift adds a column as the next key, its place shown; aria-sort stays on the first', async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const { source } = fixture.componentInstance.made;
    button(el, 0).click();
    button(el, 1).dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    await settleTable(fixture);
    expect(source.sort()).toEqual([
      { key: 'name', dir: 'asc' },
      { key: 'team', dir: 'asc' },
    ]);
    expect([header(el, 0).getAttribute('aria-sort'), header(el, 1).getAttribute('aria-sort')]).toEqual(['ascending', null]);
    expect(header(el, 1).querySelector('[data-part="column-sort-place"]')?.textContent?.trim()).toBe('2');
    expect(button(el, 1).getAttribute('aria-description')).toBe('Sorted ascending, 2 of 2');

    button(el, 1).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true }));
    await settleTable(fixture);
    expect(source.sort().at(1), 'Shift and Enter turns the added key from the keyboard').toEqual({ key: 'team', dir: 'desc' });
  });

  it("Shift and Space adds a column too, where the browser's click from a key carries no Shift", async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const { source } = fixture.componentInstance.made;
    button(el, 0).click();
    button(el, 1).dispatchEvent(new KeyboardEvent('keydown', { key: ' ', shiftKey: true, bubbles: true }));
    button(el, 1).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settleTable(fixture);
    expect(source.sort().map((key) => key.key)).toEqual(['name', 'team']);
    button(el, 1).click();
    await settleTable(fixture);
    expect(source.sort(), 'the next press without Shift sorts by that column alone').toEqual([{ key: 'team', dir: 'asc' }]);
  });
});
