import { provideZoneChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { App } from './app/app';
import { routes } from './app/app.routes';
import { kitProviders } from './app/kit';

// The same app under zone.js, as a host that has not moved to zoneless runs it.
bootstrapApplication(App, { providers: [provideZoneChangeDetection(), provideRouter(routes), ...kitProviders] }).catch((error: unknown) =>
  console.error(error),
);
