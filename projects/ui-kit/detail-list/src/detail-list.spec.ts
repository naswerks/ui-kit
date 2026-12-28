import { TestBed } from '@angular/core/testing';
import { Component, provideZonelessChangeDetection, ChangeDetectionStrategy } from '@angular/core';
import { NasDetailList } from './detail-list';

/**
 * the detail list's narrow form is the PART's. In a container under `@sm`
 * (a phone, a narrow pane) the list is one column and every row spans it, so each label sits over its value — its own
 * rows AND the rows a page projects after its items, which no consumer has to remember. A projected row spanning two
 * columns of a one-column grid adds a second column: labels print over labels and a value runs one letter per line.
 * jsdom has no container queries, so this reads the classes that decide it; the phone walk's `dlRowsStack` row check is
 * the browser's half. The predicate runs over planted lists first, so a green run cannot be a vacuous one.
 */

/** Whether a row of the list spans its one column below `@sm`: the list narrows, and the row is one column wide there. */
export function spansOneColumnBelowSm(dl: Element, row: Element): boolean {
  if (!dl.classList.contains('@max-sm:grid-cols-1')) return false;
  const wide = [...row.classList].some((c) => /^col-span-(?!1$)/.test(c));
  return !wide || dl.classList.contains('@max-sm:*:col-span-1') || row.classList.contains('@max-sm:col-span-1');
}

/** The rows of a list that do not stack below `@sm`, named by their label. */
function unstacked(dl: Element): string[] {
  return [...dl.children]
    .filter((row) => !spansOneColumnBelowSm(dl, row))
    .map((row) => row.querySelector('dt')?.textContent?.trim() ?? row.tagName);
}

const html = (markup: string): Element => {
  const box = document.createElement('div');
  box.innerHTML = markup;
  return box.firstElementChild!;
};

/** The shape a projected row carries. */
const PROJECTED = '<div class="col-span-2 grid grid-cols-subgrid gap-x-6 py-1.5"><dt>Site</dt><dd>Billing</dd></div>';

@Component({
  imports: [NasDetailList],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: ` <nas-detail-list [items]="[{ label: 'Kind', value: 'request' }]">
    <div class="col-span-2 grid grid-cols-subgrid gap-x-6 py-1.5" data-testid="projected">
      <dt class="font-medium text-primary">Site</dt>
      <dd class="min-w-0 break-words">Billing</dd>
    </div>
  </nas-detail-list>`,
})
class ProjectingPage {}

describe('nas-detail-list — an absent value', () => {
  it('is the dash whichever way it is absent: null, undefined, empty text, or a number that is none', () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(NasDetailList);
    fixture.componentRef.setInput('items', [
      { label: 'Phone', value: null },
      { label: 'Fax', value: undefined },
      { label: 'Region', value: '' },
      { label: 'Average', value: Number.NaN },
      { label: 'Orders', value: 0 },
    ]);
    fixture.detectChanges();
    const values = [...(fixture.nativeElement as HTMLElement).querySelectorAll('dd')].map((dd) => dd.textContent?.trim());
    expect(values).toEqual(['—', '—', '—', '—', '0']);
  });
});

describe('nas-detail-list stacks every row below @sm, its own and the ones a page projects', () => {
  it('the planted controls: a projected two-column row in a list that narrows only its own rows is named; the row with its own narrow class, a list that narrows every child, and a bare dt pass; a list that never narrows is named', () => {
    const today = html(`<dl class="grid grid-cols-[max-content_1fr] @max-sm:grid-cols-1">${PROJECTED}</dl>`);
    expect(unstacked(today), 'a projected row the part does not reach').toEqual(['Site']);
    const remembered = html(
      `<dl class="grid grid-cols-[max-content_1fr] @max-sm:grid-cols-1">${PROJECTED.replace('col-span-2', 'col-span-2 @max-sm:col-span-1')}</dl>`,
    );
    expect(unstacked(remembered), 'a consumer that remembered').toEqual([]);
    const onThePart = html(`<dl class="grid grid-cols-[max-content_1fr] @max-sm:grid-cols-1 @max-sm:*:col-span-1">${PROJECTED}</dl>`);
    expect(unstacked(onThePart), 'the part reaches every child').toEqual([]);
    const bare = html('<dl class="grid grid-cols-[max-content_1fr] @max-sm:grid-cols-1"><dt>Site</dt><dd>Billing</dd></dl>');
    expect(unstacked(bare), 'a row with no span sits in the one column').toEqual([]);
    const never = html(`<dl class="grid grid-cols-[max-content_1fr] @max-sm:*:col-span-1">${PROJECTED}</dl>`);
    expect(unstacked(never), 'a list that stays two columns').toEqual(['Site']);
  });

  it('the real part: its own row and a projected row both stack below @sm, inside the container they ask their width of', async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(ProjectingPage);
    fixture.detectChanges();
    await fixture.whenStable();
    const host = (fixture.nativeElement as HTMLElement).querySelector('nas-detail-list')!;
    const dl = host.querySelector(':scope > dl')!;
    expect(host.classList.contains('@container'), "the rows size by the list's container, never the viewport").toBe(true);
    expect(
      [...dl.children].map((row) => row.querySelector('dt')?.textContent?.trim()),
      'the subject is real: one own row, one projected',
    ).toEqual(['Kind', 'Site']);
    expect(unstacked(dl), "every row of the list, its own and a page's projected ones, stacks label over value below @sm").toEqual([]);
  });
});
