import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, computed, inject, input } from '@angular/core';
import { Listbox, Option } from '@angular/aria/listbox';
import { testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasOptionRow } from '../option-row/option-row';
import type { NasRowContext } from '../row/row';
import {
  leadRowId,
  LIST_HEADING_CLASS,
  LIST_NOTE_CLASS,
  RETRY_KEY,
  cutLineId,
  emptyLineId,
  failedLineId,
  groupOptions,
  optionId,
  retryRowId,
  textKey,
  type NasOption,
  type NasPickerKey,
} from '../option/option';

/** An extra option at the top of the list, such as "Select all". */
export interface NasListLead {
  /** A key that no other option has. */
  readonly key: string;
  readonly label: string;
  readonly picked: boolean;
  readonly partly: boolean;
  /** A checkbox or nothing. */
  readonly mark?: 'checkbox' | 'none';
}

/**
 * The content of the list.
 *
 * It draws the options under their group headings (a `role="group"` named by its heading), each row the option itself
 * (`ngOption`, its value the option's key, its id `{list}-option-{key}`, its label for the typeahead), and the quiet lines that
 * are never options: the options on their way, options that could not be loaded (`{list}-failed`, with a Retry row under it), nothing
 * to choose, and how many the list left out (`{list}-cut`). A text box is described by the failure and the cut. With `emptyHeard` the
 * line for nothing to choose is `{list}-empty` and hidden from the list, which then holds nothing: its opener is described by it, as
 * the select, the multi-select and the combobox are. A row is drawn picked by the opener's picked keys, never by the engine's, so a disabled value a list no longer offers still shows picked.
 */
@Component({
  selector: 'nas-option-list',
  imports: [NgTemplateOutlet, Option, NasOptionRow],
  templateUrl: './option-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // A list that is loading its options says so, which is also what lets a listbox hold no option for that moment.
  // A block, whatever surface it wears: Firefox redraws an inline box's whole container as rows come and go inside it, a search box
  // beside the list with it, and a key pressed in that instant reaches nothing.
  host: { class: 'block', '[class]': 'extraClass()', '[attr.aria-busy]': 'busy() ? "true" : null' },
})
export class NasOptionList<T = unknown> {
  /** The options. @default [] */
  readonly options = input<readonly NasOption<T>[]>([]);
  /** Returns a unique text for a value. @default String(value) */
  readonly key = input<NasPickerKey<T>>(textKey);
  /** The mark next to a selected option. @default 'check' */
  readonly mark = input<'check' | 'checkbox' | 'none'>('check');
  /** Shows which option the keyboard is on. @default true */
  readonly highlight = input<boolean>(true);
  /** Lets long labels use more than one line. @default false */
  readonly wrap = input<boolean>(false);
  /** The template for each option. @default null */
  readonly row = input<TemplateRef<NasRowContext<unknown>> | null>(null);
  /** The message when there are no options. @default null */
  readonly empty = input<string | null>(null);
  /** Gives the message for no options an ID (`{list}-empty`) and hides it from the list, for a control that is described by it. @default false */
  readonly emptyHeard = input<boolean>(false);
  /** How many more options there are. @default 0 */
  readonly more = input<number>(0);
  /** The keys of the selected options. @default [] */
  readonly picked = input<readonly string[]>([]);
  /** An extra option at the top. @default null */
  readonly lead = input<NasListLead | null>(null);
  /** A loading message at the end of the list. @default null */
  readonly busy = input<string | null>(null);
  /** Shows an error message with a Retry button. @default false */
  readonly failed = input<boolean>(false);
  /** Extra classes. @default '' */
  readonly extraClass = input<string>('');
  /** The test ID. An option is `{id}-option-{key}`. @default null */
  readonly testId = input<string | null>(null);

  private readonly listbox = inject(Listbox);
  protected readonly words = injectWords('list', {
    cut: (more) => `and ${more} more. Keep typing to narrow the list.`,
    failed: 'Could not load options',
    retry: 'Retry',
  });
  protected readonly groups = computed(() => groupOptions(this.options()));
  protected readonly headingClass = LIST_HEADING_CLASS;
  protected readonly noteClass = LIST_NOTE_CLASS;
  protected readonly cutId = computed(() => cutLineId(this.listbox.id()));
  protected readonly cutWords = computed(() => this.words.cut(this.more()));

  /** The lead row's id (`{list}-all`), which the opener's text box points at while the keyboard is on it. */
  protected readonly leadId = computed(() => leadRowId(this.listbox.id()));
  protected readonly leadOption = computed(() => {
    const lead = this.lead();
    return lead ? ({ value: lead.key, label: lead.label } as NasOption<unknown>) : null;
  });
  protected readonly leadTestId = computed(() => testIdOf(this.testId(), 'all'));

  protected readonly failedId = computed(() => failedLineId(this.listbox.id()));
  protected readonly emptyId = computed(() => emptyLineId(this.listbox.id()));
  protected readonly retryId = computed(() => retryRowId(this.listbox.id()));
  protected readonly retryOption: NasOption = { value: RETRY_KEY, label: this.words.retry };
  protected readonly retryTestId = computed(() => testIdOf(this.testId(), 'retry'));

  protected keyOf(option: NasOption<T>): string {
    return this.key()(option.value);
  }

  protected idOf(option: NasOption<T>): string {
    return optionId(this.listbox.id(), this.keyOf(option));
  }

  protected optionTestId(option: NasOption<T>): string | null {
    return testIdOf(this.testId(), `option-${this.keyOf(option).replace(/\s+/g, '_')}`);
  }
}
