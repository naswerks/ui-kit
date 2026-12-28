import { Injectable, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { withNgxsStoragePlugin } from '@ngxs/storage-plugin';
import { State, provideStore } from '@ngxs/store';
import { NAS_LAYOUT_STORAGE_KEYS, provideNgxsLayout } from '@naswerks/ui-kit/ngxs';
import { App } from './app/app';
import { routes } from './app/app.routes';
import { kitProviders } from './app/kit';

/** The host's own state named `layout`, beside the kit's `nasLayout`. */
@State<{ readonly tab: string }>({ name: 'layout', defaults: { tab: 'home' } })
@Injectable()
class HostLayoutState {}

// The same app on NGXS: the kit's state behind the theme's and the shell's ports, its choices kept by the storage plugin.
bootstrapApplication(App, {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes),
    provideStore([HostLayoutState], withNgxsStoragePlugin({ keys: [...NAS_LAYOUT_STORAGE_KEYS, 'layout'] })),
    provideNgxsLayout(),
    ...kitProviders,
  ],
}).catch((error: unknown) => console.error(error));
