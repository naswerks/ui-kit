import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { NasTestId, testIdKey, testIdOf } from '@naswerks/ui-kit/core';
import { dockItems, menuOf, NAS_SHELL, showEveryItem, type NasShellLink } from './config';
import { NasShellIcon } from './icon';

/**
 * The footer of the app, with your links and your own content.
 *
 * In an application with a dock, the dock is the screen's foot, so below `md` the footer is not drawn under the page;
 * its content sits at the foot of the mobile menu instead (`inSheet`). One markup at every width: the classes decide, so a page
 * drawn ahead of time as a desktop is right on a phone before the browser takes over.
 */
@Component({
  selector: 'nas-footer',
  imports: [NasTestId, NgComponentOutlet],
  templateUrl: './footer.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', 'data-app-frame': 'foot' },
})
export class NasFooter {
  private readonly shell = inject(NAS_SHELL);
  protected readonly links = this.shell.links ?? [];
  protected readonly end = this.shell.footerEnd ?? null;
  protected readonly iconComponent = this.shell.icon ?? NasShellIcon;
  private readonly menu = menuOf(this.shell);

  /** Shows the footer inside the mobile menu. @default false */
  readonly inSheet = input(false);
  /** The test ID. Each link is `{id}-link-{label}`. @default null */
  readonly testId = input<string | null>(null);
  private readonly hasDock = computed(() => dockItems(this.menu(), this.shell.canShow ?? showEveryItem).length > 0);
  /** Whether there is anything to draw in it: a link, or the host's own line. */
  private readonly filled = this.links.length > 0 || this.end !== null;
  /** Under the page every application has it; in the mobile menu only one with a dock, and only when it holds something. */
  protected readonly shown = computed(() => !this.inSheet() || (this.hasDock() && this.filled));
  protected linkId(link: NasShellLink): string | null {
    return testIdOf(this.testId(), `link-${testIdKey(link.label)}`);
  }

  /** Under the page: stacked below md, one row from md; below md, an application with a dock draws none. */
  protected readonly pageLook = computed(
    () =>
      'flex flex-col items-start gap-2 px-5 py-3 text-base-content bg-base-100 md:h-16 md:flex-row md:items-center md:justify-between md:gap-4 md:px-7 md:py-0' +
      (this.hasDock() ? ' max-md:hidden' : ''),
  );
  /** At the mobile menu's foot: stacked under a rule. */
  protected readonly sheetLook = 'flex flex-col items-start gap-2 px-5 py-3 text-base-content bg-base-100 border-t border-base-content/10';
}
