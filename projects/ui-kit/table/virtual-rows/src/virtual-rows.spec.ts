import { ChangeDetectionStrategy, Component, ErrorHandler, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { groupRows, treeRows } from '@naswerks/ui-kit/table/tree';
import { NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { memorySource, settleTable, testPeople, type TestPerson } from '../../../test-support/table';
import { NasVirtualRows } from './virtual-rows';

@Component({
  imports: [NasTable, NasTableRow, NasVirtualRows],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <table class="table" [nasTable]="source">
      <thead>
        <tr>
          <th>Name</th>
          <th>Team</th>
        </tr>
      </thead>
      <tbody [nasVirtualRows]="source" #shown="nasVirtualRows">
        @for (row of shown.rows(); track row.id) {
          <tr [nasTableRow]="row.id">
            <td>{{ row.name }}</td>
            <td>{{ row.team }}</td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
class Host {
  readonly count = 5000;
  readonly source = memorySource(testPeople(this.count), { pageSize: this.count }).source;
}

@Component({
  imports: [NasTable, NasTableRow, NasVirtualRows],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div data-scroller>
      <table class="table" [nasTable]="source">
        <thead>
          <tr>
            <th>Name</th>
            @if (team()) {
              <th>Team</th>
            }
          </tr>
        </thead>
        <tbody [nasVirtualRows]="source" #shown="nasVirtualRows">
          @for (row of shown.rows(); track row.id) {
            <tr [nasTableRow]="row.id">
              <td>{{ row.name }}</td>
              @if (team()) {
                <td>{{ row.team }}</td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
class OwnScroller {
  readonly team = signal(false);
  readonly source = memorySource(testPeople(300), { pageSize: 300 }).source;
}

@Component({
  imports: [NasTable, NasTableRow, NasTableScroll, NasVirtualRows],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div nasTableScroll [nasTableScrollFill]="false">
      <table class="table" [nasTable]="source">
        <tbody [nasVirtualRows]="source" #shown="nasVirtualRows">
          @for (row of shown.rows(); track row.id) {
            <tr [nasTableRow]="row.id">
              <td>{{ row.name }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
class InArea {
  readonly source = memorySource(testPeople(300), { pageSize: 300 }).source;
}

/** A list longer than the hundred thousand rows whose measured heights are all found again at once. */
@Component({
  imports: [NasTable, NasTableRow, NasVirtualRows],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table [nasTable]="source">
      <tbody [nasVirtualRows]="source" #shown="nasVirtualRows">
        @for (row of shown.rows(); track row.id) {
          <tr [nasTableRow]="row.id">
            <td>{{ row.name }}</td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
class VeryLong {
  readonly count = 100_001;
  readonly source = memorySource(testPeople(this.count), { pageSize: this.count }).source;
}

/** A cell a person edits: the list is paused while focus is in it. */
@Component({
  imports: [NasTable, NasTableRow, NasVirtualRows],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table [nasTable]="source">
      <tbody [nasVirtualRows]="source" #shown="nasVirtualRows">
        @for (row of shown.rows(); track row.id) {
          <tr [nasTableRow]="row.id">
            <td><input [attr.aria-label]="row.name" (focus)="source.pause()" (blur)="source.resume()" /></td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
class Editing {
  readonly made = memorySource(testPeople(300), { pageSize: 300 });
  readonly source = this.made.source;
}

/** A list whose first row is open, its three children drawn under it. */
@Component({
  imports: [NasTable, NasTableRow, NasVirtualRows],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table [nasTable]="source">
      <tbody [nasVirtualRows]="source" #shown="nasVirtualRows">
        @for (row of shown.rows(); track row.id) {
          <tr [nasTableRow]="row.id">
            <td>{{ row.name }}</td>
          </tr>
          @for (child of source.childrenOf(row.id) ?? []; track child.id) {
            <tr [nasTableRow]="child.id">
              <td>{{ child.name }}</td>
            </tr>
          }
        }
      </tbody>
    </table>
  `,
})
class OpenRow {
  readonly source = tableSource<TestPerson>({
    key: (row) => row.id,
    pageSize: 300,
    load: async ({ parentKey }) => (parentKey ? { rows: testPeople(3, 900), total: 3 } : { rows: testPeople(300), total: 300 }),
  });
}

/** A row and its details row under one key, as a page may well write them. */
@Component({
  imports: [NasTable, NasTableRow, NasVirtualRows],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table [nasTable]="source">
      <tbody [nasVirtualRows]="source" #shown="nasVirtualRows">
        @for (row of shown.rows(); track row.id) {
          <tr [nasTableRow]="row.id">
            <td>{{ row.name }}</td>
          </tr>
          <tr [nasTableRow]="row.id">
            <td>Details of {{ row.name }}</td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
class Details {
  readonly source = memorySource(testPeople(300), { pageSize: 300 }).source;
}

/** A tree in virtual rows: the window's top rows, each with its open children; or, by mistake, every row of the tree. */
@Component({
  imports: [NasTable, NasTableRow, NasVirtualRows],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table [nasTable]="source">
      <tbody [nasVirtualRows]="source" #shown="nasVirtualRows">
        @for (item of whole() ? tree.rows() : tree.rowsOf(shown.rows()); track item.key) {
          <tr [nasTableRow]="item.key">
            <td>{{ item.row?.name }}</td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
class TreeInWindow {
  readonly whole = signal(false);
  readonly source = tableSource<TestPerson>({
    key: (row) => row.id,
    pageSize: 300,
    load: async ({ parentKey }) => (parentKey ? { rows: testPeople(3, 900), total: 3 } : { rows: testPeople(300), total: 300 }),
  });
  readonly tree = treeRows(this.source, { hasChildren: (row) => row.id === 'p1' });
}

/**
 * jsdom lays nothing out. Here each row is 40 pixels tall under the ones before it, a spacer as tall as it says, moved by its own
 * transform, and the list scrolled by `scrolled` pixels.
 */
function layOut(own?: (row: Element) => number | undefined): {
  scrollTo: (fixture: ComponentFixture<unknown>, top: number) => Promise<void>;
} {
  let scrolled = 0;
  const tall = (row: Element): number =>
    row.matches('[data-part="virtual-spacer"]') ? parseFloat((row.firstElementChild as HTMLElement).style.height) || 0 : (own?.(row) ?? 40);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    let top = -scrolled;
    for (let before = this.previousElementSibling; before && this.localName === 'tr'; before = before.previousElementSibling)
      top += tall(before);
    top += parseFloat(/translateY\((-?[\d.]+)px\)/.exec((this as HTMLElement).style?.transform)?.[1] ?? '0');
    const height = this.localName === 'tr' ? tall(this) : 0;
    return { top, height, bottom: top + height } as DOMRect;
  });
  return {
    scrollTo: async (fixture, top) => {
      scrolled = top;
      (fixture.nativeElement as HTMLElement).dispatchEvent(new Event('scroll'));
      await settleTable(fixture);
    },
  };
}
/** Where the row with these words stands on the screen. */
const placeOf = (el: HTMLElement, words: string): number =>
  [...el.querySelectorAll('tr')].find((row) => row.textContent?.trim() === words)!.getBoundingClientRect().top;
/** How tall the whole list stands: every row drawn and both spacers. */
const standing = (el: HTMLElement): number => {
  const last = el.querySelector('tbody')!.lastElementChild!.getBoundingClientRect();
  return last.bottom - el.querySelector('tbody')!.firstElementChild!.getBoundingClientRect().top;
};

describe('virtual rows', () => {
  afterEach(() => vi.restoreAllMocks());

  it('with 5,000 rows loaded, only those near the screen are drawn; the table gives the whole count and each row its place', async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(fixture.componentInstance.source.rows()).toHaveLength(5000);
    const drawn = [...el.querySelectorAll('tbody tr[data-part="table-row"]')];
    expect(drawn.length).toBeGreaterThan(10);
    expect(drawn.length).toBeLessThan(200);
    expect(el.querySelectorAll('tr').length).toBeLessThan(200);
    expect(el.querySelector('table')?.getAttribute('aria-rowcount')).toBe('5001');
    expect(drawn.slice(0, 2).map((r) => r.getAttribute('aria-rowindex'))).toEqual(['2', '3']);
    const spacers = [...el.querySelectorAll('[data-part="virtual-spacer"]')];
    expect(spacers).toHaveLength(2);
    expect(spacers.every((s) => s.getAttribute('aria-hidden') === 'true')).toBe(true);
    const after = (spacers[1]!.querySelector('td') as HTMLElement).style.height;
    expect(parseFloat(after), 'the rows below the window stand as one tall spacer').toBeGreaterThan(100_000);
    expect(spacers[0]!.querySelector('td')?.getAttribute('colspan')).toBe('2');
  });

  it('a stream of rows put in redraws the row on screen that changed, and the source copies no list for it', async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const source = fixture.componentInstance.source;
    const [first, far] = [source.rowAt(0)!, source.rowAt(4000)!];
    const shown = (): string | null | undefined => el.querySelector('tbody tr[data-part="table-row"] td')?.textContent;
    source.setRow({ ...far, name: 'Far away' });
    await settleTable(fixture);
    const own = source.ɵheld();
    for (let turn = 1; turn <= 3; turn += 1) {
      source.setRow({ ...far, name: `Far away ${turn}` });
      source.setRow({ ...first, name: `First ${turn}` });
      await settleTable(fixture);
      expect(shown(), `turn ${turn}`).toBe(`First ${turn}`);
      expect(source.ɵheld(), `turn ${turn}: drawing the rows did not make the list the page's, so no row went into a copy`).toBe(own);
    }
    expect(source.rowAt(4000)!.name).toBe('Far away 3');
    expect(el.querySelectorAll('tbody tr[data-part="table-row"]').length).toBeLessThan(200);
  });

  it('the source hears which rows are near the screen', async () => {
    const fixture = TestBed.createComponent(Host);
    const source = fixture.componentInstance.source;
    const seen: [number, number][] = [];
    const real = source.setVisibleRange.bind(source);
    source.setVisibleRange = (start, count) => {
      seen.push([start, count]);
      real(start, count);
    };
    await settleTable(fixture);
    expect(seen.at(-1)![0]).toBe(0);
    expect(seen.at(-1)![1]).toBeGreaterThan(10);
  });

  it('print finds every row drawn at once, with no turn of the page between, and the window is back after it', async () => {
    const fixture = TestBed.createComponent(OwnScroller);
    await settleTable(fixture);
    const drawn = () => (fixture.nativeElement as HTMLElement).querySelectorAll('tr[data-part="table-row"]').length;
    expect(drawn()).toBeLessThan(300);
    window.dispatchEvent(new Event('beforeprint'));
    expect(drawn()).toBe(300);
    window.dispatchEvent(new Event('afterprint'));
    expect(drawn()).toBeLessThan(300);
  });

  it("the window follows the scroll of any scroller around it, not only the table's own area", async () => {
    const fixture = TestBed.createComponent(OwnScroller);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const body = el.querySelector('tbody') as HTMLElement;
    // jsdom lays nothing out: the rows stand 4,000 pixels above the screen's top, as a scroller would have moved them.
    vi.spyOn(body, 'getBoundingClientRect').mockReturnValue({ top: -4000, bottom: 8300 } as DOMRect);
    el.querySelector('[data-scroller]')!.dispatchEvent(new Event('scroll'));
    await settleTable(fixture);
    const names = [...el.querySelectorAll('tr[data-part="table-row"]')].map((row) => row.textContent?.trim());
    expect(names).toContain('Person 100');
    expect(names).not.toContain('Person 0');
  });

  it('the spacers span the columns there are now, one shown or hidden meanwhile', async () => {
    const fixture = TestBed.createComponent(OwnScroller);
    await settleTable(fixture);
    const span = () => (fixture.nativeElement as HTMLElement).querySelector('[data-part="virtual-spacer"] td')?.getAttribute('colspan');
    expect(span()).toBe('1');
    fixture.componentInstance.team.set(true);
    await settleTable(fixture);
    expect(span()).toBe('2');
  });

  it('a scroll area keeps the rows at its own scroll drawn while the page has scrolled it out of the window', async () => {
    const fixture = TestBed.createComponent(InArea);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const area = el.querySelector('[nasTableScroll]') as HTMLElement;
    // jsdom lays nothing out: a 400 pixel area above the window's top, its rows scrolled 4,000 pixels up inside it.
    vi.spyOn(area, 'getBoundingClientRect').mockReturnValue({ top: -1500, bottom: -1100, height: 400 } as DOMRect);
    vi.spyOn(el.querySelector('tbody') as HTMLElement, 'getBoundingClientRect').mockReturnValue({ top: -5500 } as DOMRect);
    area.dispatchEvent(new Event('scroll'));
    await settleTable(fixture);
    const names = [...el.querySelectorAll('tr[data-part="table-row"]')].map((row) => row.textContent?.trim());
    expect(names).toContain('Person 98');
    expect(names).not.toContain('Person 130');
  });

  it('the row a person is in stays drawn, in its own place, wherever the list is scrolled to, until they leave it', async () => {
    const layout = layOut();
    const fixture = TestBed.createComponent(Editing);
    document.body.append(fixture.nativeElement as HTMLElement);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const { source, requests } = fixture.componentInstance.made;
    const box = el.querySelector('[aria-label="Person 3"]') as HTMLInputElement;
    const row = box.closest('tr') as HTMLElement;
    const topOf = (name: string) => el.querySelector(`[aria-label="${name}"]`)!.closest('tr')!.getBoundingClientRect().top;
    box.focus();
    for (const top of [8000, 11000, 4000]) {
      await layout.scrollTo(fixture, top);
      expect([box.isConnected, document.activeElement === box], `scrolled to ${top}`).toEqual([true, true]);
      expect([topOf('Person 3'), topOf(`Person ${top / 40 + 1}`)], 'each row where the list has it').toEqual([120 - top, 40]);
      expect(standing(el), 'the list as tall as its rows').toBe(300 * 40);
    }
    expect(el.querySelectorAll('tr[data-part="table-row"]').length, 'a window, and that row').toBeLessThan(60);
    void source.refresh();
    expect([source.paused(), requests.length], 'they are still in it').toEqual([true, 1]);
    box.blur();
    await settleTable(fixture);
    expect([row.isConnected, source.paused(), requests.length], 'left: the row goes, and the refresh runs').toEqual([false, false, 2]);

    // Below the window as above it.
    const later = el.querySelector('[aria-label="Person 110"]') as HTMLInputElement;
    later.focus();
    await layout.scrollTo(fixture, 0);
    expect([document.activeElement === later, topOf('Person 110'), standing(el)]).toEqual([true, 4400, 12_000]);
    await layout.scrollTo(fixture, 4400);
    expect([(later.closest('tr') as HTMLElement).style.transform, topOf('Person 110')], 'back in the window').toEqual(['', 0]);
    fixture.destroy();
  });

  it("an open row's children count in its height, so the rows after it stay in place as it leaves the screen", async () => {
    const layout = layOut();
    const fixture = TestBed.createComponent(OpenRow);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    await fixture.componentInstance.source.loadChildren('p0');
    await settleTable(fixture);
    for (let top = 0; top <= 6000; top += 600) await layout.scrollTo(fixture, top);
    expect(el.textContent, 'the open row is off the screen').not.toContain('Person 900');
    expect(placeOf(el, 'Person 150'), 'under 150 rows and three children').toBe(153 * 40 - 6000);
  });

  it('a tree in virtual rows draws the window with its open children, each row where the whole tree has it', async () => {
    const layout = layOut();
    const fixture = TestBed.createComponent(TreeInWindow);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const names = () => [...el.querySelectorAll('tr[data-part="table-row"]')].map((row) => row.textContent?.trim());
    fixture.componentInstance.tree.toggle('p1');
    await settleTable(fixture);
    expect(names().slice(0, 6)).toEqual(['Person 0', 'Person 1', 'Person 900', 'Person 901', 'Person 902', 'Person 2']);
    for (let top = 0; top <= 6000; top += 600) await layout.scrollTo(fixture, top);
    expect([names().length < 60, names().includes('Person 1'), placeOf(el, 'Person 150')]).toEqual([true, false, 153 * 40 - 6000]);
    await layout.scrollTo(fixture, 0);
    expect(names().slice(0, 3), 'still open').toEqual(['Person 0', 'Person 1', 'Person 900']);
  });

  it('drawing every row inside virtual rows is refused in development, naming what to draw', async () => {
    layOut();
    const errors: unknown[] = [];
    TestBed.configureTestingModule({
      rethrowApplicationErrors: false,
      providers: [{ provide: ErrorHandler, useValue: { handleError: (error: unknown) => errors.push(error) } }],
    });
    const fixture = TestBed.createComponent(TreeInWindow);
    fixture.componentInstance.whole.set(true);
    await settleTable(fixture);
    expect(errors.map(String).join()).toContain('tree.rowsOf(shown.rows())');
  });

  it("a details row under its row's own key is the row's: no error, and its height counts in the row's", async () => {
    const layout = layOut();
    const errors: unknown[] = [];
    TestBed.configureTestingModule({
      rethrowApplicationErrors: false,
      providers: [{ provide: ErrorHandler, useValue: { handleError: (error: unknown) => errors.push(error) } }],
    });
    const fixture = TestBed.createComponent(Details);
    await settleTable(fixture);
    for (let top = 0; top <= 6000; top += 600) await layout.scrollTo(fixture, top);
    expect(errors).toEqual([]);
    expect(placeOf(fixture.nativeElement as HTMLElement, 'Person 75')).toBe(75 * 80 - 6000);
  });

  it('a row opened deep in a list, past rows never drawn, stays where it is on the screen', async () => {
    const layout = layOut();
    const fixture = TestBed.createComponent(OpenRow);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    await layout.scrollTo(fixture, 6000);
    const before = placeOf(el, 'Person 155');
    await fixture.componentInstance.source.loadChildren('p155');
    await settleTable(fixture);
    expect(el.textContent, 'open').toContain('Person 900');
    expect(placeOf(el, 'Person 155')).toBe(before);
  });
});

/** A list of 5,000 people in blocks mode. Its first page lands at once; the test answers every other one by hand. */
@Component({
  imports: [NasTable, NasTableRow, NasVirtualRows],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table [nasTable]="source">
      <thead>
        <tr>
          <th>Name</th>
        </tr>
      </thead>
      <tbody [nasVirtualRows]="source" #shown="nasVirtualRows">
        @for (row of shown.rows(); track row.id) {
          <tr [nasTableRow]="row.id">
            <td>{{ row.name }}</td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
class InBlocks {
  readonly asked: { readonly start: number; readonly answer: () => void }[] = [];
  readonly source = tableSource<TestPerson>({
    key: (row) => row.id,
    pageSize: 50,
    mode: 'blocks',
    loadDelay: 0,
    load: ({ start, count }) => {
      const page = { rows: testPeople(Math.min(count, 5000 - start), start), total: 5000 };
      return start === 0 ? Promise.resolve(page) : new Promise((done) => this.asked.push({ start, answer: () => done(page) }));
    },
  });
}

/** 3,000 people under their three teams, the headings and the rows drawn by one loop. */
@Component({
  imports: [NasTable, NasTableRow, NasVirtualRows],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table [nasTable]="source">
      <thead>
        <tr>
          <th>Name</th>
        </tr>
      </thead>
      <tbody [nasVirtualRows]="groups" #shown="nasVirtualRows">
        @for (item of shown.rows(); track item.key) {
          <tr [nasTableRow]="item.key">
            <td>{{ item.kind === 'group' ? item.label + ' (' + item.count + ')' : item.row?.name }}</td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
class Grouped {
  readonly source = memorySource(testPeople(3000), { pageSize: 3000 }).source;
  readonly groups = groupRows(() => this.source.rows(), { by: (row) => [row.team], key: (row) => row.id });
}

describe('virtual rows, over a list in blocks mode and over grouped rows', () => {
  afterEach(() => vi.restoreAllMocks());

  const rowsOf = (el: HTMLElement): HTMLElement[] => [...el.querySelectorAll<HTMLElement>('tr[data-part="table-row"]')];
  const wordsOf = (el: HTMLElement): (string | undefined)[] => rowsOf(el).map((row) => row.textContent?.trim());

  it('a place whose row is not on hand is drawn as a row that waits, and its row takes its place when its page lands', async () => {
    const layout = layOut();
    const fixture = TestBed.createComponent(InBlocks);
    const host = fixture.componentInstance;
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const waiting = (): number => el.querySelectorAll('tr[data-part="virtual-placeholder"]').length;
    expect(el.querySelector('table')?.getAttribute('aria-rowcount'), 'the whole list, from its first answer').toBe('5001');
    expect(wordsOf(el)[0]).toBe('Person 0');
    expect(waiting()).toBe(0);
    expect(standing(el), 'as tall as the whole list').toBe(5000 * 40);
    expect(host.asked, 'at rest on the first page, nothing more is read').toEqual([]);

    // Half way down the list, where no page has been read.
    await layout.scrollTo(fixture, 2500 * 40);
    expect(wordsOf(el)).toEqual([]);
    expect(waiting()).toBeGreaterThan(10);
    expect(el.querySelectorAll('tr[data-part="virtual-placeholder"][aria-hidden="true"]').length).toBe(waiting());
    expect(
      host.asked.map((page) => page.start),
      'the two pages under the rows near the screen',
    ).toEqual([2450, 2500]);
    expect(standing(el)).toBe(5000 * 40);

    host.asked[1]!.answer();
    await settleTable(fixture);
    expect(wordsOf(el)[0]).toBe('Person 2500');
    expect(waiting(), 'the ten places before it still wait for their page').toBe(10);
    host.asked[0]!.answer();
    await settleTable(fixture);
    expect(wordsOf(el)[0]).toBe('Person 2490');
    expect(waiting()).toBe(0);
    expect(rowsOf(el)[0]!.getAttribute('aria-rowindex'), 'its place in the whole list, after the header').toBe('2492');
    expect(standing(el)).toBe(5000 * 40);
    expect(host.asked.length, 'and nothing was asked twice').toBe(2);
  });

  it('in a list of more than a hundred thousand rows put in another order, a measured row has its height again once it is drawn', async () => {
    // One row is 100 pixels tall, every other 40.
    const layout = layOut((row) => (row.textContent?.trim() === 'Person 99999' ? 100 : undefined));
    const fixture = TestBed.createComponent(VeryLong);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const { source, count } = fixture.componentInstance;
    expect(standing(el), 'every row at 40 pixels, the tall one not drawn yet').toBe(count * 40);
    await layout.scrollTo(fixture, 99_999 * 40);
    expect(standing(el), 'drawn and measured').toBe(count * 40 + 60);

    // By its key, the tall row is the first of the list sorted the other way, far from where it was measured.
    await source.setSort('id', { dir: 'desc' });
    await layout.scrollTo(fixture, 0);
    expect(rowsOf(el)[0]!.textContent?.trim()).toBe('Person 99999');

    // Scrolled on, the tall row is drawn no more: the space above the rows that are stands for all of its height.
    await layout.scrollTo(fixture, 3000 * 40);
    expect(wordsOf(el)).not.toContain('Person 99999');
    expect(standing(el), 'its height is known again').toBe(count * 40 + 60);
  });

  it('bound to grouped rows, the window is of the headings and the rows together, each at its place among them all', async () => {
    const layout = layOut();
    const fixture = TestBed.createComponent(Grouped);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const count = (): string | null | undefined => el.querySelector('table')?.getAttribute('aria-rowcount');
    expect(wordsOf(el).slice(0, 3)).toEqual(['North (1000)', 'Person 0', 'Person 3']);
    expect(el.querySelectorAll('tr').length).toBeLessThan(200);
    expect(count(), 'three headings, 3,000 rows and the header').toBe('3004');
    expect(standing(el)).toBe(3003 * 40);

    // The second group's heading stands after the first group's heading and its thousand rows.
    await layout.scrollTo(fixture, 1001 * 40);
    const heading = rowsOf(el).find((row) => row.textContent?.trim() === 'South (1000)')!;
    expect(heading.getAttribute('aria-rowindex')).toBe('1003');
    expect(heading.getBoundingClientRect().top, 'at the top of the screen').toBe(0);
    expect(standing(el)).toBe(3003 * 40);

    // Closed, the first group is its heading alone, and everything after it moves up.
    fixture.componentInstance.groups.toggle('group:North');
    await layout.scrollTo(fixture, 0);
    expect(wordsOf(el).slice(0, 3)).toEqual(['North (1000)', 'South (1000)', 'Person 1']);
    expect(count()).toBe('2004');
    expect(standing(el)).toBe(2003 * 40);
  });
});
