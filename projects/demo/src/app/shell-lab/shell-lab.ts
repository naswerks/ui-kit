import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NasFooter, NasNavbar, NasShell, NasSidebar, provideNasShell } from '@naswerks/ui-kit/shell';
import { DockLabIcon } from '../dock-lab';

/**
 * The shell around routed pages, as an application has it: a long page, one whose lines come late, a short one, and a report beside
 * a tall side column. What only a browser shows is measured here: where a page opens, what a printer gets, and the icon rail.
 */
@Component({
  selector: 'demo-shell-lab',
  imports: [NasShell, NasSidebar, NasNavbar, NasFooter, RouterOutlet],
  templateUrl: './shell-lab.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideNasShell({
      appName: 'Atlas',
      icon: DockLabIcon,
      menu: [
        {
          label: 'Library',
          items: [
            { icon: 'long', label: 'Long page', route: '/shell-lab/long', dock: true },
            { icon: 'delayed', label: 'Late page', route: '/shell-lab/late', dock: true },
            { icon: 'short', label: 'Short page', route: '/shell-lab/short', dock: true },
            { icon: 'report', label: 'Report', route: '/shell-lab/report' },
            { icon: 'archive', label: 'Archive', route: null, children: [{ label: 'Notes', route: '/shell-lab/notes' }] },
          ],
        },
      ],
      links: [{ label: 'Guide', href: 'https://example.org/guide' }],
    }),
  ],
})
export class ShellLab {}
