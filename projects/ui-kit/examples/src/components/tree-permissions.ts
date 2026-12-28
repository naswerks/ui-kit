import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasTree, type NasTreeNode } from '@naswerks/ui-kit/lists/tree';

/** Permissions as a tree with checkboxes: a branch ticked whole is its own key; a branch ticked in part reads partly ticked. */
@Component({
  selector: 'nas-example-tree-permissions',
  imports: [NasTree],
  templateUrl: './tree-permissions.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTreePermissions {
  protected readonly nodes: readonly NasTreeNode[] = [
    {
      key: 'reports',
      label: 'Reports',
      children: [
        { key: 'reports.read', label: 'Read reports' },
        { key: 'reports.export', label: 'Export reports', note: 'files' },
      ],
    },
    {
      key: 'billing',
      label: 'Billing',
      children: [
        {
          key: 'billing.invoices',
          label: 'Invoices',
          children: [
            { key: 'billing.invoices.read', label: 'Read invoices' },
            { key: 'billing.invoices.send', label: 'Send invoices' },
          ],
        },
        { key: 'billing.refunds', label: 'Refunds', disabled: true },
      ],
    },
  ];
  protected readonly open = signal<readonly string[]>(['reports', 'billing', 'billing.invoices']);
  protected readonly granted = signal<readonly string[]>(['reports', 'billing.invoices.read']);
}
