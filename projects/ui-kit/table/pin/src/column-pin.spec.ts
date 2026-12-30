import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasColumnPin, type NasColumnPinEdge } from './column-pin';

@Component({
  imports: [NasColumnPin],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <table class="table table-fixed">
      <thead>
        <tr>
          <th nasColumnPin>Name</th>
          <th nasColumnPin>Group</th>
          <th>Read</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td nasColumnPin>A</td>
          <td nasColumnPin>B</td>
          <td>C</td>
        </tr>
      </tbody>
    </table>
  `,
})
class Host {}

@Component({
  imports: [NasColumnPin],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table>
      <thead>
        <tr>
          @if (first()) {
            <th nasColumnPin>Name</th>
          }
          <th nasColumnPin>Group</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          @if (first()) {
            <td nasColumnPin>A</td>
          }
          <td nasColumnPin>B</td>
        </tr>
      </tbody>
    </table>
  `,
})
class HiddenFirst {
  readonly first = signal(true);
}

@Component({
  imports: [NasColumnPin],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table>
      <thead>
        <tr>
          <th nasColumnPin>Name</th>
          <th>Read</th>
          <th nasColumnPin="end">Total</th>
          <th [nasColumnPin]="last()">Actions</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td nasColumnPin>A</td>
          <td>B</td>
          <td nasColumnPin="end">C</td>
          <td [nasColumnPin]="last()">D</td>
        </tr>
      </tbody>
    </table>
  `,
})
class Ends {
  readonly last = signal<NasColumnPinEdge | null>('end');
}

describe('column pin', () => {
  it('each cell of a pinned column stands at its offset from the start edge, sticky, an ordinary cell in print', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const cells = [...el.querySelectorAll<HTMLElement>('[nasColumnPin]')];
    expect(cells.map((c) => c.style.getPropertyValue('inset-inline-start'))).toEqual([
      'var(--nas-pin-0, 0px)',
      'var(--nas-pin-1, 0px)',
      'var(--nas-pin-0, 0px)',
      'var(--nas-pin-1, 0px)',
    ]);
    expect(cells.every((c) => c.classList.contains('sticky') && c.classList.contains('print:static'))).toBe(true);
    const table = el.querySelector('table') as HTMLElement;
    expect(table.style.getPropertyValue('--nas-pin-1'), 'the header cell measured its offset').toMatch(/px$/);
    expect((el.querySelectorAll('td')[2] as HTMLElement).classList.contains('sticky'), 'an unpinned column scrolls').toBe(false);
  });

  it('a pinned column that becomes the first one, the one before it hidden, stands at the first offset', async () => {
    const fixture = TestBed.createComponent(HiddenFirst);
    await fixture.whenStable();
    const last = () =>
      [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('tr')].map((row) =>
        (row.lastElementChild as HTMLElement).style.getPropertyValue('inset-inline-start'),
      );
    expect(last()).toEqual(['var(--nas-pin-1, 0px)', 'var(--nas-pin-1, 0px)']);
    fixture.componentInstance.first.set(false);
    await fixture.whenStable();
    expect(last()).toEqual(['var(--nas-pin-0, 0px)', 'var(--nas-pin-0, 0px)']);
  });

  it('a column pinned at the end stands at its offset from the end edge, counted from the last cell, and says which edge it is at', async () => {
    const fixture = TestBed.createComponent(Ends);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const read = () =>
      [...el.querySelectorAll<HTMLElement>('tbody td')].map((cell) => ({
        start: cell.style.getPropertyValue('inset-inline-start'),
        end: cell.style.getPropertyValue('inset-inline-end'),
        mark: cell.getAttribute('data-pinned'),
        sticky: cell.classList.contains('sticky'),
      }));
    expect(read()).toEqual([
      { start: 'var(--nas-pin-0, 0px)', end: '', mark: '', sticky: true },
      { start: '', end: '', mark: null, sticky: false },
      { start: '', end: 'var(--nas-pin-end-1, 0px)', mark: 'end', sticky: true },
      { start: '', end: 'var(--nas-pin-end-0, 0px)', mark: 'end', sticky: true },
    ]);
    const table = el.querySelector('table') as HTMLElement;
    expect(
      [table.style.getPropertyValue('--nas-pin-end-1'), table.style.getPropertyValue('--nas-pin-end-0')].every((px) => px.endsWith('px')),
      'each header cell at the end measured what stands between it and the end edge',
    ).toBe(true);
    expect(table.style.getPropertyValue('--nas-pin-1'), 'and no cell at the end wrote an offset from the start').toBe('');
  });

  it('with null a column is not pinned: an ordinary cell, with no mark, no offset and no look of a pinned one; pinned again, it is', async () => {
    const fixture = TestBed.createComponent(Ends);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const last = () => {
      const cell = el.querySelector<HTMLElement>('tbody td:last-child')!;
      return [
        cell.getAttribute('data-pinned'),
        cell.classList.contains('sticky'),
        cell.style.getPropertyValue('inset-inline-end'),
        cell.style.getPropertyValue('inset-inline-start'),
      ];
    };
    fixture.componentInstance.last.set(null);
    await fixture.whenStable();
    expect(last()).toEqual([null, false, '', '']);
    fixture.componentInstance.last.set('start');
    await fixture.whenStable();
    expect(last(), 'pinned to the start, it stands where the fourth cell does').toEqual(['', true, '', 'var(--nas-pin-3, 0px)']);
    fixture.componentInstance.last.set('end');
    await fixture.whenStable();
    expect(last()).toEqual(['end', true, 'var(--nas-pin-end-0, 0px)', '']);
  });
});
