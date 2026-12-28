import { Directive, TemplateRef, inject, input } from '@angular/core';
import type { NasOption } from '../option/option';

/** What the template can use: the option and whether it's selected. */
export interface NasRowContext<R> {
  readonly $implicit: R;
  readonly selected: boolean;
}

// A row's own look: an `<ng-template nasRow let-option let-selected="selected">` inside a picker or a menu draws what each row
// holds, in place of the default (an option's mark, label, badges and note; an item's label and note). The row stays the option
// or the item: its role, its id, its tint, the keyboard's place and what a press does are the picker's; the template draws only
// its inside. `[nasRow]="options"` names the rows' type for the template's type checker (a menu's items: `[nasRow]="items"`);
// bare, a row is a `NasOption`.
/** How each option looks. Use `[nasRow]="options"` to get the right type in your template. */
@Directive({ selector: 'ng-template[nasRow]' })
export class NasRow<R = NasOption<unknown>> {
  /** The template for each option. */
  readonly template = inject<TemplateRef<NasRowContext<R>>>(TemplateRef);
  /** The options, only used for their type. @default '' */
  readonly rows = input<readonly R[] | ''>('', { alias: 'nasRow' });

  static ngTemplateContextGuard<R>(_dir: NasRow<R>, _ctx: unknown): _ctx is NasRowContext<R> {
    return true;
  }
}
