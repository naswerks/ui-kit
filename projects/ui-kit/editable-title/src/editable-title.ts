import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  effect,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { injectCoarsePointer, NasGlyph, NasTestId, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasTooltip } from '@naswerks/ui-kit/tooltip';

/** The size of the title. */
export type NasTitleSize = 'lg' | 'md' | 'sm' | 'band';

/** Each size's type. */
export const NAS_TITLE_TEXT: Readonly<Record<NasTitleSize, string>> = {
  lg: 'text-2xl font-bold',
  md: 'text-lg font-bold',
  sm: 'text-base font-semibold',
  band: 'text-sm font-semibold',
};

/**
 * Whether a key belongs to an input method that is composing text: its Enter takes the words it offers and its Escape drops them,
 * and neither is the field's. Safari ends the composition before that Enter, which it marks by the key code 229 alone.
 */
const composing = (event: KeyboardEvent): boolean => event.isComposing || event.keyCode === 229;

/**
 * A title that users can click to rename.
 *
 * At rest the title is a button that looks like the title, the pencil at its end on hover
 * and focus (always on a touch screen), and its accessible name says what it does ("Rename {name}"); a cut name is whole on its
 * tooltip. Pressed, a field opens in place at the title's size, its text selected:
 *
 * - **Enter saves, Escape cancels, clicking away saves.** No Save and no Cancel button; a touch screen, which has no Escape,
 *   carries one small cancel.
 * - **An unchanged name emits nothing; a blank one emits `null`.**
 * - **While the write is out the field is busy**; a refusal keeps the field open with its words under it; the write answering
 *   with no refusal closes it.
 * - **`canEdit` false:** the name is plain text.
 * - **The name moves under an open field** (another record opened): the field closes on the new name, so a save never writes one
 *   record's draft onto another.
 *
 * It holds no store: the page writes the name its own way on `save`.
 */
@Component({
  selector: 'nas-editable-title',
  imports: [NasGlyph, NasTestId, NasTooltip],
  templateUrl: './editable-title.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'hostClass()' },
})
export class NasEditableTitle {
  /** The title. */
  readonly value = input.required<string>();
  /** Whether the user can rename it. @default true */
  readonly canEdit = input(true, { transform: booleanAttribute });
  /** Whether the new name is being saved. @default false */
  readonly busy = input(false, { transform: booleanAttribute });
  /** The error message, if the new name was rejected. @default null */
  readonly refusal = input<string | null>(null);
  /** The size. @default 'md' */
  readonly size = input<NasTitleSize>('md');
  /** A label for the input, for screen readers. @default 'Name' */
  readonly label = input('Name');
  /** The test ID. The input is `{id}-input` and the cancel button is `{id}-cancel`. @default null */
  readonly testId = input<string | null>(null);

  /** The new name, or null if it's blank. Doesn't fire if nothing changed. */
  readonly save = output<string | null>();

  protected readonly words = injectWords('editableTitle', {
    rename: (title) => `Rename ${title}`,
    cancel: 'Cancel rename',
    refused: 'Could not rename:',
  });
  private readonly coarse = injectCoarsePointer();
  /** A touch screen has no Escape: the field carries its own cancel. */
  protected readonly touch = computed(() => this.coarse());

  protected readonly editing = signal(false);
  protected readonly draft = signal('');
  /** A save was asked for since the field opened: only then is a refusal this field's to show. */
  private readonly asked = signal(false);
  /** A save is waiting for the page's answer (`busy` to fall). */
  private readonly awaiting = signal(false);

  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  private readonly cancelButton = viewChild<ElementRef<HTMLButtonElement>>('cancelButton');

  protected readonly hostClass = computed(() => `flex min-w-0 max-w-full ${NAS_TITLE_TEXT[this.size()]}`);
  private readonly nameButton = viewChild<ElementRef<HTMLButtonElement>>('name');
  /** The name the field opened on: a different one arriving while it is open (and no save is out) closes it. */
  private openedOn = '';
  /** The field closed while it held the focus: the name takes it back, so the keyboard is never dropped on the page. */
  private readonly refocus = signal(false);

  protected readonly shownRefusal = computed(() => (this.editing() && this.asked() ? this.refusal() : null));
  protected readonly fieldId = computed(() => testIdOf(this.testId(), 'input'));
  protected readonly cancelId = computed(() => testIdOf(this.testId(), 'cancel'));

  constructor() {
    this.closeOnMovedName();
    // The two that move focus write the page, so they run after the render that drew what they focus. The field opens with its
    // text selected, once per opening; the name takes the focus back when the field closed holding it.
    afterRenderEffect(() => {
      const el = this.field()?.nativeElement;
      if (!el || !this.editing()) return;
      untracked(() => {
        el.focus();
        el.select();
      });
    });
    afterRenderEffect(() => {
      const button = this.nameButton()?.nativeElement;
      if (!button || !this.refocus()) return;
      untracked(() => {
        this.refocus.set(false);
        button.focus();
      });
    });
    // The page answered the save (its `busy` fell): no refusal closes the field; a refusal keeps it, with its words under it,
    // unless the page has moved on to another name, whose field this no longer is. A page that sets no `busy` closes the field at
    // once. A falling edge, not a state, so it stays an effect.
    effect(() => {
      const awaiting = this.awaiting();
      const busy = this.busy();
      const refusal = this.refusal();
      if (!awaiting || busy) return;
      untracked(() => {
        this.awaiting.set(false);
        if (refusal === null || this.value() !== this.openedOn) this.close();
      });
    });
  }

  /** The name moved under an open field, and no save of this field's is out. */
  private closeOnMovedName(): void {
    effect(() => {
      const value = this.value();
      untracked(() => {
        if (this.editing() && !this.awaiting() && value !== this.openedOn) this.cancel();
      });
    });
  }

  protected start(): void {
    if (!this.canEdit()) return;
    this.openedOn = this.value();
    this.draft.set(this.value());
    this.asked.set(false);
    this.awaiting.set(false);
    this.editing.set(true);
  }

  protected onInput(text: string): void {
    this.draft.set(text);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (composing(event)) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      this.commit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.cancel();
    }
  }

  /** Clicking away saves, unless the click was the field's own cancel. */
  protected onBlur(event: FocusEvent): void {
    if (event.relatedTarget !== null && event.relatedTarget === this.cancelButton()?.nativeElement) return;
    if (this.editing() && !this.busy()) this.commit();
  }

  protected cancel(): void {
    this.awaiting.set(false);
    this.close();
  }

  private close(): void {
    const el = this.field()?.nativeElement;
    this.refocus.set(!!el && el.ownerDocument.activeElement === el);
    this.editing.set(false);
  }

  private commit(): void {
    if (!this.editing() || this.busy()) return;
    const name = this.draft().trim();
    if (name === this.value().trim()) {
      this.close();
      return;
    }
    this.asked.set(true);
    this.awaiting.set(true);
    this.save.emit(name.length === 0 ? null : name);
  }
}
