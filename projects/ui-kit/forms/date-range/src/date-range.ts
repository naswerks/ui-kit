import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  forwardRef,
  inject,
  input,
  model,
  viewChild,
} from '@angular/core';
import { transformedValue, type FormValueControl } from '@angular/forms/signals';
import {
  NAS_FIELD_CONTROL,
  NAS_UI_KIT,
  NAS_VALUE_CONTROL,
  NasAriaIds,
  NasIds,
  NasTestId,
  testIdOf,
  type NasFieldError,
  type NasValueControl,
  ɵinjectWords as injectWords,
} from '@naswerks/ui-kit/core';
import { NasControlState } from '@naswerks/ui-kit/forms/common';

/** A start and end date: `yyyy-mm-dd`, or `yyyy-mm-ddThh:mm` with a time. Either can be null. */
export interface NasDateRangeValue {
  readonly from: string | null;
  readonly to: string | null;
}

/** A button that sets a range, such as "Last week". */
export interface NasDateRangePreset {
  readonly id: string;
  readonly label: string;
  readonly range: () => NasDateRangeValue;
}

/** No range: both ends open. */
const OPEN: NasDateRangeValue = { from: null, to: null };

/** One end of a range. */
type End = 'from' | 'to';

/** The range as the boxes hold it, and the ends whose date is half typed: no date yet, so the range keeps the one before it. */
interface Typed {
  readonly range: NasDateRangeValue;
  readonly half: readonly End[];
}

/** A bound as the control holds it: a date stands for both ends of a range. */
function asBound(bound: unknown): NasDateRangeValue | undefined {
  if (typeof bound === 'string') return bound ? { from: bound, to: bound } : undefined;
  if (bound && typeof bound === 'object' && 'from' in bound) return bound as NasDateRangeValue;
  return undefined;
}

/**
 * Two date inputs for a start and end date.
 *
 * `min` and `max` bound both boxes. `presets` are buttons beside them that set a whole range as a person's choice.
 * A To before its From is flagged on To: it reads invalid, and the words that say why describe it. The browser's box shows a date in
 * the person's own locale and writes it as `yyyy-mm-dd`.
 *
 * A date half typed (its month cleared, its year still to come) is no date yet: the range keeps the date before it, the box keeps
 * what was typed, and the control is invalid (the error's kind is `parse`) until the date is whole or the box is empty.
 *
 * A form control: it binds through `[formField]`, a reactive `FormControl`, `[(ngModel)]` or `[(value)]`. A date typed into a box is
 * `typing`; a date the box settles on (the picker's choice, or the box left) and a preset are `committed`; a value the program set
 * fires neither.
 */
@Component({
  selector: 'nas-date-range',
  imports: [NasAriaIds, NasTestId],
  templateUrl: './date-range.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
    '[attr.hidden]': 'hidden() || null',
    '(focusin)': 'noteEntered()',
    '(focusout)': 'onFocusOut($event)',
  },
  providers: [
    { provide: NAS_VALUE_CONTROL, useExisting: forwardRef(() => NasDateRange) },
    { provide: NasControlState, useExisting: forwardRef(() => NasDateRange) },
    { provide: NAS_FIELD_CONTROL, useExisting: forwardRef(() => NasDateRange) },
  ],
})
export class NasDateRange extends NasControlState implements FormValueControl<NasDateRangeValue>, NasValueControl {
  /** The start and end date, as `yyyy-mm-dd`, or `yyyy-mm-ddThh:mm` with `time`. Either can be null. Two-way. */
  readonly value = model<NasDateRangeValue>(OPEN);
  /** Adds a time to each date. @default false */
  readonly time = input(false, { transform: booleanAttribute });
  /** The earliest date allowed, written like the value. @default undefined */
  readonly min = input<NasDateRangeValue | undefined, unknown>(undefined, { transform: asBound });
  /** The latest date allowed, written like the value. @default undefined */
  readonly max = input<NasDateRangeValue | undefined, unknown>(undefined, { transform: asBound });
  /** Buttons for common ranges. @default [] */
  readonly presets = input<readonly NasDateRangePreset[]>([]);
  /** A name for the range, for screen readers. Not needed inside a field. @default null */
  readonly label = input<string | null>(null);
  /** The test ID. The inputs are `{id}-from` and `{id}-to`, and a button is `{id}-preset-{preset id}`. @default null */
  readonly testId = input<string | null>(null);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly kit = inject(NAS_UI_KIT);
  protected readonly words = injectWords('dateRange', { from: 'From', to: 'To', order: 'To is before From', presets: 'Ranges' });
  private readonly baseId = inject(NasIds).next('nas-date-range');
  protected readonly fromId = `${this.baseId}-from`;
  protected readonly toId = `${this.baseId}-to`;
  protected readonly orderId = `${this.baseId}-order`;
  protected readonly type = computed(() => (this.time() ? 'datetime-local' : 'date'));
  /** The range as the boxes draw it: a form may hand the control null, which is an open range. */
  protected readonly range = computed(() => this.value() ?? OPEN);
  /** What the person typed, read as a range; a half-typed end is an error the form hears too. */
  private readonly typed = transformedValue<NasDateRangeValue, Typed>(this.value, {
    parse: ({ range, half }) => ({
      value: range === this.range() ? undefined : range,
      error: half.length > 0 ? { kind: 'parse' } : undefined,
    }),
    format: (range) => ({ range: range ?? OPEN, half: [] }),
  });
  /** A bound as the box takes it: a date alone, or the day's first or last minute with a time. */
  protected readonly least = computed(() => this.bound(this.min()?.from ?? undefined, 'T00:00'));
  protected readonly most = computed(() => this.bound(this.max()?.to ?? undefined, 'T23:59'));
  /** Whether the end date is before the start date. */
  readonly order = computed(() => {
    const { from, to } = this.range();
    return !!from && !!to && to < from;
  });
  protected readonly ids = computed(() => ({
    from: testIdOf(this.testId(), 'from'),
    to: testIdOf(this.testId(), 'to'),
  }));
  protected readonly presetId = (preset: NasDateRangePreset) => testIdOf(this.testId(), `preset-${preset.id}`);
  private readonly group = viewChild.required<ElementRef<HTMLElement>>('group');
  private readonly fromBox = viewChild.required<ElementRef<HTMLInputElement>>('from');
  private readonly toBox = viewChild.required<ElementRef<HTMLInputElement>>('to');

