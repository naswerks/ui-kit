import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, input } from '@angular/core';
import { NasGlyph, NasTestId } from '@naswerks/ui-kit/core';
import { NasTooltip } from '@naswerks/ui-kit/tooltip';
import { LIST_ROW_CLASS, badgeClass, type NasOption } from '../option/option';
import type { NasRowContext } from '../row/row';

/**
 * An option in the list.
 *
 * The row is the option itself (the panel puts the engine's `ngOption` on this element), so the row's look lives here
 * once: a hover and the keyboard's place (`highlighted`) tint it; the picked row reads in the primary color with its check. A
 * picker's row template (`nasRow`) draws the inside in place of the default.
 */
@Component({
  selector: 'nas-option-row',
  imports: [NasGlyph, NasTooltip, NgTemplateOutlet],
  templateUrl: './option-row.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [{ directive: NasTestId, inputs: ['nasTestId: testId'] }],
  host: {
    class: `${LIST_ROW_CLASS} cursor-pointer`,
    '[attr.data-selected]': 'selected() || null',
    '[attr.data-highlighted]': 'highlighted() || null',
    '[attr.title]': 'option().title || null',
  },
})
export class NasOptionRow<T = unknown> {
  /** The option. */
  readonly option = input.required<NasOption<T>>();
  /** Whether it's selected. @default false */
  readonly selected = input<boolean>(false);
  /** Whether it's partly selected, for "Select all". @default false */
  readonly partly = input<boolean>(false);
  /** Whether the keyboard is on it. @default false */
  readonly highlighted = input<boolean>(false);
  /** The mark: a check, a checkbox or none. @default 'check' */
  readonly mark = input<'check' | 'checkbox' | 'none'>('check');
  /** Lets long labels use more than one line. @default false */
  readonly wrap = input<boolean>(false);
  /** The template to use. @default null */
  readonly template = input<TemplateRef<NasRowContext<unknown>> | null>(null);

  protected readonly badgeClass = badgeClass;
}
