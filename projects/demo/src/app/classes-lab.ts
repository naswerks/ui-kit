import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * What the opt-in sheets do to daisyUI's own classes, where a browser measures it. Every look of a button, each once in a group, in a
 * joined radio group, as a current link in a group, and alone, saying its state to a screen reader; and tabs that hold their
 * panels. Whole class names, so the demo's build makes each one.
 */
@Component({
  selector: 'demo-classes-lab',
  templateUrl: './classes-lab.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClassesLab {
  protected readonly looks = [
    'btn btn-sm',
    'btn btn-sm btn-primary',
    'btn btn-sm btn-neutral',
    'btn btn-sm btn-outline',
    'btn btn-sm btn-outline btn-primary',
    'btn btn-sm btn-dash',
    'btn btn-sm btn-dash btn-primary',
    'btn btn-sm btn-soft',
    'btn btn-sm btn-soft btn-primary',
    'btn btn-sm btn-ghost',
    'btn btn-sm btn-ghost btn-primary',
    'btn btn-sm btn-link',
    'btn btn-sm btn-active',
    'btn btn-sm btn-active btn-primary',
  ];
}
