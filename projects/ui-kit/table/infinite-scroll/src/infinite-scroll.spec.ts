import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasTable } from '@naswerks/ui-kit/table/source';
import { memorySource, settleTable, testPeople } from '../../../test-support/table';
import { NasInfiniteScroll } from './infinite-scroll';

@Component({
  imports: [NasTable, NasTableScroll, NasInfiniteScroll],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div nasTableScroll>
      <table class="table" [nasTable]="made.source" nasInfiniteScroll>
        <tbody>
          @for (row of made.source.rows(); track row.id) {
            <tr>
              <td>{{ row.name }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
class Host {
  // jsdom lays nothing out, so the end of the rows is always within the margin: the source is asked until the list ends.
  readonly made = memorySource(testPeople(35), { mode: 'append', maxCount: 10 });
}

describe('infinite scroll', () => {
  it('asks for the next page once per page, each request a start, a count of at most maxCount and a signal, and stops at the end', async () => {
    const fixture = TestBed.createComponent(Host);
    for (let i = 0; i < 6; i += 1) await settleTable(fixture);
    const { source, requests } = fixture.componentInstance.made;
    expect(requests.map((r) => [r.start, r.count])).toEqual([
      [0, 10],
      [10, 10],
      [20, 10],
      [30, 10],
    ]);
    expect(requests.every((r) => r.signal instanceof AbortSignal && !r.signal.aborted)).toBe(true);
    expect([source.rows().length, source.tail()]).toEqual([35, 'end']);
  });

  it('asks for nothing while the table is not shown, whatever its measures say', async () => {
    // Under `display: none` every measure is 0, so the end of the rows would always seem near.
    const shown = vi.fn(() => false);
    Object.defineProperty(Element.prototype, 'checkVisibility', { configurable: true, value: shown });
    try {
      const fixture = TestBed.createComponent(Host);
      for (let i = 0; i < 3; i += 1) await settleTable(fixture);
      expect(fixture.componentInstance.made.requests.map((r) => r.start)).toEqual([0]);
    } finally {
      Reflect.deleteProperty(Element.prototype, 'checkVisibility');
    }
  });
});
