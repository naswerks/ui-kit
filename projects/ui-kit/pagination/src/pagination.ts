import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NasGlyph, NasTestId, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';

/**
 * Page buttons for a long list.
 *
 * One markup at every
 * width: from `md` every page number shows; below it the numbers give way to "3 of 12" between the arrows, by classes alone, so
 * a page rendered on a server is already right on a phone. Every arrow carries the page it goes to (`data-page`), and its name
 * says where ("Next page"). The gap between page numbers is plain text, never a button.
 *
 * A block of its own; with one page or none, no box at all.
 */
@Component({
  selector: 'nas-pagination',
  imports: [NasGlyph, NasTestId],
  templateUrl: './pagination.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', '[attr.hidden]': 'totalPages() > 1 ? null : ""' },
})
export class NasPagination {
  /** The current page, starting at 1. */
  readonly currentPage = input.required<number>();
  /** The number of pages. */
  readonly totalPages = input.required<number>();
  /** A name for the page buttons, for screen readers. Useful if there are two on a page. @default null */
  readonly label = input<string | null>(null);
  /** The test ID. The buttons are `{id}-first`, `{id}-previous`, `{id}-next`, `{id}-last` and `{id}-page-{n}`. @default null */
  readonly testId = input<string | null>(null);
  /** The user chose a page. */
  readonly pageChange = output<number>();

  protected readonly words = injectWords('pagination', {
    nav: 'Pages',
    first: 'First page',
    previous: 'Previous page',
    next: 'Next page',
    last: 'Last page',
    page: (page, pages) => `${page} of ${pages}`,
  });
  protected readonly first = computed(() => this.currentPage() === 1);
  protected readonly last = computed(() => this.currentPage() === this.totalPages());
  protected readonly idOf = (piece: string) => testIdOf(this.testId(), piece);

  protected readonly pages = computed(() => {
    const total = this.totalPages();
    const current = this.currentPage();
    const pages: (number | '...')[] = [];
    let before = 0;
    for (const page of [...new Set([1, current - 1, current, current + 1, total])]
      .filter((n) => n >= 1 && n <= total)
      .sort((a, b) => a - b)) {
      // A gap stands for two pages or more: one page takes no more room than the gap that would hide it.
      if (page - before === 2) pages.push(before + 1);
      else if (page - before > 2) pages.push('...');
      pages.push(page);
      before = page;
    }
    return pages;
  });

  protected changePage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.pageChange.emit(page);
    }
  }
}
