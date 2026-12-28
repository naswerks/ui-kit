import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NasMobileMenu, NasShellSignals, NasShellState, provideNasShell } from '@naswerks/ui-kit/shell';

/** The mobile menu. */
@Component({
  selector: 'nas-example-mobile-menu-sheet',
  imports: [NasMobileMenu],
  templateUrl: './mobile-menu-sheet.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideNasShell({
      appName: 'Atlas',
      menu: [
        {
          label: 'Library',
          items: [
            { label: 'Sources', route: '/sources' },
            { label: 'Jobs', route: '/jobs' },
          ],
        },
      ],
      links: [{ label: 'Guide', href: 'https://example.org/guide' }],
    }),
    // Its own state, so this sheet opens alone on a page of examples; an application keeps the one default.
    { provide: NasShellState, useClass: NasShellSignals },
  ],
})
export class NasExampleMobileMenuSheet {
  private readonly state = inject(NasShellState);
  protected readonly shown = this.state.mobileMenuShown;

  protected open(): void {
    this.state.showMobileMenu(true);
  }
}
