import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

/** An Angular application with nothing in it but a small table of its own: what the other two are weighed against. */
@Component({ selector: 'bench-root', templateUrl: './empty.html', changeDetection: ChangeDetectionStrategy.OnPush })
export class Empty {
  protected readonly rows = [1, 2, 3];
}

bootstrapApplication(Empty, { providers: [provideZonelessChangeDetection()] }).catch((error: unknown) => console.error(error));
