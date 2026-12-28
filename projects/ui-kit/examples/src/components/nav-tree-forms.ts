import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasNavTree, provideNasShell } from '@naswerks/ui-kit/shell';

/** The same menu in the sidebar and on a phone. */
@Component({
  selector: 'nas-example-nav-tree-forms',
  imports: [NasNavTree],
  templateUrl: './nav-tree-forms.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideNasShell({
      appName: 'Atlas',
      menu: [
        {
          label: 'Library',
          items: [
            { label: 'Sources', route: '/sources' },
            { label: 'Jobs', route: '/jobs', tag: 'new' },
            { label: 'Reports', route: null, children: [{ label: 'Weekly', route: '/weekly' }] },
          ],
        },
        { label: 'Settings', separator: true, items: [{ label: 'Members', route: '/members' }] },
      ],
    }),
  ],
})
export class NasExampleNavTreeForms {}
