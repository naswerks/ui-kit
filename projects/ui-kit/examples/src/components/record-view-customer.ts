import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasDetailList, NasRecordView, type NasDetailItem } from '@naswerks/ui-kit';

/** A customer's record in a dialog, opened by a button; its details are drawn only while it is open. */
@Component({
  selector: 'nas-example-record-view-customer',
  imports: [NasDetailList, NasRecordView],
  templateUrl: './record-view-customer.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleRecordViewCustomer {
  protected readonly details: readonly NasDetailItem[] = [
    { label: 'Company', value: 'Lane and Daughters' },
    { label: 'Customer since', value: '2024-03-04', kind: 'day' },
    { label: 'Orders', value: 38, kind: 'count', unit: 'orders' },
    { label: 'Phone', value: null },
  ];
}
