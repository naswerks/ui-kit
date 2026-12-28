import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasPageHeader, NasPagination } from '@naswerks/ui-kit';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { NasNavbar, NasShell, NasShellSignals, NasShellState, NasSidebar, provideNasShell } from '@naswerks/ui-kit/shell';
import { NasFilterChips, type NasColumnFilters } from '@naswerks/ui-kit/table/filters';
import { NasRowSelect, NasRowSelectAll } from '@naswerks/ui-kit/table/select';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { PictureIcon } from './picture-icon';

interface Invoice {
  readonly id: string;
  readonly customer: string;
  readonly plan: string;
  readonly state: 'Paid' | 'Sent' | 'Overdue';
  readonly due: string;
  readonly amount: string;
}

const INVOICES: readonly Invoice[] = [
  { id: '1063', customer: 'Blue Door Design', plan: 'Business', state: 'Sent', due: 'Mar 27', amount: '1,250.00' },
  { id: '1048', customer: 'Bright Bakery', plan: 'Team', state: 'Overdue', due: 'Mar 2', amount: '480.00' },
  { id: '1057', customer: 'Corner Garage', plan: 'Team', state: 'Sent', due: 'Mar 18', amount: '480.00' },
  { id: '1060', customer: 'Hill Farm Dairy', plan: 'Starter', state: 'Paid', due: 'Mar 21', amount: '36.00' },
  { id: '1052', customer: 'Lakeside Dental', plan: 'Business', state: 'Paid', due: 'Mar 12', amount: '1,250.00' },
  { id: '1051', customer: 'Oak Street Books', plan: 'Starter', state: 'Sent', due: 'Mar 9', amount: '36.00' },
];

/** The picture at the head of the README: an invoices page built from the kit alone. `npm run picture` opens its select and shoots it. */
@Component({
  selector: 'demo-picture-page',
  imports: [
    NasShell,
    NasSidebar,
    NasNavbar,
    NasPageHeader,
    NasSelect,
    NasFilterChips,
    NasTable,
    NasColumnSort,
    NasRowSelect,
    NasRowSelectAll,
    NasPagination,
  ],
  templateUrl: './picture-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideNasShell({
      appName: 'Atlas',
      icon: PictureIcon,
      menu: [
        {
          label: 'Billing',
          items: [
            { icon: 'home', label: 'Overview', route: '/table-plain' },
            { icon: 'invoice', label: 'Invoices', route: '/picture' },
            { icon: 'people', label: 'Customers', route: '/table-working' },
            { icon: 'chart', label: 'Reports', route: '/table-matching', tag: 'new' },
          ],
        },
        { label: 'Account', separator: true, items: [{ icon: 'settings', label: 'Settings', route: '/themes' }] },
      ],
    }),
    { provide: NasShellState, useClass: NasShellSignals },
  ],
})
export class PicturePage {
  protected readonly plan = signal<string | null>('team');
  protected readonly plans: readonly NasOption[] = [
    { value: 'starter', label: 'Starter', group: 'Monthly', note: '$36' },
    { value: 'team', label: 'Team', group: 'Monthly', note: '$480' },
    { value: 'business', label: 'Business', group: 'Yearly', note: 'two months free' },
    { value: 'enterprise', label: 'Enterprise', group: 'Yearly', disabled: true, disabledReason: 'ask an owner' },
  ];
  protected readonly labels = { quarter: 'Due' };
  protected readonly look = { Paid: 'badge-success', Sent: 'badge-info', Overdue: 'badge-error' } as const;
  protected readonly invoices = tableSource<Invoice, string, NasColumnFilters>({
    key: (row) => row.id,
    pageSize: 6,
    sort: [{ key: 'customer', dir: 'asc' }],
    filter: { quarter: 'This quarter' },
    load: async () => ({ rows: INVOICES, total: 24 }),
  });
}
