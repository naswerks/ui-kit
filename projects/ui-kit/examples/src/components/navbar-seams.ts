import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasNavbar, NasShellSignals, NasShellState, provideNasShell } from '@naswerks/ui-kit/shell';

/** A navbar with a view switch and a button. */
@Component({
  selector: 'nas-example-navbar-seams',
  imports: [NasNavbar],
  templateUrl: './navbar-seams.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideNasShell({ appName: 'Atlas', menu: [{ label: 'Library', items: [{ label: 'Sources', route: '/sources' }] }] }),
    // Its own state, so its mobile menu opens alone on a page of examples; an application keeps the one default.
    { provide: NasShellState, useClass: NasShellSignals },
  ],
})
export class NasExampleNavbarSeams {}
