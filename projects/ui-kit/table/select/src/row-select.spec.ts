import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { treeRows } from '@naswerks/ui-kit/table/tree';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';
import { memorySource, settleTable, testPeople, type TestPerson } from '../../../test-support/table';
import { NasRowSelect, NasRowSelectAll } from './row-select';

@Component({
  imports: [NasTable, NasRowSelect, NasRowSelectAll],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <table class="table" [nasTable]="source">
      <thead>
        <tr>
          <th><input type="checkbox" class="checkbox" nasRowSelectAll /></th>
          <th>Name</th>
        </tr>
      </thead>
      <tbody>
        @for (row of source.rows(); track row.id) {
          <tr>
            <td><input type="checkbox" class="checkbox" [nasRowSelect]="row.id" [attr.aria-label]="'Select ' + row.name" /></td>
            <td>{{ row.name }}</td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
class Host {
  readonly source = memorySource(testPeople(25), { locked: (row) => (row.id === 'p1' ? 'The owner stays' : null) }).source;
}

@Component({
  imports: [NasTable, NasTableRow, NasVirtualRows, NasRowSelect, NasRowSelectAll],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <table class="table" [nasTable]="source">
      <thead>
        <tr>
          <th><input type="checkbox" class="checkbox" nasRowSelectAll /></th>
          <th>Name</th>
        </tr>
      </thead>
      <tbody [nasVirtualRows]="source" #shown="nasVirtualRows">
        @for (row of shown.rows(); track row.id) {
          <tr [nasTableRow]="row.id">
            <td><input type="checkbox" class="checkbox" [nasRowSelect]="row.id" [attr.aria-label]="'Select ' + row.name" /></td>
            <td>{{ row.name }}</td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
class StreamHost {
  readonly source = memorySource(testPeople(500), { pageSize: 500, locked: (row) => (row.team === 'Held' ? 'Held by its team' : null) })
    .source;
}

@Component({
  imports: [NasTable, NasRowSelect, NasRowSelectAll],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <table [nasTable]="source">
      <thead>
        <tr>
          <th><input type="checkbox" nasRowSelectAll /></th>
        </tr>
      </thead>
      <tbody>
        @for (item of tree.rows(); track item.key) {
          <tr>
            <td><input type="checkbox" [nasRowSelect]="item.key" [attr.aria-label]="'Select ' + item.key" /></td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
class TreeHost {
  readonly source = tableSource<TestPerson>({
    key: (row) => row.id,
    load: async ({ parentKey }) => (parentKey ? { rows: testPeople(2, 7), total: 2 } : { rows: testPeople(2), total: 2 }),
    locked: (row) => (row.id === 'p7' ? 'Only its owner may move it' : null),
  });
  readonly tree = treeRows(this.source, { hasChildren: (row) => row.id === 'p0' });
}

const boxes = (el: HTMLElement) => [...el.querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]')];
const all = (el: HTMLElement) => el.querySelector('thead input') as HTMLInputElement;

describe('row select', () => {
  it("a row's box picks the row; the header's is mixed, then ticked, and picks every row shown that may be picked", async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const source = fixture.componentInstance.source;
    expect(all(el).getAttribute('aria-label')).toBe('Select every row shown');
    boxes(el)[0]!.click();
    await settleTable(fixture);
    expect([source.isSelected('p0'), boxes(el)[0]!.checked, all(el).indeterminate, all(el).checked]).toEqual([true, true, true, false]);

    all(el).click();
    await settleTable(fixture);
    expect([source.selectedCount(), all(el).checked, all(el).indeterminate]).toEqual([9, true, false]);
    all(el).click();
    await settleTable(fixture);
    expect(source.selectedCount()).toBe(0);
  });

  it('a locked row keeps its box unticked and aria-disabled, its reason the description, and refuses a press', async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const locked = boxes(el)[1]!;
    expect([locked.getAttribute('aria-disabled'), locked.getAttribute('aria-description'), locked.disabled]).toEqual([
      'true',
      'The owner stays',
      false,
    ]);
    locked.click();
    await settleTable(fixture);
    expect([locked.checked, fixture.componentInstance.source.isSelected('p1')]).toEqual([false, false]);
  });

  it('every row matching on the server, then one unticked: the count is the total less it and the locked row', async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const source = fixture.componentInstance.source;
    source.selectMatching();
    await settleTable(fixture);
    expect(boxes(el).filter((b) => b.checked)).toHaveLength(9);
    boxes(el)[4]!.click();
    await settleTable(fixture);
    expect([source.selectedCount(), source.selection().matching]).toEqual([23, true]);
  });

  it("a locked child row's box refuses a press and stays unticked, whatever ticks the rows around it", async () => {
    const fixture = TestBed.createComponent(TreeHost);
    await settleTable(fixture);
    fixture.componentInstance.tree.toggle('p0');
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const { source } = fixture.componentInstance;
    const ticked = () =>
      boxes(el)
        .filter((box) => box.checked)
        .map((box) => box.getAttribute('aria-label'));
    const locked = boxes(el)[1]!;
    expect([locked.getAttribute('aria-label'), locked.getAttribute('aria-disabled'), locked.getAttribute('aria-description')]).toEqual([
      'Select p7',
      'true',
      'Only its owner may move it',
    ]);
    locked.click();
    boxes(el)[0]!.click();
    await settleTable(fixture);
    expect([ticked(), source.selectedCount()], 'its own box and its parent').toEqual([['Select p0'], 1]);
    all(el).click();
    await settleTable(fixture);
    expect([ticked(), source.selectedCount()], "the header's box").toEqual([['Select p0', 'Select p1'], 2]);
    source.selectMatching();
    await settleTable(fixture);
    expect([ticked(), source.selectedCount()], 'all matching').toEqual([['Select p0', 'Select p8', 'Select p1'], 2]);
  });

  it('under rows put in one after another, the box for every row reads their keys once and copies no list; a row a put locks is no longer one to pick', async () => {
    const fixture = TestBed.createComponent(StreamHost);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const source = fixture.componentInstance.source;
    const far = source.rowAt(400)!;
    source.setRow({ ...far, name: 'Far' });
    await settleTable(fixture);
    const own = source.ɵheld();
    for (let turn = 1; turn <= 3; turn += 1) {
      source.setRow({ ...far, name: `Far ${turn}` });
      await settleTable(fixture);
      expect(source.ɵheld(), `turn ${turn}: the box read no list of the page's`).toBe(own);
    }
    all(el).click();
    await settleTable(fixture);
    expect([source.selectedCount(), all(el).checked, all(el).indeterminate]).toEqual([500, true, false]);

    source.setRow({ ...far, team: 'Held' });
    await settleTable(fixture);
    expect(source.lockOf(far.id)).toBe('Held by its team');
    expect([all(el).checked, all(el).indeterminate], 'every row that can still be picked is').toEqual([true, false]);
    expect(source.ɵheld(), 'and that put copied no list either').toBe(own);
  });
});
