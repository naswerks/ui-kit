import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NasWizardFrame, injectLeaveGuard, type NasLeavePage } from '@naswerks/ui-kit/layouts';

/**
 * A wizard on a route of its own, guarded by `confirmLeave`: three steps, Next waiting for a name, and a move away from the page
 * (the link below, or the browser's own unload) asking first while a name is typed and not finished.
 */
@Component({
  selector: 'demo-wizard-lab-page',
  imports: [NasWizardFrame, RouterLink],
  templateUrl: './wizard-lab-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WizardLabPage implements NasLeavePage {
  protected readonly steps = [
    { id: 'name', label: 'Name' },
    { id: 'people', label: 'People' },
    { id: 'review', label: 'Review' },
  ];
  protected readonly step = signal(0);
  protected readonly name = signal('');
  protected readonly done = signal(false);
  protected readonly canNext = computed(() => this.step() !== 0 || this.name().trim() !== '');
  readonly leaveGuard = injectLeaveGuard(() => this.name() !== '' && !this.done());
}
