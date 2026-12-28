import { DOCUMENT, NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, type IsActiveMatchOptions } from '@angular/router';
import { injectMinWidth, NasGlyph, NasTestId, testIdKey, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { isEngineTheme } from '@naswerks/ui-kit/engine';
import { NasThemeState } from '@naswerks/ui-kit/theme';
import { NasTooltip } from '@naswerks/ui-kit/tooltip';
import {
  badgeCount,
  badgeTone,
  dockItems,
  menuHasIcons,
  menuOf,
  NAS_SHELL,
  showEveryItem,
  type NasBadgeTone,
  type NasNavItem,
} from './config';
import { NAS_ACTIVE_ROW, pathOf } from './expansion';
import { NasShellIcon } from './icon';
import { NasNavTree } from './nav-tree';
import { NasShellState } from './state';
import { SHELL_WORDS } from './words';

/** The page, or a page under it. */
const ON_OR_UNDER: IsActiveMatchOptions = { ...NAS_ACTIVE_ROW, paths: 'subset' };

/**
 * A sidebar with your logo, navigation and a dark mode switch. On phones it's a dock.
 *
 * From `xl` it follows the person's choice; below `xl` it opens as the
 * 64px icon rail, and the toggle opens it for the visit without changing the choice. A section with no page of its own, pressed on
 * the rail, opens it as the toggle does, on that section. A page drawn ahead of time keeps the sidebar it
 * was drawn with, open, so nothing moves when the browser takes over. A menu of words alone never folds to a rail.
 */
@Component({
  selector: 'nas-sidebar',
  imports: [NasTestId, NasTooltip, NasGlyph, NasNavTree, NgComponentOutlet, RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The application's frame around the page, by a neutral mark a page-level feature may read.
  host: { class: 'block', 'data-app-frame': 'menu' },
})
export class NasSidebar {
  /** The test ID. The pieces are `{id}-toggle`, `{id}-tree`, `{id}-scheme`, `{id}-dock` and `{id}-dock-{route}`. @default null */
  readonly testId = input<string | null>(null);
  private readonly shell = inject(NAS_SHELL);
  private readonly state = inject(NasShellState);
  private readonly theme = inject(NasThemeState);
  protected readonly words = injectWords('shell', SHELL_WORDS);
  protected readonly appName = this.shell.appName;
  protected readonly logo = this.shell.logo;
  protected readonly iconComponent = this.shell.icon ?? NasShellIcon;
  private readonly menu = menuOf(this.shell);
  private readonly canShow = this.shell.canShow ?? showEveryItem;
  /** A menu of words alone has nothing for an icon rail: it stays open and offers no toggle. */
  protected readonly collapsible = computed(() => menuHasIcons(this.menu()));
  private readonly wideDesktop = injectMinWidth('xl');
  /** A page drawn ahead of time carries Angular's mark on its root; it was drawn as a desktop, with the sidebar open. */
  private readonly drawnAhead = !!inject(DOCUMENT).querySelector('[ng-server-context]');
  private readonly openThisVisit = signal(this.drawnAhead);
  protected readonly showSideBar = computed(
    () => !this.collapsible() || (this.wideDesktop() ? this.state.sidebarOpen() : this.openThisVisit()),
  );
  /** The scheme on screen, which the quick switch shows and flips; drawn only under an engine theme, which takes a scheme. */
  protected readonly shown = this.theme.shownScheme;
  protected readonly schemeSwitch = computed(() => isEngineTheme(this.theme.shownTheme()));

  /** The dock: below `md`, the flagged pages at the screen's foot, one markup at every width, hidden from `md` by its class. */
  protected readonly dock = computed(() => dockItems(this.menu(), this.canShow));

  /** A dock item is current on its page and on every page under it; every page is under `/`, so `/` is current on itself alone. */
  protected dockMatch(item: NasNavItem): IsActiveMatchOptions {
    return pathOf(item.route ?? '') === '/' ? NAS_ACTIVE_ROW : ON_OR_UNDER;
  }

  protected idOf(piece: string): string | null {
    return testIdOf(this.testId(), piece);
  }

  protected dockId(item: NasNavItem): string | null {
    return this.idOf(`dock-${testIdKey(item.route ?? item.label)}`);
  }

  protected badgeCount(item: NasNavItem): number {
    return badgeCount(this.shell, item.badge);
  }

  protected badgeTone(item: NasNavItem): NasBadgeTone {
    return badgeTone(this.shell, item.badge);
  }

  protected toggleSidebar(): void {
    if (this.wideDesktop()) this.state.toggleSidebar();
    else this.openThisVisit.update((open) => !open);
  }

  protected toggleScheme(): void {
    this.theme.toggleScheme();
  }
}
