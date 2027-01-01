import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DOCUMENT, inject, signal } from '@angular/core';
import { OverlayModule, type CdkOverlayOrigin } from '@angular/cdk/overlay';
import { NasAutoClose } from '@naswerks/ui-kit/auto-close';
import { NasConfirm } from '@naswerks/ui-kit/confirm';
import { NasDialog } from '@naswerks/ui-kit/dialog';
import { NasCombobox } from '@naswerks/ui-kit/forms/combobox';
import type { NasMenuItem, NasOption } from '@naswerks/ui-kit/forms/common';
import { NasField } from '@naswerks/ui-kit/forms/field';
import { NasContextMenu, NasMenu } from '@naswerks/ui-kit/forms/menu';
import { NasMultiSelect } from '@naswerks/ui-kit/forms/multi-select';
import { NasPopover } from '@naswerks/ui-kit/forms/popover';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { NasRecordView } from '@naswerks/ui-kit/record-view';
import { NasSidePanel } from '@naswerks/ui-kit/side-panel';
import { NasThemeMenu } from '@naswerks/ui-kit/theme';
import { NasToast } from '@naswerks/ui-kit/toast';

/**
 * Every part that opens over another, inside each part that can hold one, inside a dialog opened over that, and inside a dialog and an
 * overlay of the page's own: where one Escape closes one of them, the newest first, and a press outside reaches the newest alone.
 */
@Component({
  selector: 'demo-layers-lab',
  imports: [
    NasAutoClose,
    NasCombobox,
    NasContextMenu,
    NasDialog,
    NasField,
    NasMenu,
    NasMultiSelect,
    NasPopover,
    NasRecordView,
    NasSelect,
    NasSidePanel,
    NasThemeMenu,
    NgTemplateOutlet,
    OverlayModule,
  ],
  templateUrl: './layers-lab.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LayersLab {
  private readonly confirm = inject(NasConfirm);
  protected readonly toast = inject(NasToast);
  protected readonly busy = signal(false);
  protected readonly overlay = signal(false);
  /** The button an overlay of the page's own is open at. */
  protected readonly ownAt = signal<CdkOverlayOrigin | null>(null);
  protected readonly plans: readonly NasOption<string>[] = [
    { value: 'standard', label: 'Standard' },
    { value: 'plus', label: 'Plus' },
  ];
  protected readonly items: readonly NasMenuItem[] = [
    { id: 'wrap', label: 'Wrap lines', mark: 'checkbox' },
    { id: 'remove', label: 'Remove' },
  ];

  protected readonly sizes = [
    { label: 'Narrow', width: 320 },
    { label: 'Wide', width: 640 },
  ];
  private readonly doc = inject(DOCUMENT);

  /** Draws a list at the end of the page as another library does, in no top layer, and marks it for the kit. */
  protected openForeign(): void {
    const list = this.doc.createElement('div');
    list.setAttribute('data-nas-overlay', '');
    list.setAttribute('data-testid', 'foreign-list');
    list.style.cssText = 'position:fixed;right:1rem;bottom:1rem;z-index:1000';
    const row = this.doc.createElement('button');
    row.type = 'button';
    row.textContent = 'Blue';
    row.addEventListener('click', () => list.remove());
    list.append(row);
    this.doc.body.append(list);
  }

  protected ask(): void {
    void this.confirm.ask({ heading: 'Are you sure?', act: 'Yes', testId: 'sure' });
  }
}