  constructor() {
    super();
    // A range the program set, over a date half typed: the box still holds the half, which its `value` does not show as a change.
    afterRenderEffect(() => {
      const { range, half } = this.typed();
      const boxes = { from: this.fromBox().nativeElement, to: this.toBox().nativeElement };
      for (const end of ['from', 'to'] as const) {
        if (boxes[end].validity?.badInput && !half.includes(end)) boxes[end].value = range[end] ?? '';
      }
    });
  }

  /** The From input. */
  override focusTarget(): HTMLElement | null {
    return this.fromBox().nativeElement;
  }

  /** The element that a field's label names. */
  labelTarget(): HTMLElement | null {
    return this.group().nativeElement;
  }

  protected override parseErrors(): readonly NasFieldError[] {
    return this.typed.parseErrors();
  }

  /** Whether a box is where the shown error is: the half-typed one, else both. */
  protected wrong(end: End): boolean {
    const { half } = this.typed();
    return this.errorShown() && (half.length === 0 || half.includes(end));
  }

  /** The range as a record prints it: each end in the kit's day format, an open end left out. */
  protected override displayText(): string {
    const { from, to } = this.range();
    const show = (end: string | null) => (end ? (this.time() ? this.kit.formats.dateTime(end) : this.kit.formats.day(end)) : '');
    if (!from && !to) return '';
    return `${show(from)} – ${show(to)}`.trim();
  }

  /** Moves focus to the From input. */
  focus(options?: FocusOptions): void {
    this.fromBox().nativeElement.focus(options);
  }

  private bound(day: string | undefined, edge: string): string | null {
    if (!day) return null;
    return this.time() && !day.includes('T') ? `${day}${edge}` : day;
  }

  /** A box's date changed while the person types or picks. */
  protected onInput(end: End, event: Event): void {
    if (this.changeable()) this.take(end, event.target as HTMLInputElement, false);
  }

  /** A box settled on a date: the picker's choice, or the box left. */
  protected onChange(end: End, event: Event): void {
    if (this.changeable()) this.take(end, event.target as HTMLInputElement, true);
  }

  /** After a key, and as the person leaves: a date half typed into an empty box changes no value, so the browser fires no input event. */
  protected onLook(end: End, event: Event): void {
    if (this.changeable()) this.markHalf(end, !!(event.target as HTMLInputElement).validity?.badInput);
  }

  /** Takes a box's date into the range, unless it is only half typed. */
  private take(end: End, box: HTMLInputElement, final: boolean): void {
    const half = !!box.validity?.badInput;
    this.markHalf(end, half);
    if (half) return;
    const { range, half: ends } = this.typed();
    const next = box.value || null;
    const changed = range[end] !== next;
    if (changed) this.typed.set({ range: { ...range, [end]: next }, half: ends });
    if (changed || final) this.noteChange(final);
  }

  private markHalf(end: End, half: boolean): void {
    const { range, half: ends } = this.typed();
    if (ends.includes(end) === half) return;
    this.typed.set({ range, half: half ? [...ends, end] : ends.filter((other) => other !== end) });
  }

  /** A preset sets its whole range, as a person's final choice. */
  protected pick(preset: NasDateRangePreset): void {
    if (!this.changeable()) return;
    const { from, to } = preset.range();
    const now = this.typed();
    if (from === now.range.from && to === now.range.to && now.half.length === 0) return;
    this.typed.set({ range: { from: from ?? null, to: to ?? null }, half: [] });
    this.noteChange(true);
  }

  protected onFocusOut(event: FocusEvent): void {
    if (NasControlState.leaves(this.host, event)) this.noteLeft();
  }

  /** Whether the value can't be changed right now. */
  get valueDisabled(): boolean {
    return !this.changeable();
  }

  /** The labels of the buttons. */
  get choiceWords(): readonly string[] {
    return this.presets().map((preset) => preset.label);
  }

  /** Sets the range from a button's label, or from a text with both dates and a `/` between them. */
  writeValueText(text: string): boolean {
    if (!this.changeable()) return false;
    const preset = this.presets().find((p) => p.id === text || p.label === text);
    if (preset) {
      this.pick(preset);
      this.noteTouched();
      return true;
    }
    const match = /^\s*([0-9T:-]*)\s*\/\s*([0-9T:-]*)\s*$/.exec(text);
    if (!match) return false;
    this.typed.set({ range: { from: match[1] || null, to: match[2] || null }, half: [] });
    this.noteChange(true);
    this.noteTouched();
    return true;
  }
}
