import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasListFrame, NasPageState } from '@naswerks/ui-kit/layouts';

const ARMS = ['rows', 'loading', 'error', 'empty', 'denied'] as const;

/** A list page with search and every state. */
@Component({
  selector: 'nas-example-list-frame-invoices',
  imports: [NasListFrame, NasPageState],
  templateUrl: './list-frame-invoices.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleListFrameInvoices {
  protected readonly arms = ARMS;
  protected readonly arm = signal<(typeof ARMS)[number]>('rows');
  protected readonly rows = ['North office, December', 'South office, December'];
}
