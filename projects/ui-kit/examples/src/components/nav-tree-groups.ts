import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasNavTree, provideNasShell } from '@naswerks/ui-kit/shell';
import { NasExampleLetterIcon } from './letter-icon';

/** A menu with groups that open and close. */
@Component({
  selector: 'nas-example-nav-tree-groups',
  imports: [NasNavTree],
  templateUrl: './nav-tree-groups.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideNasShell({
      appName: 'Atlas',
      icon: NasExampleLetterIcon,
      menu: [
        { label: 'Start', icon: 'start', items: [{ label: 'Overview', route: '/overview' }] },
        {
          label: 'Guides',
          icon: 'guides',
          tone: 'accent',
          collapsible: true,
          items: [
            { label: 'Install', route: '/install' },
            { label: 'First steps', route: '/first-steps', tag: 'new' },
          ],
        },
        { label: 'Reference', icon: 'reference', tone: 'info', collapsible: true, items: [{ label: 'Settings', route: '/settings' }] },
      ],
    }),
  ],
})
export class NasExampleNavTreeGroups {}
