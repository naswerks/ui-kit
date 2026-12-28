import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasFooter, NasNavbar, NasShell, NasShellSignals, NasShellState, NasSidebar, provideNasShell } from '@naswerks/ui-kit/shell';

/** The full app shell. */
@Component({
  selector: 'nas-example-shell-frame',
  imports: [NasShell, NasSidebar, NasNavbar, NasFooter],
  templateUrl: './shell-frame.html',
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
      links: [{ label: 'Guide', href: 'https://example.org/guide' }],
    }),
    // Its own state, so its mobile menu opens alone on a page of examples; an application keeps the one default.
    { provide: NasShellState, useClass: NasShellSignals },
  ],
})
export class NasExampleShellFrame {}
