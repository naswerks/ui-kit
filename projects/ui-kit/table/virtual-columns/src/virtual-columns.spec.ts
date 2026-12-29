import { ChangeDetectionStrategy, Component, ErrorHandler, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { columnsOf } from '@naswerks/ui-kit/table/columns';
import { NasColumnPin } from '@naswerks/ui-kit/table/pin';
import { NasColumnResize } from '@naswerks/ui-kit/table/resize';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasTable, tableSource, type NasTableAnswer } from '@naswerks/ui-kit/table/source';
import { NasTableState } from '@naswerks/ui-kit/table/state';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';
import { settleTable } from '../../../test-support/table';
import { NasColumnGap, NasVirtualColumn, NasVirtualColumns } from './virtual-columns';

interface Column {
  readonly key: string;
  readonly label: string;
  readonly width: number;
}

/** `count` columns, each 100 pixels wide: `c7` starts 700 pixels past the first one's start edge. */
const columnsOf100 = (count: number): Column[] =>
  Array.from({ length: count }, (_, at) => ({ key: `c${at}`, label: `Column ${at}`, width: 100 }));

/** A hundred columns in a scroller of the page's own, the first column pinned, a box to type in every cell. */
@Component({
  imports: [NasColumnGap, NasColumnPin, NasVirtualColumn, NasVirtualColumns],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div data-scroller [style.overflow-x]="'auto'">
      <table
        [nasVirtualColumns]="columns()"
        [nasVirtualColumnsOverscan]="overscan()"
        #cols="nasVirtualColumns"
        [style.direction]="direction()"
      >
        <thead>
          <tr>
            <th nasColumnPin [style.width.px]="160">Name</th>
            <th nasColumnGap="before"></th>
            @for (c of cols.columns(); track c.key) {
              <th [nasVirtualColumn]="c">{{ c.label }}</th>
            }
            <th nasColumnGap="after"></th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows; track row) {
            <tr>
              <td nasColumnPin>{{ row }}</td>
              <td nasColumnGap="before"></td>
              @for (c of cols.columns(); track c.key) {
                <td [nasVirtualColumn]="c"><input [attr.aria-label]="row + ' ' + c.key" /></td>
              }
              <td nasColumnGap="after"></td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
class Wide {
  readonly columns = signal(columnsOf100(100));
  readonly overscan = signal(200);
  readonly direction = signal<'ltr' | 'rtl'>('ltr');
  readonly rows = ['Row 0', 'Row 1', 'Row 2'];
}

/**
 * The same columns in the page itself: a first column that is not pinned, and an Actions column after the second gap, which the
 * page may hold at the end edge (`data-stuck`, as a sticky cell of its own would be).
 */
@Component({
  imports: [NasColumnGap, NasVirtualColumn, NasVirtualColumns],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table [nasVirtualColumns]="columns" #cols="nasVirtualColumns">
      <thead>
        <tr>
          <th [style.width.px]="160">Name</th>
          <th nasColumnGap="before"></th>
          @for (c of cols.columns(); track c.key) {
            <th [nasVirtualColumn]="c">{{ c.label }}</th>
          }
          <th nasColumnGap="after"></th>
          <th [style.width.px]="80" [attr.data-stuck]="stuck() ? '' : null">Actions</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Row 0</td>
          <td nasColumnGap="before"></td>
          @for (c of cols.columns(); track c.key) {
            <td [nasVirtualColumn]="c">{{ c.key }}</td>
          }
          <td nasColumnGap="after"></td>
          <td [attr.data-stuck]="stuck() ? '' : null">Open</td>
        </tr>
      </tbody>
    </table>
  `,
})
class InPage {
  readonly columns = columnsOf100(100);
  readonly stuck = signal(false);
}

type Reading = Readonly<Record<string, string>>;

/** 300 readings of 60 measures and a name. */
const READINGS: readonly Reading[] = Array.from({ length: 300 }, (_, r) => ({
  id: `r${r}`,
  name: `Reading ${r}`,
  ...Object.fromEntries(Array.from({ length: 60 }, (_, m) => [`measure${m}`, `${r}:${m}`])),
}));

/** Every table part together: a source, the kit's scroll area, a sticky header, virtual rows, a pinned column and the state rows. */
@Component({
  imports: [
    NasColumnGap,
    NasColumnPin,
    NasStickyHeader,
    NasTable,
    NasTableRow,
    NasTableScroll,
    NasTableState,
    NasVirtualColumn,
    NasVirtualColumns,
    NasVirtualRows,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // jsdom knows no class's rule: the area's own `overflow-auto` is written here as a style.
  template: `
    <div nasTableScroll [nasTableScrollFill]="false" [style.overflow-x]="'auto'">
      <table class="table" [nasTable]="source" [nasVirtualColumns]="columns" #cols="nasVirtualColumns">
        <thead nasStickyHeader>
          <tr>
            <th nasColumnPin [style.width.px]="160">Name</th>
            <th nasColumnGap="before"></th>
            @for (c of cols.columns(); track c.key) {
              <th [nasVirtualColumn]="c">{{ c.label }}</th>
            }
            <th nasColumnGap="after"></th>
          </tr>
        </thead>
        <tbody [nasVirtualRows]="source" #shown="nasVirtualRows">
          @for (row of shown.rows(); track row['id']) {
            <tr [nasTableRow]="row['id']">
              <td nasColumnPin>{{ row['name'] }}</td>
              <td nasColumnGap="before"></td>
              @for (c of cols.columns(); track c.key) {
                <td [nasVirtualColumn]="c">{{ row[c.key] }}</td>
              }
              <td nasColumnGap="after"></td>
            </tr>
          }
        </tbody>
        <tbody nasTableState></tbody>
      </table>
    </div>
  `,
})
class Together {
  /** Answers the one request the source makes, when the test says. */
  answer: (answer: NasTableAnswer<Reading>) => void = () => undefined;
  readonly source = tableSource<Reading>({
    key: (row) => row['id']!,
    pageSize: 300,
    load: () => new Promise((done) => (this.answer = done)),
  });
  readonly columns = columnsOf(READINGS.slice(0, 1), { skip: ['id', 'name'], min: 100, max: 100 });
}

/** Columns a person resizes: the page keeps each new width in its own signal. */
@Component({
  imports: [NasColumnGap, NasColumnResize, NasVirtualColumn, NasVirtualColumns],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table [nasVirtualColumns]="columns()" #cols="nasVirtualColumns">
      <thead>
        <tr>
          <th nasColumnGap="before"></th>
          @for (c of cols.columns(); track c.key) {
            <th [nasVirtualColumn]="c" nasColumnResize [nasColumnResizeMin]="16" (resized)="resize(c.key, $event)">{{ c.label }}</th>
          }
          <th nasColumnGap="after"></th>
        </tr>
      </thead>
    </table>
  `,
})
class Resized {
  readonly columns = signal(columnsOf100(100));

  resize(key: string, width: number): void {
    this.columns.update((columns) => columns.map((column) => (column.key === key ? { ...column, width } : column)));
  }
}

/** A table in a box laid out apart from the page, as a dialog is, inside a narrow scroller. */
@Component({
  imports: [NasColumnGap, NasVirtualColumn, NasVirtualColumns],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div data-scroller [style.overflow-x]="'auto'">
      <div [style.position]="'fixed'">
        <table [nasVirtualColumns]="columns" #cols="nasVirtualColumns">
          <thead>
            <tr>
              <th nasColumnGap="before"></th>
              @for (c of cols.columns(); track c.key) {
                <th [nasVirtualColumn]="c">{{ c.label }}</th>
              }
              <th nasColumnGap="after"></th>
            </tr>
          </thead>
        </table>
      </div>
    </div>
  `,
})
class Apart {
  readonly columns = columnsOf100(100);
}

/** Three mistakes a page can make: every column looped, a row with no gaps, and a header with none. */
@Component({
  imports: [NasColumnGap, NasVirtualColumn, NasVirtualColumns],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table [nasVirtualColumns]="columns" #cols="nasVirtualColumns">
      <thead>
        <tr>
          @if (mistake() !== 'header') {
            <th nasColumnGap="before"></th>
          }
          @for (c of mistake() === 'whole' ? columns : cols.columns(); track c.key) {
            <th [nasVirtualColumn]="c">{{ c.label }}</th>
          }
          @if (mistake() !== 'header') {
            <th nasColumnGap="after"></th>
          }
        </tr>
      </thead>
      <tbody>
        <tr>
          @if (mistake() !== 'row') {
            <td nasColumnGap="before"></td>
          }
          @for (c of mistake() === 'whole' ? columns : cols.columns(); track c.key) {
            <td [nasVirtualColumn]="c">{{ c.key }}</td>
          }
          @if (mistake() !== 'row') {
            <td nasColumnGap="after"></td>
          }
        </tr>
      </tbody>
    </table>
  `,
})
class Mistaken {
  readonly mistake = signal<'none' | 'whole' | 'row' | 'header'>('none');
  readonly columns = columnsOf100(100);
}

/** A gap cell in a table with no virtual columns. */
@Component({
  imports: [NasColumnGap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table>
      <thead>
        <tr>
          <th nasColumnGap="before"></th>
        </tr>
      </thead>
    </table>
  `,
})
class NoTable {}

/**
 * jsdom lays nothing out. Here a scroller (`[data-scroller]`, the kit's scroll area) is `wide` pixels across from the window's
 * start edge, a column is as wide as its cell in the first header row says, the cells of a row stand side by side from the table's
 * start edge, a pinned cell stays where the scroller starts and a stuck one where it ends, a moved cell stands where its transform
 * puts it, and the table is scrolled across by `scrolled` pixels. Right to left, all of it is mirrored.
 */
function layOut(wide = 1000): {
  scrollTo: (fixture: ComponentFixture<unknown>, across: number) => Promise<void>;
  resize: (to: number) => void;
} {
  let scrolled = 0;
  const box = (start: number, width: number): DOMRect =>
    ({ left: start, right: start + width, width, top: 0, bottom: 0, height: 0 }) as DOMRect;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.matches('[data-scroller], [data-part="table-scroll"]')) return box(0, wide);
    const table = this.closest('table');
    if (!table) return box(0, 0);
    const widths = [...(table.tHead?.rows[0]?.cells ?? [])].map((cell) => parseFloat(cell.style.width) || 0);
    const sum = (count: number): number => widths.slice(0, count).reduce((total, width) => total + width, 0);
    const rtl = table.style.direction === 'rtl';
    const screen = table.closest('[data-scroller], [data-part="table-scroll"]') ? wide : window.innerWidth;
    // Where the table's start edge is on the screen.
    const edge = rtl ? screen + scrolled : -scrolled;
    if (this === table) return rtl ? box(edge - sum(widths.length), sum(widths.length)) : box(edge, sum(widths.length));
    if (!this.matches('th, td')) return box(0, 0);
    const at = [...this.parentElement!.children].indexOf(this);
    const width = widths[at] ?? 0;
    const moved = parseFloat(/translateX\((-?[\d.]+)px\)/.exec((this as HTMLElement).style.transform)?.[1] ?? '0');
    const pinned = this.hasAttribute('data-pinned');
    const stuck = this.hasAttribute('data-stuck');
    if (rtl) {
      const end = pinned ? Math.min(edge - sum(at), screen - sum(at)) : stuck ? Math.max(edge - sum(at), width) : edge - sum(at);
      return box(end - width + moved, width);
    }
    const start = pinned ? Math.max(edge + sum(at), sum(at)) : stuck ? Math.min(edge + sum(at), screen - width) : edge + sum(at);
    return box(start + moved, width);
  });
  return {
    scrollTo: async (fixture, across) => {
      scrolled = across;
      (fixture.nativeElement as HTMLElement).dispatchEvent(new Event('scroll'));
      await settleTable(fixture);
    },
    resize: (to) => {
      wide = to;
    },
  };
}

const headOf = (el: HTMLElement): HTMLTableCellElement[] => [...el.querySelector('thead tr')!.children] as HTMLTableCellElement[];
/** The keys of the columns drawn, as the header's words. */
const drawnIn = (el: HTMLElement): string[] =>
  headOf(el)
    .filter((cell) => cell.matches('[aria-colindex]') && /^Column \d+$/.test(cell.textContent!.trim()))
    .map((cell) => `c${cell.textContent!.trim().slice('Column '.length)}`);
const gapsOf = (row: Element): string[] => [...row.querySelectorAll<HTMLElement>('[data-part="column-gap"]')].map((gap) => gap.style.width);
/** The widths of the header's gaps and drawn columns together: what the table is as wide as, less the cells outside the window. */
const spanOf = (el: HTMLElement): number =>
  headOf(el)
    .filter((cell) => cell.matches('[data-part="column-gap"], [aria-colindex]') && !/^(Name|Actions)$/.test(cell.textContent!.trim()))
    .reduce((sum, cell) => sum + parseFloat(cell.style.width), 0);
/** How far a cell's start edge stands past the start edge of the first column. */
function placeOf(el: HTMLElement, cell: Element): number {
  const first = el.querySelector('thead [data-part="column-gap"]')!.getBoundingClientRect();
  const own = cell.getBoundingClientRect();
  return el.querySelector('table')!.style.direction === 'rtl' ? first.right - own.right : own.left - first.left;
}
const range = (from: number, to: number): string[] => Array.from({ length: to - from + 1 }, (_, at) => `c${from + at}`);

/** A stand-in for `ResizeObserver` that calls back when a test says an element changed its size. */
class Watching {
  static readonly live = new Set<Watching>();
  private readonly targets = new Set<Element>();
  constructor(private readonly callback: () => void) {
    Watching.live.add(this);
  }
  observe(target: Element): void {
    this.targets.add(target);
  }
  unobserve(target: Element): void {
    this.targets.delete(target);
  }
  disconnect(): void {
    this.targets.clear();
    Watching.live.delete(this);
  }
  static resized(target: Element): void {
    for (const each of Watching.live) if (each.targets.has(target)) each.callback();
  }
}

/** Puts `observer` on `window` as `ResizeObserver`, or takes it away, and returns what puts the window back. */
function withResizeObserver(observer: unknown): () => void {
  const own = Object.getOwnPropertyDescriptor(window, 'ResizeObserver');
  if (observer === undefined) delete (window as { ResizeObserver?: unknown }).ResizeObserver;
  else Object.defineProperty(window, 'ResizeObserver', { configurable: true, writable: true, value: observer });
  return () => {
    if (own) Object.defineProperty(window, 'ResizeObserver', own);
    else delete (window as { ResizeObserver?: unknown }).ResizeObserver;
  };
}

/** Collects what the application's error handler is given, where a test expects an error. */
function collectErrors(): unknown[] {
  const errors: unknown[] = [];
  TestBed.configureTestingModule({
    rethrowApplicationErrors: false,
    providers: [{ provide: ErrorHandler, useValue: { handleError: (error: unknown) => errors.push(error) } }],
  });
  return errors;
}

describe('virtual columns', () => {
  let restore: () => void = () => undefined;
  afterEach(() => {
    restore();
    restore = () => undefined;
    vi.restoreAllMocks();
  });

  it('with 100 columns, only those near the screen are drawn, in the header and in every row, between two gaps as wide as the rest', async () => {
    layOut();
    const fixture = TestBed.createComponent(Wide);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const table = el.querySelector('table')!;
    expect(drawnIn(el), 'the 840 pixels beside the pinned column, and 200 more').toEqual(range(0, 10));
    expect(gapsOf(el.querySelector('thead tr')!)).toEqual(['0px', '8900px']);
    expect([table.style.width, table.classList.contains('table-fixed')], 'as wide as every column, each at its own width').toEqual([
      '10000px',
      true,
    ]);
    expect(headOf(el)[2]!.style.width, "a header cell takes its column's width").toBe('100px');
    for (const row of el.querySelectorAll('tbody tr')) {
      expect(row.children.length, 'a row draws what the header draws').toBe(headOf(el).length);
      expect([...row.querySelectorAll('input')].map((box) => box.getAttribute('aria-label')!.split(' ').at(-1))).toEqual(range(0, 10));
    }
  });

  it('a screen reader is told how many columns there are and where each drawn cell is among them; the gaps are hidden from it', async () => {
    const layout = layOut();
    const fixture = TestBed.createComponent(Wide);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    await layout.scrollTo(fixture, 5000);
    expect(el.querySelector('table')!.getAttribute('aria-colcount'), 'the pinned column and the hundred').toBe('101');
    for (const row of el.querySelectorAll('tr')) {
      const cells = [...row.children];
      expect(
        cells.map((cell) => cell.getAttribute('aria-colindex')),
        'the pinned cell first, then each drawn column at its place in the list',
      ).toEqual(['1', null, ...range(48, 60).map((key) => String(Number(key.slice(1)) + 2)), null]);
      expect(cells.map((cell) => cell.getAttribute('aria-hidden'))).toEqual([null, 'true', ...range(48, 60).map(() => null), 'true']);
    }
  });

  it("the table's width and each column's place stay as they are while the window moves, to the far end and back", async () => {
    const layout = layOut();
    const fixture = TestBed.createComponent(Wide);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const seen: Record<number, string[]> = {};
    for (const across of [0, 5000, 9160, 3333, 0]) {
      await layout.scrollTo(fixture, across);
      seen[across] = drawnIn(el);
      expect([spanOf(el), el.querySelector('table')!.style.width], `scrolled to ${across}`).toEqual([10_000, '10000px']);
      for (const cell of el.querySelectorAll('tr > [aria-colindex]:not([data-pinned])')) {
        expect(placeOf(el, cell), `scrolled to ${across}, column ${cell.getAttribute('aria-colindex')}`).toBe(
          (Number(cell.getAttribute('aria-colindex')) - 2) * 100,
        );
      }
    }
    expect(seen).toEqual({ 0: range(0, 10), 5000: range(48, 60), 9160: range(89, 99), 3333: range(31, 43) });
  });

  it("the window follows the scroll of a scroller of the page's own, and is as wide as that scroller, not as the window", async () => {
    const layout = layOut(600);
    const fixture = TestBed.createComponent(Wide);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(window.innerWidth, 'the subject is real: the window is wider than the scroller').toBeGreaterThan(600);
    expect(drawnIn(el), '440 pixels beside the pinned column, and 200 more').toEqual(range(0, 6));
    await layout.scrollTo(fixture, 2000);
    expect(drawnIn(el)).toEqual(range(18, 26));
  });

  it('with no scroller around it the window follows the page; a first column that is not pinned scrolls away with the rest', async () => {
    const layout = layOut();
    const fixture = TestBed.createComponent(InPage);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(window.innerWidth).toBe(1024);
    expect(drawnIn(el), 'the 864 pixels of the window beside the first column, and 200 more').toEqual(range(0, 10));
    await layout.scrollTo(fixture, 5000);
    expect(drawnIn(el), 'from 200 pixels before the window, which the first column has left').toEqual(range(46, 60));
    expect(headOf(el)[0]!.textContent, 'a cell before the first gap is always drawn').toBe('Name');
  });

  it('cells after the second gap are always drawn, and counted after every column of the list', async () => {
    const layout = layOut();
    const fixture = TestBed.createComponent(InPage);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const last = (): (string | null)[] => [...el.querySelectorAll('tr')].map((row) => row.lastElementChild!.getAttribute('aria-colindex'));
    expect([el.querySelector('table')!.getAttribute('aria-colcount'), last()]).toEqual(['102', ['102', '102']]);
    await layout.scrollTo(fixture, 9216);
    expect(drawnIn(el), 'the far end: the last columns, up to the Actions column').toEqual(range(88, 99));
    expect([headOf(el).at(-1)!.textContent, el.querySelector('tbody tr')!.lastElementChild!.textContent, last()]).toEqual([
      'Actions',
      'Open',
      ['102', '102'],
    ]);
  });

  it('a column the page holds at the end edge takes its width from the screen too', async () => {
    const layout = layOut();
    const fixture = TestBed.createComponent(InPage);
    fixture.componentInstance.stuck.set(true);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(drawnIn(el), 'the 784 pixels between the first column and the held one, and 200 more').toEqual(range(0, 9));
    await layout.scrollTo(fixture, 5000);
    expect(drawnIn(el), 'one column fewer than with that column scrolled away').toEqual(range(46, 59));
  });

  it('right to left, the window is the columns the screen shows, counted from the right edge', async () => {
    const layout = layOut();
    const fixture = TestBed.createComponent(Wide);
    fixture.componentInstance.direction.set('rtl');
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const pinned = el.querySelector('th[data-pinned]')!;
    expect(pinned.getBoundingClientRect().right, 'the subject is real: the first column stands at the right edge').toBe(1000);
    expect(drawnIn(el)).toEqual(range(0, 10));
    for (const [across, drawn] of [
      [5000, range(48, 60)],
      [9160, range(89, 99)],
    ] as const) {
      await layout.scrollTo(fixture, across);
      expect(drawnIn(el), `scrolled ${across} to the left`).toEqual(drawn);
      expect(spanOf(el)).toBe(10_000);
      const first = el.querySelector('th[aria-colindex]:not([data-pinned])')!;
      expect(placeOf(el, first), 'each column where the whole list has it').toBe((Number(first.getAttribute('aria-colindex')) - 2) * 100);
    }
  });

  it('print finds every column drawn, with no turn of the page between, and the window is back after it', async () => {
    layOut();
    const fixture = TestBed.createComponent(Wide);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(drawnIn(el)).toHaveLength(11);
    window.dispatchEvent(new Event('beforeprint'));
    expect(drawnIn(el)).toEqual(range(0, 99));
    expect([gapsOf(el.querySelector('thead tr')!), el.querySelectorAll('tbody tr:first-child input').length]).toEqual([
      ['0px', '0px'],
      100,
    ]);
    window.dispatchEvent(new Event('afterprint'));
    expect(drawnIn(el)).toHaveLength(11);
  });

  it('the column a person is in stays drawn, in its own place, wherever the table is scrolled to, until they leave it', async () => {
    const layout = layOut();
    const fixture = TestBed.createComponent(Wide);
    document.body.append(fixture.nativeElement as HTMLElement);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const box = el.querySelector('[aria-label="Row 1 c3"]') as HTMLInputElement;
    box.focus();
    for (const [across, drawn] of [
      [5000, range(48, 60)],
      [9160, range(89, 99)],
      [2000, range(18, 30)],
    ] as const) {
      await layout.scrollTo(fixture, across);
      expect([box.isConnected, document.activeElement === box], `scrolled to ${across}`).toEqual([true, true]);
      expect(drawnIn(el), 'that column, then the window: no column between them').toEqual(['c3', ...drawn]);
      expect(
        [placeOf(el, box.closest('td')!), placeOf(el, headOf(el)[2]!)],
        'its cell and its header cell where the list has them',
      ).toEqual([300, 300]);
      expect(placeOf(el, headOf(el)[3]!), 'and the window where it was').toBe(Number(drawn[0]!.slice(1)) * 100);
      expect(spanOf(el), 'the table as wide as its columns').toBe(10_000);
    }
    box.blur();
    await settleTable(fixture);
    expect([box.isConnected, drawnIn(el)], 'left: the column goes').toEqual([false, range(18, 30)]);

    // After the window as before it.
    await layout.scrollTo(fixture, 9160);
    const later = el.querySelector('[aria-label="Row 2 c95"]') as HTMLInputElement;
    later.focus();
    await layout.scrollTo(fixture, 0);
    expect([document.activeElement === later, drawnIn(el)]).toEqual([true, [...range(0, 10), 'c95']]);
    expect([placeOf(el, later.closest('td')!), spanOf(el)]).toEqual([9500, 10_000]);
    await layout.scrollTo(fixture, 9160);
    expect(
      [document.activeElement === later, (later.closest('td') as HTMLElement).style.transform, placeOf(el, later.closest('td')!)],
      'back in the window',
    ).toEqual([true, '', 9500]);
    fixture.destroy();
  });

  it('the column a person is in keeps focus when one scroll takes the window from one side of it to the other', async () => {
    const layout = layOut();
    const fixture = TestBed.createComponent(Wide);
    document.body.append(fixture.nativeElement as HTMLElement);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    await layout.scrollTo(fixture, 4500);
    const box = el.querySelector('[aria-label="Row 1 c50"]') as HTMLInputElement;
    box.focus();
    await layout.scrollTo(fixture, 0);
    expect([document.activeElement === box, drawnIn(el)], 'after the window').toEqual([true, [...range(0, 10), 'c50']]);
    await layout.scrollTo(fixture, 8000);
    expect([document.activeElement === box, drawnIn(el)], 'before the window').toEqual([true, ['c50', ...range(78, 90)]]);
    expect([placeOf(el, box.closest('td')!), spanOf(el)]).toEqual([5000, 10_000]);
    fixture.destroy();
  });

  it('right to left, the column a person is in is moved to its own place toward the right', async () => {
    const layout = layOut();
    const fixture = TestBed.createComponent(Wide);
    fixture.componentInstance.direction.set('rtl');
    document.body.append(fixture.nativeElement as HTMLElement);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const box = el.querySelector('[aria-label="Row 0 c3"]') as HTMLInputElement;
    box.focus();
    await layout.scrollTo(fixture, 5000);
    const cell = box.closest('td') as HTMLElement;
    expect([document.activeElement === box, cell.style.transform, placeOf(el, cell)]).toEqual([true, 'translateX(4400px)', 300]);
    fixture.destroy();
  });

  it("a column resized takes the width the page keeps for it, and the table's width and the window follow", async () => {
    layOut();
    const fixture = TestBed.createComponent(Resized);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const cell = headOf(el)[1]!;
    expect([cell.style.width, el.querySelector('table')!.style.width, drawnIn(el)]).toEqual(['100px', '10000px', range(0, 12)]);
    // jsdom lays nothing out, so the cell reads no width: one step of an arrow key takes it to 16 pixels, the least this page allows.
    cell.querySelector('[data-part="column-resize-handle"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await settleTable(fixture);
    expect(fixture.componentInstance.columns()[0]!.width, 'the page kept the new width').toBe(16);
    expect([cell.style.width, el.querySelector('table')!.style.width, spanOf(el)]).toEqual(['16px', '9916px', 9916]);
    expect(drawnIn(el), 'the window reaches one column further').toEqual(range(0, 13));
    expect(placeOf(el, headOf(el)[2]!), 'the next column starts where the narrower one ends').toBe(16);
  });

  it("a width a drag is setting stays as the drag leaves it while the page's own width for the column has not changed", async () => {
    const layout = layOut();
    const fixture = TestBed.createComponent(Resized);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const cell = headOf(el)[1]!;
    cell.style.width = '77px';
    await layout.scrollTo(fixture, 30);
    fixture.componentInstance.columns.update((columns) => [...columns]);
    await settleTable(fixture);
    expect(cell.style.width, 'a render in the middle of a drag wrote no width').toBe('77px');
  });

  it('together with a source, the scroll area, a sticky header, virtual rows, a pinned column and the state rows', async () => {
    const layout = layOut(800);
    const fixture = TestBed.createComponent(Together);
    for (let i = 0; i < 3; i += 1) {
      fixture.detectChanges();
      await new Promise<void>((done) => setTimeout(done, 0));
    }
    const el = fixture.nativeElement as HTMLElement;
    const table = el.querySelector('table')!;
    const drawn = (): number => headOf(el).length;
    expect(fixture.componentInstance.columns, 'what `columnsOf` returns is what it takes').toHaveLength(60);
    expect(drawn(), 'the pinned column, two gaps and the 640 pixels beside it with 200 more').toBe(1 + 2 + 9);
    const placeholder = el.querySelector('[data-part="table-placeholder"]')!;
    expect(placeholder.children.length, 'while it loads, a placeholder cell under each header cell').toBe(drawn());

    fixture.componentInstance.answer({ rows: READINGS, total: READINGS.length });
    await settleTable(fixture);
    const rows = [...el.querySelectorAll('tr[data-part="table-row"]')];
    expect(rows.length, 'a window of the rows').toBeGreaterThan(5);
    expect(rows.length).toBeLessThan(100);
    expect([table.getAttribute('aria-rowcount'), table.getAttribute('aria-colcount')]).toEqual(['301', '61']);
    expect(el.querySelector('[data-part="virtual-spacer"] td')!.getAttribute('colspan'), 'a spacer row spans what is drawn').toBe(
      String(drawn()),
    );
    expect(rows.every((row) => row.children.length === drawn())).toBe(true);
    await layout.scrollTo(fixture, 3000);
    expect(
      [...rows[2]!.children].map((cell) => cell.textContent),
      'each cell its own row and column',
    ).toEqual(['Reading 2', '', ...Array.from({ length: 11 }, (_, at) => `2:${28 + at}`), '']);
    expect(el.querySelector('thead')!.getAttribute('data-part')).toBe('sticky-header');
  });

  it('a scroller made wider draws the columns it then shows, with no scroll to say so', async () => {
    restore = withResizeObserver(Watching);
    const layout = layOut(600);
    const fixture = TestBed.createComponent(Wide);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(drawnIn(el)).toEqual(range(0, 6));
    layout.resize(1000);
    Watching.resized(el.querySelector('[data-scroller]')!);
    await settleTable(fixture);
    expect(drawnIn(el)).toEqual(range(0, 10));
    fixture.destroy();
    expect(Watching.live.size, 'nothing is watched once the table has gone').toBe(0);
  });

  it('where the browser has no ResizeObserver the window still follows the scroll', async () => {
    restore = withResizeObserver(undefined);
    const layout = layOut();
    const fixture = TestBed.createComponent(Wide);
    await settleTable(fixture);
    await layout.scrollTo(fixture, 5000);
    expect(drawnIn(fixture.nativeElement as HTMLElement)).toEqual(range(48, 60));
  });

  it('as a server draws it, with nothing measured: the columns of a usual screen between gaps as wide as the rest', () => {
    const fixture = TestBed.createComponent(Wide);
    // The page as it is drawn, before the browser's own turn after a render.
    fixture.changeDetectorRef.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(drawnIn(el), '1,280 pixels and 200 more').toEqual(range(0, 14));
    expect([gapsOf(el.querySelector('thead tr')!), el.querySelector('table')!.style.width, spanOf(el)]).toEqual([
      ['0px', '8500px'],
      '10000px',
      10_000,
    ]);
  });

  it('columns are drawn as far past the screen as the page says', async () => {
    layOut();
    const fixture = TestBed.createComponent(Wide);
    fixture.componentInstance.overscan.set(0);
    await settleTable(fixture);
    expect(drawnIn(fixture.nativeElement as HTMLElement), 'the 840 pixels beside the pinned column, and no more').toEqual(range(0, 8));
  });

  it('other columns given by the page are drawn in place of the first, a column that went with focus in it holding nothing', async () => {
    layOut();
    const fixture = TestBed.createComponent(Wide);
    document.body.append(fixture.nativeElement as HTMLElement);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const table = el.querySelector('table')!;
    (el.querySelector('[aria-label="Row 1 c3"]') as HTMLInputElement).focus();
    fixture.componentInstance.columns.set(columnsOf100(8).map((column) => ({ ...column, key: `k${column.key}` })));
    await settleTable(fixture);
    expect([headOf(el).length, table.style.width, table.getAttribute('aria-colcount'), gapsOf(el.querySelector('thead tr')!)]).toEqual([
      1 + 2 + 8,
      '800px',
      '9',
      ['0px', '0px'],
    ]);
    fixture.destroy();
  });

  it('a table in a box laid out apart from the page, as a dialog is, is not cut by a scroller around that box', async () => {
    layOut(300);
    const fixture = TestBed.createComponent(Apart);
    await settleTable(fixture);
    expect(drawnIn(fixture.nativeElement as HTMLElement), 'the window, 1,024 pixels, and 200 more').toEqual(range(0, 12));
  });

  it('every column looped instead of the window is refused in development, naming what to loop', async () => {
    layOut();
    const errors = collectErrors();
    const fixture = TestBed.createComponent(Mistaken);
    await settleTable(fixture);
    expect(errors, 'the subject is real: written right, nothing is refused').toEqual([]);
    fixture.componentInstance.mistake.set('whole');
    await settleTable(fixture);
    expect(errors.map(String).join()).toContain('Loop `columns()`');
  });

  for (const mistake of ['row', 'header'] as const) {
    it(`a ${mistake} with no gaps is refused in development, naming the two cells to write`, async () => {
      layOut();
      const errors = collectErrors();
      const fixture = TestBed.createComponent(Mistaken);
      fixture.componentInstance.mistake.set(mistake);
      await settleTable(fixture);
      expect(errors.map(String).join()).toContain('<th nasColumnGap="before"></th>');
    });
  }

  it('a gap cell in a table with no virtual columns says what its table lacks', () => {
    expect(() => TestBed.createComponent(NoTable)).toThrowError(/nasColumnGap: the table of this cell has no `\[nasVirtualColumns\]`/);
  });
});
