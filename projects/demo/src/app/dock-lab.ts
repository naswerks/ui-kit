import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { NasToast } from '@naswerks/ui-kit';
import { NasSidebar, provideNasShell } from '@naswerks/ui-kit/shell';

/** The lab's icon for the shell's menu: the icon name's first letter, so no image is asked for. */
@Component({
  selector: 'demo-letter-icon',
  templateUrl: './dock-lab-icon.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block size-full' },
})
export class DockLabIcon {
  readonly icon = input.required<string>();
}

/**
 * A toast over the shell's dock: the sidebar, which draws its dock at the screen's foot below `md`, and a button that raises an error
 * toast, which stays until it is closed. Its close mark must be the topmost thing where it is drawn, and the stack clear of the dock.
 */
@Component({
  selector: 'demo-dock-lab',
  imports: [NasSidebar],
  templateUrl: './dock-lab.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideNasShell({
      appName: 'Atlas',
      icon: DockLabIcon,
      menu: [
        {
          label: 'Library',
          items: [
            { icon: 'sources', label: 'Sources', route: '/dock-lab', dock: true },
            { icon: 'jobs', label: 'Jobs', route: '/tabs', dock: true },
            { icon: 'reports', label: 'Reports', route: '/toast', dock: true },
          ],
        },
      ],
    }),
  ],
})
export class DockLab {
  private readonly toast = inject(NasToast);

  protected raise(): void {
    this.toast.error('The upload failed', { testId: 'over-dock' });
  }
}
