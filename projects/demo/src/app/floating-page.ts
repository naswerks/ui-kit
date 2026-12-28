import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { NasAlertBanner, NasConfirm, NasDialog, NasSidePanel, NasToast, NasTooltip } from '@naswerks/ui-kit';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';
import type { NasMenuItem } from '@naswerks/ui-kit/forms/common';
import { NasMenu } from '@naswerks/ui-kit/forms/menu';
import { NasSelect } from '@naswerks/ui-kit/forms/select';

/**
 * What must stay usable over an open modal dialog, in one place: a toast, a site banner, a select, a menu with a submenu and a
 * tooltip, each opened over or inside a dialog; and a side panel and a confirmation, whose close hands focus back. A toast is shown
 * in the page's first turn, before anything is pressed.
 */
@Component({
  selector: 'demo-floating-page',
  imports: [NasAlertBanner, NasDialog, NasField, NasFieldInput, NasMenu, NasSelect, NasSidePanel, NasTooltip],
  templateUrl: './floating-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FloatingPage {
  private readonly toast = inject(NasToast);
  private readonly confirm = inject(NasConfirm);
  protected readonly dialog = viewChild.required(NasDialog);
  protected readonly banner = signal<string | null>(null);
  protected readonly said = signal('');
  protected readonly region = signal<string | null>(null);
  protected readonly regions = [
    { value: 'north', label: 'North' },
    { value: 'south', label: 'South' },
    { value: 'east', label: 'East' },
  ];
  protected readonly items: readonly NasMenuItem[] = [
    { id: 'rename', label: 'Rename', icon: 'pencil' },
    {
      id: 'move',
      label: 'Move to',
      items: [
        { id: 'inbox', label: 'Inbox' },
        { id: 'archive', label: 'Archive' },
      ],
    },
  ];

  constructor() {
    this.toast.info('Welcome back', { testId: 'first-turn' });
  }

  protected stays(): void {
    this.toast.error('The upload failed', { action: { label: 'Retry upload', run: () => this.said.set('retried') }, testId: 'stays' });
  }

  protected timed(): void {
    this.toast.info('Saved a moment ago', { testId: 'timed' });
  }

  protected raise(): void {
    this.banner.set('The server is restarting');
  }

  protected async ask(): Promise<void> {
    const outcome = await this.confirm.ask({ heading: 'Archive the report', act: 'Archive', testId: 'archive' });
    this.said.set(outcome.confirmed ? 'archived' : 'kept');
  }
}
