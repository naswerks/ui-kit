import { Injectable, inject, signal, type Signal } from '@angular/core';
import { NasStorage, readJson } from '@naswerks/ui-kit/theme';

/** The storage key of the sidebar state. */
export const NAS_SHELL_KEYS = { showSideBar: 'nasLayout.showSideBar' } as const;

/** Opens and closes the sidebar and the mobile menu. */
@Injectable({ providedIn: 'root', useFactory: () => inject(NasShellSignals) })
export abstract class NasShellState {
  /** Whether the sidebar is open. */
  abstract readonly sidebarOpen: Signal<boolean>;
  /** Whether the mobile menu is open. */
  abstract readonly mobileMenuShown: Signal<boolean>;
  /** Opens or collapses the sidebar and remembers it. */
  abstract toggleSidebar(): void;
  /** Opens or closes the mobile menu. */
  abstract showMobileMenu(shown: boolean): void;
}

/** The shell state, kept in signals and local storage. */
@Injectable({ providedIn: 'root' })
export class NasShellSignals extends NasShellState {
  private readonly storage = inject(NasStorage);
  private readonly open = signal(readJson(this.storage, NAS_SHELL_KEYS.showSideBar) !== false);
  private readonly shown = signal(false);

  /** Whether the sidebar is open. */
  readonly sidebarOpen = this.open.asReadonly();
  /** Whether the mobile menu is open. */
  readonly mobileMenuShown = this.shown.asReadonly();

  /** Opens or collapses the sidebar and remembers it. */
  toggleSidebar(): void {
    this.open.update((open) => !open);
    this.storage.write(NAS_SHELL_KEYS.showSideBar, JSON.stringify(this.open()));
  }

  /** Opens or closes the mobile menu. */
  showMobileMenu(shown: boolean): void {
    this.shown.set(shown);
  }
}
