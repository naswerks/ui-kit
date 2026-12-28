import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, effect, inject, input, untracked, viewChild } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import {
  injectMinWidth,
  NasGlyph,
  NasTestId,
  testIdOf,
  ɵinjectLayer as injectLayer,
  ɵinjectWords as injectWords,
  ɵopenDialog as openDialog,
} from '@naswerks/ui-kit/core';
import { NAS_SHELL } from './config';
import { NasFooter } from './footer';
import { NasShellIcon } from './icon';
import { NasNavTree } from './nav-tree';
import { NasShellState } from './state';
import { SHELL_WORDS } from './words';

/**
 * The navigation menu on phones.
 *
 * Its one state is the shell's `mobileMenuShown`: the
 * state opens it (`showModal()`: the top layer, the scrim, the focus trap, Escape), and every way it closes writes the state back:
 * Escape, a tap on the scrim, any navigation, the screen passing `md`, its close button, a row's link. In an application with a dock,
 * the footer's content sits at its foot. The dialog is reached through its own element, never the document, so it renders on a
 * server.
 */
@Component({
  selector: 'nas-mobile-menu',
  imports: [NasGlyph, NasNavTree, NasFooter, NasTestId, NgComponentOutlet],
  templateUrl: './mobile-menu.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // A tap on the scrim lands on the dialog itself, and bubbles here.
  host: { '(click)': 'onSheetClick($event)' },
})
export class NasMobileMenu {
  /** The test ID. The close button is `{id}-close`, the links are `{id}-tree` and the footer is `{id}-footer`. @default null */
  readonly testId = input<string | null>(null);
  private readonly shell = inject(NAS_SHELL);
  private readonly state = inject(NasShellState);
  protected readonly words = injectWords('shell', SHELL_WORDS);
  protected readonly appName = this.shell.appName;
  protected readonly logo = this.shell.logo;
  protected readonly iconComponent = this.shell.icon ?? NasShellIcon;
  private readonly shown = this.state.mobileMenuShown;
  private readonly sheet = viewChild.required<ElementRef<HTMLDialogElement>>('sheet');
  private readonly wide = injectMinWidth('md');
  private readonly layer = injectLayer();

  constructor() {
    // The state drives the dialog. Where the dialog's methods are missing (a test page), its `open` attribute stands in.
    effect(() => {
      const dialog = this.sheet().nativeElement;
      if (this.shown()) {
        if (!dialog.open) {
          if (typeof dialog.showModal === 'function') openDialog(dialog);
          else dialog.setAttribute('open', '');
          this.layer.opened({ kind: 'modal', panel: dialog, close: () => this.close() });
        }
      } else if (dialog.open || dialog.hasAttribute('open')) {
        if (typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
      }
    });
    // The screen passing md closes it: the sidebar is there now. Only a change to wide does.
    let wasWide = this.wide();
    effect(() => {
      const wide = this.wide();
      if (wide && !wasWide && untracked(this.shown)) this.close();
      wasWide = wide;
    });
    // Any navigation closes it (a row's link closes it too, before the page changes).
    const router = inject(Router, { optional: true });
    const subscription = router?.events.subscribe((event) => {
      if (event instanceof NavigationEnd && this.shown()) this.close();
    });
    inject(DestroyRef).onDestroy(() => subscription?.unsubscribe());
  }

  protected idOf(piece: string): string | null {
    return testIdOf(this.testId(), piece);
  }

  /** Closes the menu. */
  close(): void {
    this.state.showMobileMenu(false);
  }

  /** Escape: the state closes the dialog, so the browser's own close is held back and the two never disagree. */
  protected onCancel(event: Event): void {
    event.preventDefault();
    this.close();
  }

  /** A tap on the scrim: the press lands on the dialog itself, never on its content. One that closed something over the menu is used. */
  protected onSheetClick(event: MouseEvent): void {
    if (event.target === this.sheet().nativeElement && !event.defaultPrevented) this.close();
  }

  /** The dialog closed, by whatever road: the state follows. */
  protected onClosed(): void {
    this.layer.closed();
    if (this.shown()) this.close();
  }
}
