import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { injectMinWidth, NasGlyph, NasTestId, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NAS_SHELL } from './config';
import { NasShellIcon } from './icon';
import { NasMobileMenu } from './mobile-menu';
import { NasShellState } from './state';
import { SHELL_WORDS } from './words';

/**
 * The bar at the top of the app.
 *
 * The mobile menu's `<dialog>` is in the page below `md` alone (or while it is shown), so a desktop never carries a second copy of
 * the menu. A host projects through `<ng-container ngProjectAs="[navbar-end]">`: on an element, `ngProjectAs` renders as an attribute.
 */
@Component({
  selector: 'nas-navbar',
  imports: [NasGlyph, NasMobileMenu, NasTestId, NgComponentOutlet],
  templateUrl: './navbar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', 'data-app-frame': 'bar' },
})
export class NasNavbar {
  /** The test ID. The menu button is `{id}-menu` and the mobile menu is `{id}-mobile-menu`. @default null */
  readonly testId = input<string | null>(null);
  private readonly shell = inject(NAS_SHELL);
  private readonly state = inject(NasShellState);
  protected readonly words = injectWords('shell', SHELL_WORDS);
  protected readonly appName = this.shell.appName;
  protected readonly logo = this.shell.logo;
  protected readonly iconComponent = this.shell.icon ?? NasShellIcon;
  protected readonly shown = this.state.mobileMenuShown;
  /** From `md` the sidebar is the menu: the mobile menu is not in the page there. */
  protected readonly wide = injectMinWidth('md');

  protected readonly menuId = computed(() => testIdOf(this.testId(), 'menu'));
  protected readonly mobileMenuId = computed(() => testIdOf(this.testId(), 'mobile-menu'));

  protected toggleMobileMenu(): void {
    this.state.showMobileMenu(!this.shown());
  }
}
