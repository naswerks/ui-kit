import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NasToastHost } from '@naswerks/ui-kit';
import { NAS_EXAMPLES } from '@naswerks/ui-kit/examples';
import { NasThemeMenu } from '@naswerks/ui-kit/theme';

/** The demo's frame: a list of every part and the table screens, the kit's theme menu, and the page. */
@Component({
  selector: 'demo-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, NasThemeMenu, NasToastHost],
  templateUrl: './demo-root.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoRoot {
  protected readonly parts = NAS_EXAMPLES.map((entry) => entry.id);
  /** The table screens: a plain list, a working list, a permission table, a matching table, a list scrolled anywhere and a long grouped list. */
  protected readonly tableScreens = [
    'table-plain',
    'table-working',
    'table-permissions',
    'table-matching',
    'table-anywhere',
    'table-grouped-long',
  ];
  /** The screens that walk several parts together: the record editor and the wizard lab. */
  protected readonly screens = ['record-editor', 'wizard-lab'];
}
