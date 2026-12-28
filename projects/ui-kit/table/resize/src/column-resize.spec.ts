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

  it('a click on the handle, with no drag, opens a menu named for the column; a step changes the width, tells it, and the menu stays open', async () => {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();
    const cell = (fixture.nativeElement as HTMLElement).querySelector('th') as HTMLTableCellElement;
    const handle = cell.querySelector('[data-part="column-resize-handle"]') as HTMLElement;
    const settle = async () => {
      for (let i = 0; i < 3; i++) {
        fixture.detectChanges();
        await fixture.whenStable();
        await new Promise((done) => setTimeout(done, 0));
      }
    };
    const menu = () => document.querySelector<HTMLElement>('[data-part="column-resize-moves"]');
    const item = (label: string) =>
      [...(menu()?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])].find((i) => i.textContent?.trim() === label);
    handle.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 90, clientY: 12 }));
    await vi.dynamicImportSettled();
    await settle();
    expect([menu()?.getAttribute('role'), menu()?.getAttribute('aria-label')]).toEqual(['menu', 'Resize Name']);
    // jsdom lays nothing out: the cell reads 0 px wide, so it stands at its least width and can only grow.
    expect(item('Narrower')?.getAttribute('aria-disabled')).toBe('true');
    item('Wider')!.click();
    await settle();
    expect([cell.style.width, fixture.componentInstance.widths]).toEqual(['40px', [40]]);
    expect(menu(), 'still open').not.toBeNull();
    menu()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await settle();
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(handle);
    fixture.nativeElement.remove();
  });

  it('the click that ends a drag opens no menu', async () => {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();
    const handle = (fixture.nativeElement as HTMLElement).querySelector('[data-part="column-resize-handle"]') as HTMLElement;
    const pointer = (type: string, x: number) =>
      handle.dispatchEvent(
        Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, button: 0 }), { pointerId: 1 }),
      );
    pointer('pointerdown', 100);
    pointer('pointermove', 140);
    pointer('pointerup', 140);
    handle.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 140, clientY: 12 }));
    await vi.dynamicImportSettled();
    await new Promise((done) => setTimeout(done, 0));
    expect(document.querySelector('[data-part="column-resize-moves"]')).toBeNull();
    expect(fixture.componentInstance.widths.length, 'the drag told its width once').toBe(1);
    fixture.nativeElement.remove();
  });
});
