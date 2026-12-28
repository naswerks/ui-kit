import type { Routes } from '@angular/router';
import { Home } from './home';

/** The home page mounts its parts eagerly; the lazy page's part reaches the browser only when that page is opened. */
export const routes: Routes = [
  { path: '', component: Home },
  { path: 'lazy', loadComponent: () => import('./lazy-page').then((m) => m.LazyPage) },
];
