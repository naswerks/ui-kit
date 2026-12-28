import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasColumnResize } from './column-resize';

@Component({
  imports: [NasColumnResize],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <table class="table table-fixed">
      <thead>
        <tr>
          <th nasColumnResize [nasColumnResizeMin]="40" (resized)="widths.push($event)">Name</th>
          <th>Team</th>
        </tr>
      </thead>
    </table>
  `,
})
class Host {
  readonly widths: number[] = [];
}

@Component({
  imports: [NasColumnResize],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table>
      <thead>
        <tr>
          <th nasColumnResize [nasColumnResizeMin]="least()">
            {{ words() }}
            @if (place()) {
              <span aria-hidden="true">{{ place() }}</span>
            }
          </th>
          <th nasColumnResize [nasColumnResizeLabel]="words()">Team</th>
        </tr>
      </thead>
    </table>
  `,
})
class Renamed {
  readonly words = signal('Name');
  readonly least = signal(40);
  readonly place = signal<number | null>(null);
}

describe('column resize', () => {
  it("a separator at the cell's end edge, named for its column, moved by the arrow keys within its least width", async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const cell = el.querySelector('th') as HTMLTableCellElement;
    const handle = cell.querySelector('[data-part="column-resize-handle"]') as HTMLElement;
    expect([
      handle.getAttribute('role'),
      handle.getAttribute('aria-orientation'),
      handle.getAttribute('aria-label'),
      handle.tabIndex,
    ]).toEqual(['separator', 'vertical', 'Resize Name', 0]);
    // jsdom lays nothing out: the cell reads 0 px wide, so a step up lands on the least width.
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect([cell.style.width, fixture.componentInstance.widths]).toEqual(['40px', [40]]);
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(fixture.componentInstance.widths, 'another key moves nothing').toEqual([40]);
  });

  it("the handle follows its column's words, its label and its bounds as they change, and leaves out what a reader is not told", async () => {
    const fixture = TestBed.createComponent(Renamed);
    fixture.detectChanges();
    await fixture.whenStable();
    const handles = [...(fixture.nativeElement as HTMLElement).querySelectorAll('[data-part="column-resize-handle"]')];
    const names = () => handles.map((handle) => handle.getAttribute('aria-label'));
    expect([names(), handles[0]!.getAttribute('aria-valuemin')]).toEqual([['Resize Name', 'Resize Name'], '40']);
    fixture.componentInstance.words.set('Owner');
    fixture.componentInstance.least.set(80);
    fixture.componentInstance.place.set(2);
    await fixture.whenStable();
    expect([names(), handles[0]!.getAttribute('aria-valuemin')]).toEqual([['Resize Owner', 'Resize Owner'], '80']);
  });
});
