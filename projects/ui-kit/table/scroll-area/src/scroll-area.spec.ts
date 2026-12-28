import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasTable } from '@naswerks/ui-kit/table/source';
import { memorySource, settleTable, testPeople } from '../../../test-support/table';
import { NasStickyHeader, NasTableScroll } from './scroll-area';

const kept = memorySource(testPeople(40), { pageSize: 40 });

@Component({
  imports: [NasTable, NasTableScroll, NasStickyHeader],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (shown()) {
      <div nasTableScroll [nasTableScrollFill]="false" class="h-40">
        <table class="table" [nasTable]="source">
          <thead nasStickyHeader>
            <tr>
              <th>Name</th>
            </tr>
          </thead>
          <tbody>
            @for (row of source.rows(); track row.id) {
              <tr>
                <td>{{ row.name }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
class Host {
  readonly source = kept.source;
  readonly shown = signal(true);
}

describe('scroll area', () => {
  it('keeps its scroll in the source as it is destroyed, and puts it back once the rows have drawn again', async () => {
    // jsdom lays nothing out: the area stands in as 300 pixels tall over 1,000 of rows, so it can scroll.
    const tall = vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(1000);
    const high = vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(300);
    try {
      const fixture = TestBed.createComponent(Host);
      await settleTable(fixture);
      const area = () => (fixture.nativeElement as HTMLElement).querySelector('[nasTableScroll]') as HTMLElement;
      // A browser fires `scroll` as the area moves; jsdom does not, so the spec does. The area keeps where its last scroll left it:
      // by the time a destroyed view's hooks run, its element has left the page and reads 0.
      area().scrollTop = 180;
      area().dispatchEvent(new Event('scroll'));
      fixture.componentInstance.shown.set(false);
      await settleTable(fixture);
      expect(kept.source.keptScroll()).toBe(180);
      fixture.componentInstance.shown.set(true);
      await settleTable(fixture);
      expect(kept.requests, 'drawn again, the table asks nothing: its rows are kept').toHaveLength(1);
      expect(area().scrollTop).toBe(180);
    } finally {
      tall.mockRestore();
      high.mockRestore();
    }
  });

  it('a header that stays at the top of its area, and an ordinary one in print', async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const head = (fixture.nativeElement as HTMLElement).querySelector('thead') as HTMLElement;
    expect(['sticky', 'top-0', 'print:static'].every((c) => head.classList.contains(c))).toBe(true);
    expect(head.getAttribute('data-part')).toBe('sticky-header');
  });
});
