import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasFooter, provideNasShell } from '@naswerks/ui-kit/shell';

/** A footer with links. */
@Component({
  selector: 'nas-example-footer-links',
  imports: [NasFooter],
  templateUrl: './footer-links.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideNasShell({
      appName: 'Atlas',
      menu: [],
      links: [
        { label: 'Guide', href: '#guide' },
        { label: 'Source', href: '#source' },
      ],
    }),
  ],
})
export class NasExampleFooterLinks {}
