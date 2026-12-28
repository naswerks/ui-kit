import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasColumnPin } from './column-pin';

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
});
