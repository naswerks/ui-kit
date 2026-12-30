import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideUiKit } from '@naswerks/ui-kit/core';
import { NasColumnResize, columnFitWidth } from './column-resize';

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

@Component({
  imports: [NasColumnResize],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table class="table table-fixed" id="people">
      <thead>
        <tr>
          <th nasColumnResize id="name-head" [nasColumnResizeMax]="400" (resized)="widths.push($event)">Name</th>
          <th nasColumnResize [nasColumnResizeFit]="fits()" [style.width.px]="given()" (resized)="widths.push($event)">Team</th>
        </tr>
      </thead>
      <tbody>
        @for (row of rows(); track row.name) {
          <tr>
            <td>
              <span id="first-{{ $index }}">{{ row.name }}</span>
            </td>
            <td>{{ row.team }}</td>
          </tr>
        }
        <tr>
          <td colspan="2">A line across the table, longer than any name in it</td>
        </tr>
      </tbody>
    </table>
  `,
})
class Fitted {
  readonly rows = signal<readonly { name: string; team: string }[]>([
    { name: 'Ada', team: 'Compilers' },
    { name: 'Grace Brewster Hopper', team: 'Navy' },
  ]);
  readonly fits = signal<boolean | null>(null);
  readonly given = signal<number | null>(null);
  readonly widths: number[] = [];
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
    await settle();
    expect([menu()?.getAttribute('role'), menu()?.getAttribute('aria-label')]).toEqual(['menu', 'Resize Name']);
    // jsdom lays nothing out: the cell reads 0 px wide, so it stands at its least width and can only grow.
    expect([...menu()!.querySelectorAll('[role="menuitem"]')].map((row) => row.textContent?.trim())).toEqual([
      'Fit to content',
      'Narrower',
      'Wider',
    ]);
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
    await new Promise((done) => setTimeout(done, 0));
    expect(document.querySelector('[data-part="column-resize-moves"]')).toBeNull();
    expect(fixture.componentInstance.widths.length, 'the drag told its width once').toBe(1);
    fixture.nativeElement.remove();
  });

  /**
   * jsdom lays nothing out, so the copy's cell is given a width here: 8 px a character of its words and 32 px of padding. A cell that
   * still holds the handle, a copy that holds an id, or a second copy in the page reads as wide as a mistake.
   */
  describe('sized to its content', () => {
    let copies = 0;
    beforeEach(() => {
      copies = 0;
      vi.spyOn(HTMLTableCellElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLTableCellElement) {
        const copy = this.closest('[data-part="column-fit"]');
        let width = 0;
        if (copy) {
          copies += 1;
          const wrong =
            this.querySelector('[data-part="column-resize-handle"]') !== null ||
            copy.querySelector('[id]') !== null ||
            copy.id !== '' ||
            document.querySelectorAll('[data-part="column-fit"]').length !== 1 ||
            copy.getAttribute('aria-hidden') !== 'true';
          const longest = Math.max(...[...copy.querySelectorAll('th, td')].map((cell) => (cell.textContent ?? '').trim().length));
          width = wrong ? 9999 : longest * 8 + 32;
        }
        return { width, height: 0, top: 0, left: 0, right: width, bottom: 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
      });
    });
    afterEach(() => vi.restoreAllMocks());

    const mount = async (before?: (host: Fitted) => void, providers: unknown[] = []) => {
      TestBed.configureTestingModule({ providers: providers as never[] });
      const fixture = TestBed.createComponent(Fitted);
      before?.(fixture.componentInstance);
      document.body.appendChild(fixture.nativeElement);
      const settle = async () => {
        for (let i = 0; i < 3; i++) {
          fixture.detectChanges();
          await fixture.whenStable();
          await new Promise((done) => setTimeout(done, 0));
        }
      };
      await settle();
      const [name, team] = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLTableCellElement>('th')];
      const handle = (cell: HTMLTableCellElement) => cell.querySelector<HTMLElement>('[data-part="column-resize-handle"]')!;
      return { fixture, host: fixture.componentInstance, settle, name: name!, team: team!, handle };
    };
    const menu = () => document.querySelector<HTMLElement>('[data-part="column-resize-moves"]');
    const labels = () => [...(menu()?.querySelectorAll('[role="menuitem"]') ?? [])].map((item) => item.textContent?.trim());

    it("the width a column needs is its widest cell's: the header and the rows drawn, a row across the table left out, and nothing of the copy stays", async () => {
      const { fixture, name, team } = await mount();
      expect(columnFitWidth(name), '"Grace Brewster Hopper", 21 characters').toBe(21 * 8 + 32);
      expect(columnFitWidth(team), '"Compilers", 9 characters').toBe(9 * 8 + 32);
      expect(document.querySelector('[data-part="column-fit"]'), 'the copy is gone').toBeNull();
      expect(document.querySelectorAll('#people, #name-head, #first-0').length, 'the page still has each id once').toBe(3);
      const loose = document.createElement('th');
      expect(columnFitWidth(loose), 'a cell in no table has nothing to measure').toBeNull();
      fixture.nativeElement.remove();
    });

    it('the menu offers the fit first; picking it sizes the column, tells the width, closes the menu and hands focus back', async () => {
      const { fixture, host, settle, name, handle } = await mount();
      handle(name).dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 90, clientY: 12 }));
      await settle();
      expect(labels()).toEqual(['Fit to content', 'Narrower', 'Wider']);
      [...menu()!.querySelectorAll<HTMLElement>('[role="menuitem"]')][0]!.click();
      await settle();
      expect([name.style.width, host.widths, menu()]).toEqual(['200px', [200], null]);
      expect(document.activeElement).toBe(handle(name));
      fixture.nativeElement.remove();
    });

    it('the fit keeps to the most width; `fit()` does the same from the page', async () => {
      const { fixture, host, settle, name } = await mount((each) =>
        each.rows.set([{ name: 'A name far longer than the four hundred pixels this column may have at the most', team: 'x' }]),
      );
      const part = fixture.debugElement.query((node) => node.nativeElement === name).injector.get(NasColumnResize);
      part.fit();
      await settle();
      expect([name.style.width, host.widths]).toEqual(['400px', [400]]);
      fixture.nativeElement.remove();
    });

    it('Enter and Space open the menu at the handle, so the keyboard reaches the fit', async () => {
      const { fixture, settle, name, handle } = await mount();
      for (const key of ['Enter', ' ']) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        handle(name).dispatchEvent(event);
        await settle();
        expect([event.defaultPrevented, labels()], JSON.stringify(key)).toEqual([true, ['Fit to content', 'Narrower', 'Wider']]);
        menu()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await settle();
      }
      fixture.nativeElement.remove();
    });

    it('a double-click on the handle fits the column and leaves no menu; a second click somewhere else does not', async () => {
      const { fixture, host, settle, name, handle } = await mount();
      handle(name).dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 90, clientY: 12 }));
      document.body.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, clientX: 300, clientY: 200 }));
      await settle();
      expect([host.widths, menu() !== null], "a double-click elsewhere is not the handle's").toEqual([[], true]);
      document.body.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, clientX: 91, clientY: 13 }));
      await settle();
      expect([name.style.width, host.widths, menu()]).toEqual(['200px', [200], null]);
      document.body.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, clientX: 91, clientY: 13 }));
      await settle();
      expect(host.widths, "heard once: the next double-click on the page is the page's").toEqual([200]);
      fixture.nativeElement.remove();
    });

    it('asked to, a column takes the width of its content when its rows first draw, tells nobody, and does it once', async () => {
      const { fixture, host, settle, name, team } = await mount((each) => {
        each.fits.set(true);
        each.rows.set([]);
      });
      expect(team.style.width, 'no row to measure yet').toBe('');
      host.rows.set([{ name: 'Ada', team: 'Compilers' }]);
      await settle();
      expect([team.style.width, name.style.width, host.widths], 'the column that asked, and no other').toEqual(['104px', '', []]);
      expect(copies).toBe(1);
      host.rows.set([{ name: 'Ada', team: 'A team with a far longer name than before' }]);
      await settle();
      expect([team.style.width, copies], 'rows that change later leave the width alone').toEqual(['104px', 1]);
      fixture.nativeElement.remove();
    });

    it("a width the page wrote stands; the application's default fits every column that does not say otherwise", async () => {
      const given = await mount((each) => {
        each.fits.set(true);
        each.given.set(240);
      });
      expect([given.team.style.width, copies]).toEqual(['240px', 0]);
      given.fixture.nativeElement.remove();
      TestBed.resetTestingModule();
      const all = await mount((each) => each.fits.set(null), [provideUiKit({ behavior: { fitColumns: true } })]);
      expect([all.name.style.width, all.team.style.width, all.host.widths]).toEqual(['200px', '104px', []]);
      all.fixture.nativeElement.remove();
      TestBed.resetTestingModule();
      const off = await mount((each) => each.fits.set(false), [provideUiKit({ behavior: { fitColumns: true } })]);
      expect([off.name.style.width, off.team.style.width], 'a column that says no keeps its own width').toEqual(['200px', '']);
      off.fixture.nativeElement.remove();
    });
  });
});
