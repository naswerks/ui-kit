import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import {
  ɵzoneless as zoneless,
  ɵEN_UNITS as EN_UNITS,
  ɵinjectWords as injectWords,
  ɵmomentOf as momentOf,
  NAS_UI_KIT,
  NasGlyph,
  NasTestId,
} from '@naswerks/ui-kit/core';
import { NasTooltip } from '@naswerks/ui-kit/tooltip';
import { NAS_VALUE_KINDS, isAbsent, type NasValueContext, type NasValueKind, type NasValueKindDef, type NasValueLook } from './value-kinds';

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/**
 * Formats a value, such as a number, date or file size.
 *
 * An absent value is a muted dash, never a zero and never an empty cell; so is a number
 * that is none (`NaN`, `Infinity`). A kind the registry does not hold draws as `text`. The classes are written as attributes, in the
 * registry's order, so a kind's markup is the same bytes wherever it is drawn.
 *
 * Where what a kind shows is a shorter form of the value (hours and minutes, a date's age, a day's whole moment), its exact form
 * is the value's accessible description, never text on the page. A moment (`date`, `day`) is a `<time>` with its `datetime`. An age
 * is measured as the value arrives, and again as the pointer or focus comes onto it.
 */
@Component({
  selector: 'nas-value',
  imports: [NasGlyph, NasTestId, NasTooltip, NgTemplateOutlet],
  templateUrl: './value.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // `title` is an input: written as an attribute, it would stay on the element as the browser's own tooltip.
  host: { '[attr.title]': 'null' },
})
export class NasValue {
  /** The format. @default 'text' */
  readonly kind = input<NasValueKind>('text');
  /** The test ID. @default null */
  readonly testId = input<string | null>(null);
  /** The value. An empty value shows a dash. @default null */
  readonly value = input<string | number | null | undefined>(null);
  /** The unit of a count. @default null */
  readonly unit = input<string | null>(null);
  /** The hover text, for formats that use it. @default null */
  readonly title = input<string | null>(null);

  private readonly kinds = inject(NAS_VALUE_KINDS);
  private readonly kit = inject(NAS_UI_KIT);

  protected readonly absent = computed(() => isAbsent(this.value()));
  private readonly words = injectWords('value', {
    absent: '—',
    ago: (age) => `${age} ago`,
    duration: (hours, minutes, seconds) => `${plural(hours, 'hour')} ${plural(minutes, 'minute')} ${plural(seconds, 'second')}`,
  });
  private readonly units = injectWords('units', EN_UNITS);
  protected readonly absentWord = this.words.absent;

  /** The kind drawn: the one asked for, or `text` for a kind the registry does not hold. */
  protected readonly drawn = computed<NasValueKind>(() => (Object.hasOwn(this.kinds, this.kind()) ? this.kind() : 'text'));
  protected readonly def = computed<NasValueKindDef>(() => this.kinds[this.drawn()] ?? this.kinds['text']!);

  /** The moment an age is measured from: when this value arrived, or when a person last came to it. */
  private readonly now = linkedSignal({ source: this.value, computation: () => Date.now() });
  private readonly context = computed<NasValueContext>(() => ({
    unit: this.unit() || null,
    title: this.title(),
    formats: this.kit.formats,
    units: this.units,
    ago: this.words.ago,
    duration: this.words.duration,
    now: this.now(),
  }));

  protected readonly look = computed<NasValueLook>(() => {
    const look = this.def().look;
    return typeof look === 'function' ? look(this.context().unit) : look;
  });

  /** The words shown; empty where the value is not one its kind reads. */
  protected readonly text = computed(() =>
    this.absent() ? '' : (this.def().format(this.value() as string | number, this.context()) ?? ''),
  );
  /** The hover, for a kind that has one (a kind may read the use's `title` for it). */
  protected readonly hover = computed(() =>
    this.absent() ? null : (this.def().hover?.(this.value() as string | number, this.context()) ?? null),
  );
  /** The exact form, for a kind that shows a shorter one: the value's accessible description. */
  protected readonly exact = computed(() =>
    this.absent() ? null : (this.def().exact?.(this.value() as string | number, this.context()) ?? null),
  );
  /** The unit drawn: the use's word, else the kind's own; none for a kind with no unit. */
  protected readonly unitWord = computed(() => (this.look().unit ? (this.context().unit ?? this.look().word ?? null) : null));
  /** A moment's machine form (`datetime`); null where the value is no date. */
  protected readonly iso = computed(() => {
    const v = this.value();
    if (!this.def().time || (typeof v !== 'string' && typeof v !== 'number')) return null;
    const at = momentOf(v);
    return at ? (zoneless(v) ?? at.toISOString()) : null;
  });

  /** A person comes to the value, by the pointer or by focus: its age is measured again. */
  protected onCome(): void {
    this.now.set(Date.now());
  }
}
