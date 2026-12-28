import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasGrow } from './grow';

@Component({
  imports: [NasGrow],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<textarea
    [nasGrow]="most()"
    [rows]="rows()"
    [style.font-size.px]="16"
    [style.line-height.px]="20"
    [style.padding.px]="0"
    [style.border-width.px]="0"
    [style.min-height.px]="least()"
    [value]="text()"
  ></textarea>`,
})
class Host {
  readonly text = signal('');
  readonly most = signal(4);
  readonly rows = signal(1);
  readonly least = signal<number | null>(null);
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

describe("textarea[nasGrow] — the browser's own sizing", () => {
  afterEach(() => vi.restoreAllMocks());

  async function render(rows: number, least: number | null = null) {
    vi.spyOn(window.CSS, 'supports').mockReturnValue(true);
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.rows.set(rows);
    fixture.componentInstance.least.set(least);
    await settle(fixture);
    return { fixture, area: (fixture.nativeElement as HTMLElement).querySelector('textarea')! };
  }

  it('the rows a host sets are its least height, which the browser leaves out as it sizes to the content', async () => {
    const { fixture, area } = await render(3);
    expect(area.style.minBlockSize, 'three rows of 20 px').toBe('60px');
    fixture.componentInstance.rows.set(6);
    await settle(fixture);
    expect([area.style.minBlockSize, area.style.maxBlockSize], 'past the most rows too').toEqual(['120px', '120px']);
  });

  it("the page's own least height stays where it is the taller", async () => {
    const { area } = await render(2, 80);
    expect(area.style.minBlockSize).toBe('');
  });

  it('a changed number of rows moves the maximum', async () => {
    const { fixture, area } = await render(1);
    expect(area.style.maxBlockSize).toBe('80px');
    fixture.componentInstance.most.set(10);
    await settle(fixture);
    expect(area.style.maxBlockSize).toBe('200px');
  });

  it('sized to its content by the browser, to a maximum of its rows', async () => {
    vi.spyOn(window.CSS, 'supports').mockReturnValue(true);
    const fixture = TestBed.createComponent(Host);
    await settle(fixture);
    const area = (fixture.nativeElement as HTMLElement).querySelector('textarea')!;
    expect(area.style.getPropertyValue('field-sizing')).toBe('content');
    expect(area.style.maxBlockSize, 'four rows of 20 px').toBe('80px');
    expect(area.style.height, 'the browser sizes it: nothing measured').toBe('');
  });
});

/**
 * Where the browser cannot size a field to its content, the text area measures itself: as tall as its text, up to the most rows,
 * then a scroll. The browser lane walks both ways in Chromium.
 */
describe('textarea[nasGrow] — the measured way', () => {
  let scrollHeight = 20;
  beforeEach(() => {
    scrollHeight = 20;
    vi.spyOn(window.CSS, 'supports').mockReturnValue(false);
    vi.spyOn(HTMLTextAreaElement.prototype, 'scrollHeight', 'get').mockImplementation(() => scrollHeight);
  });
  afterEach(() => vi.restoreAllMocks());

  it('as tall as its text while under the most rows; no scroll', async () => {
    const fixture = TestBed.createComponent(Host);
    await settle(fixture);
    const area = (fixture.nativeElement as HTMLElement).querySelector('textarea')!;
    scrollHeight = 60;
    area.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(area.style.height).toBe('60px');
    expect(area.style.overflowY).toBe('hidden');
    expect(area.style.maxBlockSize, 'four rows of 20 px').toBe('80px');
  });

  it('at its most rows it stops growing and scrolls', async () => {
    const fixture = TestBed.createComponent(Host);
    await settle(fixture);
    const area = (fixture.nativeElement as HTMLElement).querySelector('textarea')!;
    scrollHeight = 400;
    area.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(area.style.height).toBe('80px');
    expect(area.style.overflowY).toBe('auto');
  });

  it('a value the page sets fits too, with no input event', async () => {
    const fixture = TestBed.createComponent(Host);
    await settle(fixture);
    const area = (fixture.nativeElement as HTMLElement).querySelector('textarea')!;
    scrollHeight = 40;
    fixture.componentInstance.text.set('two\nlines');
    await settle(fixture);
    expect(area.style.height).toBe('40px');
  });
});
