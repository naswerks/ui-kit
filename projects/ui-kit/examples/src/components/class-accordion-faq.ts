import { ChangeDetectionStrategy, Component } from '@angular/core';

/** daisyUI's `collapse` on native details elements that share a name, so one is open at a time. */
@Component({
  selector: 'nas-example-class-accordion-faq',
  templateUrl: './class-accordion-faq.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassAccordionFaq {}
