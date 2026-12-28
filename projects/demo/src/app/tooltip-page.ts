import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasDialog, NasSidePanel, NasTooltip } from '@naswerks/ui-kit';
import type { NasMenuItem, NasOption } from '@naswerks/ui-kit/forms/common';
import { NasCombobox } from '@naswerks/ui-kit/forms/combobox';
import { NasContextMenu, NasMenu } from '@naswerks/ui-kit/forms/menu';
import { NasMultiSelect } from '@naswerks/ui-kit/forms/multi-select';
import { NasPopover } from '@naswerks/ui-kit/forms/popover';
import { NasSelect } from '@naswerks/ui-kit/forms/select';

/**
 * Tooltips beside everything that opens and hands focus back: after each opener stands a button with a tooltip, so a Tab that closes a
 * list, a menu or a popover on its way out lands on one. The button that opens the dialog and the right-click menu's box have a tooltip of
 * their own, which stays shut as Escape hands focus back; and a badge with a tooltip stands in a side panel beside the page.
 */
@Component({
  selector: 'demo-tooltip-page',
  imports: [NasCombobox, NasContextMenu, NasDialog, NasMenu, NasMultiSelect, NasPopover, NasSelect, NasSidePanel, NasTooltip],
  templateUrl: './tooltip-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TooltipPage {
  protected readonly plan = signal<string | null>('team');
  protected readonly plans: readonly NasOption<string>[] = [
    { value: 'free', label: 'Free' },
    { value: 'team', label: 'Team' },
    { value: 'business', label: 'Business' },
  ];
  protected readonly items: readonly NasMenuItem[] = [
    { id: 'rename', label: 'Rename' },
    { id: 'archive', label: 'Archive' },
  ];
}
