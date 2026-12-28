import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasSidebar, provideNasShell } from '@naswerks/ui-kit/shell';
import { NasExampleLetterIcon } from './letter-icon';

/** A sidebar that collapses to icons. */
@Component({
  selector: 'nas-example-sidebar-frame',
  imports: [NasSidebar],
  templateUrl: './sidebar-frame.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideNasShell({
      appName: 'Atlas',
      icon: NasExampleLetterIcon,
      menu: [
        {
          label: 'Library',
          items: [
            { icon: 'sources', label: 'Sources', route: '/sources' },
            { icon: 'jobs', label: 'Jobs', route: '/jobs', tag: 'new' },
            { icon: 'reports', label: 'Reports', route: null, children: [{ label: 'Weekly', route: '/weekly' }] },
          ],
        },
        { label: 'Settings', separator: true, items: [{ icon: 'members', label: 'Members', route: '/members' }] },
      ],
    }),
  ],
})
export class NasExampleSidebarFrame {}
