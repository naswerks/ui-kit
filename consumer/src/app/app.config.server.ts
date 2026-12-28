import { mergeApplicationConfig, type ApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes, RenderMode, type ServerRoute } from '@angular/ssr';
import { appConfig } from './app.config';

/** Both pages are rendered on the server at build time. */
const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'lazy', renderMode: RenderMode.Prerender },
  { path: '**', renderMode: RenderMode.Prerender },
];

export const serverConfig: ApplicationConfig = mergeApplicationConfig(appConfig, {
  providers: [provideServerRendering(withRoutes(serverRoutes))],
});
