import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expectGolden, goldenPath, serializeForGolden } from '../../test-support/dom-golden';
import { NasPagination } from './pagination';

/** A page with a pager: the page it is on, and the pages there are. */
@Component({
  imports: [NasPagination],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-pagination class="mt-4 pb-4" [currentPage]="page()" [totalPages]="pages()" (pageChange)="page.set($event)" />`,
})
class PagedHost {
  readonly page = signal(5);
  readonly pages = signal(10);
}

/**
 * THE PAGER: one `nav` named "Pages", every button a `type="button"`, the arrows named
 * by where they go, the ellipsis words and never a button, the page it is on `aria-current="page"` in both forms — and ONE
 * markup at every width (the page numbers from md, "5 of 10" on a phone, by classes), a block host whose margin is its use's.
 */
describe('nas-pagination', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  const render = async () => {
    const fixture = TestBed.createComponent(PagedHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, host: fixture.componentInstance, pager: el.querySelector('nas-pagination') as HTMLElement };
  };

  it('one nav named Pages; every button is a type="button"; the arrows say where they go', async () => {
    const { pager } = await render();
    const nav = pager.querySelector('nav');
    expect(nav?.getAttribute('aria-label')).toBe('Pages');
    const buttons = [...pager.querySelectorAll('button')];
    expect(buttons.length).toBeGreaterThan(4);
    expect(
      buttons.every((b) => b.getAttribute('type') === 'button'),
      'no button submits a form around it',
    ).toBe(true);
    const named = buttons
      .filter((b) => b.hasAttribute('aria-label'))
      .map((b) => [b.getAttribute('aria-label'), b.querySelector('nas-glyph')?.getAttribute('data-glyph'), b.getAttribute('data-page')]);
    expect(named).toEqual([
      ['First page', 'first', '1'],
      ['Previous page', 'previous', '4'],
      ['Next page', 'next', '6'],
      ['Last page', 'last', '10'],
    ]);
  });

  it('a label names it, so two pagers on one page are told apart', async () => {
    const fixture = TestBed.createComponent(NasPagination);
    fixture.componentRef.setInput('currentPage', 1);
    fixture.componentRef.setInput('totalPages', 3);
    fixture.componentRef.setInput('label', 'Pages of orders');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('nav')?.getAttribute('aria-label')).toBe('Pages of orders');
  });

  it('the ellipsis is words, never a button, and takes no focus', async () => {
    const { pager } = await render();
    const gaps = [...pager.querySelectorAll('[data-part="pagination-gap"]')];
    expect(gaps.length, 'pages 2–3 and 7–9 fold').toBe(2);
    for (const gap of gaps) {
      expect(gap.tagName).toBe('SPAN');
      expect(gap.textContent?.trim()).toBe('...');
      expect(gap.hasAttribute('tabindex')).toBe(false);
    }
    expect(
      [...pager.querySelectorAll('button')].some((b) => b.textContent?.trim() === '...'),
      'no button is an ellipsis',
    ).toBe(false);
  });

  it('a gap stands for two pages or more, never for one', async () => {
    const { fixture, host, pager } = await render();
    const numbers = async (page: number, pages: number) => {
      host.page.set(page);
      host.pages.set(pages);
      await fixture.whenStable();
      return [...pager.querySelectorAll('[data-page]:not([aria-label]), [data-part="pagination-gap"]')].map((el) => el.textContent!.trim());
    };
    expect(await numbers(1, 4)).toEqual(['1', '2', '3', '4']);
    expect(await numbers(1, 5)).toEqual(['1', '2', '...', '5']);
    expect(await numbers(4, 7)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
    expect(await numbers(5, 10)).toEqual(['1', '...', '4', '5', '6', '...', '10']);
    expect(await numbers(2, 2)).toEqual(['1', '2']);
  });

  it('the page it is on is aria-current="page" in both forms: its number from md, "5 of 10" on a phone', async () => {
    const { pager } = await render();
    const current = [...pager.querySelectorAll('[aria-current="page"]')];
    expect(current.map((el) => [el.tagName, el.textContent?.trim()])).toEqual([
      ['BUTTON', '5'],
      ['SPAN', '5 of 10'],
    ]);
    // One markup: the numbers show from md, the phone's words below it, by classes alone.
    expect(current[0].classList.contains('hidden') && current[0].classList.contains('md:inline-flex'), 'the number, from md').toBe(true);
    expect(current[1].classList.contains('md:hidden'), "the phone's words, below md").toBe(true);
  });

  it('a press moves the page; the arrows at an end are disabled and carry no page', async () => {
    const { fixture, pager, host } = await render();
    (pager.querySelector('[aria-label="Next page"]') as HTMLButtonElement).click();
    expect(host.page()).toBe(6);
    host.page.set(10);
    fixture.detectChanges();
    await fixture.whenStable();
    const next = pager.querySelector('[aria-label="Next page"]') as HTMLButtonElement;
    const last = pager.querySelector('[aria-label="Last page"]') as HTMLButtonElement;
    expect([next.disabled, last.disabled, next.hasAttribute('data-page'), last.hasAttribute('data-page')]).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });

  it("a block whose margin is its use's; with one page it renders nothing and is hidden, so the margin leaves no space", async () => {
    const { fixture, pager, host } = await render();
    expect(pager.classList.contains('block')).toBe(true);
    expect(pager.hasAttribute('hidden')).toBe(false);
    expect(pager.querySelector('nav')?.className, 'no margin of its own').not.toMatch(/\b(?:mt|mb|pb|pt)-/);
    host.pages.set(1);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(pager.hasAttribute('hidden'), 'one page: no box at all').toBe(true);
    expect(pager.querySelector('nav')).toBeNull();
  });

  it('renders as its golden: page 5 of 10, both forms in one markup', async () => {
    const { el } = await render();
    expectGolden(goldenPath('ui', 'pagination--five-of-ten.html'), serializeForGolden(el));
  });
});
