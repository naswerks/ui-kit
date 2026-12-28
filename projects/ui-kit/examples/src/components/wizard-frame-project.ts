import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NasWizardFrame, injectLeaveGuard } from '@naswerks/ui-kit/layouts';

/** A new project in three steps: Next waits for a name, the last step finishes, and leaving halfway asks first. */
@Component({
  selector: 'nas-example-wizard-frame-project',
  imports: [NasWizardFrame],
  templateUrl: './wizard-frame-project.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleWizardFrameProject {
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
