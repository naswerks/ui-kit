import { provideZonelessChangeDetection, type ApplicationConfig } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { NAS_EXAMPLE_THEME } from '@naswerks/ui-kit/engine';
import { provideThemes } from '@naswerks/ui-kit/theme';
import { DEMO_ROUTES } from './routes';

/**
 * The demo's themes, picked with the kit's own theme menu: the example theme on the engine, daisyUI's light, dark and cupcake,
 * and the invented stress theme, light by default.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(DEMO_ROUTES, withComponentInputBinding()),
    provideThemes([NAS_EXAMPLE_THEME], {
      plain: ['light', 'dark', { id: 'stress', name: 'Stress', tag: 'every role at a hue no stock theme uses' }, 'cupcake'],
      defaultTheme: 'light',
    }),
  ],
};
