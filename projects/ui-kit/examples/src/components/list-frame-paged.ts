import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NasPagination } from '@naswerks/ui-kit';
import { NasListFrame } from '@naswerks/ui-kit/layouts';

const PAGE_SIZE = 10;

/** Stands in for your server's list. */
const INVOICES = Array.from({ length: 23 }, (_, i) => ({ id: 1001 + i, amount: `${(i + 3) * 120}.00` }));

/** A list page with a footer under the list: how many rows there are, and the page buttons. */
@Component({
  selector: 'nas-example-list-frame-paged',
  imports: [NasListFrame, NasPagination],
  templateUrl: './list-frame-paged.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleListFramePaged {
  protected readonly page = signal(1);
  protected readonly pages = Math.ceil(INVOICES.length / PAGE_SIZE);
  protected readonly rows = computed(() => INVOICES.slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE));
  /** The rows on screen by their places in the list: "1–10 of 23". */
  protected readonly range = computed(() => {
    const first = (this.page() - 1) * PAGE_SIZE + 1;
    return `${first}–${first + this.rows().length - 1} of ${INVOICES.length}`;
  });
}
