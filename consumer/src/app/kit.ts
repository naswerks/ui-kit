import { ChangeDetectionStrategy, Component, input, type EnvironmentProviders, type Provider } from '@angular/core';
import { NAS_EXAMPLE_THEME } from '@naswerks/ui-kit/engine';
import { provideNasShell } from '@naswerks/ui-kit/shell';
import { provideThemes } from '@naswerks/ui-kit/theme';

/** The host's own icon for the shell's menu: the icon name's first letter. */
@Component({
  selector: 'app-icon',
  template: `<span class="flex size-full items-center justify-center text-xs font-semibold" aria-hidden="true">{{
    icon().slice(0, 1)
  }}</span>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block size-full' },
})
export class AppIcon {
  readonly icon = input.required<string>();
}

/** The host's kit setup, shared by its three boots: the example theme beside three stock themes, and the shell's menu. */
export const kitProviders: (Provider | EnvironmentProviders)[] = [
  provideThemes([NAS_EXAMPLE_THEME], { plain: ['light', 'dark', 'cupcake'], defaultTheme: 'light' }),
  provideNasShell({
    appName: 'A host',
    icon: AppIcon,
    menu: [
      {
        label: 'Pages',
        items: [
          { icon: 'home', label: 'Home', route: '/' },
          { icon: 'lazy', label: 'Lazy', route: '/lazy' },
        ],
      },
    ],
    links: [{ label: 'Guide', href: 'https://example.org/guide' }],
  }),
];
