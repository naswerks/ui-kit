import { provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { CASE } from './app/case';
import { gridFor } from './app/grids';
import { Root } from './app/root';
import { installProbe } from './probe/probe';

// The grid's own code is loaded before the runner may ask for it, so no time of the first draw holds a download.
Promise.all([gridFor(CASE), bootstrapApplication(Root, { providers: [provideZonelessChangeDetection()] })])
  .then(([grid]) => installProbe(grid))
  .catch((error: unknown) => console.error(error));
