import { InjectionToken, computed, signal, type Signal } from '@angular/core';

/** An error, with its kind and an optional message. */
export interface NasFieldError {
  readonly kind: string;
  readonly message?: string;
}

/** The state of a control, as the field shows it. */
export interface NasFieldStatus {
  readonly required: boolean;
  readonly invalid: boolean;
  /** Whether the user has left the control. */
  readonly touched: boolean;
  /** Whether the user has changed the value. */
  readonly dirty: boolean;
  readonly disabled: boolean;
  /** Whether the control is read-only. */
  readonly readonly?: boolean;
  readonly errors: readonly NasFieldError[];
  /** Why the control is disabled. */
  readonly disabledReasons: readonly string[];
  /** The value as text, for the preview and read-only states. */
  readonly displayText: string;
}

/** A field, as its control sees it. */
export interface NasFieldFrame {
  /** Whether the field shows an error. */
  readonly errorShown: Signal<boolean>;
}

// The field frames that read a control now. A control holds one of these as its `fieldFrames`, and each frame that reads the control
// adds itself: a frame around the control that reads another one, or none, has no say in whether this one looks wrong.
/** The fields that use a control. */
export class NasFieldFrames {
  private readonly reading = signal<readonly NasFieldFrame[]>([]);

  /** Whether a field shows the control's error, or null if there is no field. */
  readonly errorShown = computed(() => {
    const reading = this.reading();
    return reading.length > 0 ? reading.some((frame) => frame.errorShown()) : null;
  });

  /** Registers a field and returns a function that removes it. */
  add(frame: NasFieldFrame): () => void {
    this.reading.update((all) => [...all, frame]);
    return () => this.reading.update((all) => all.filter((each) => each !== frame));
  }
}

/** What a field reads from the control inside it. Provide it from your own control so it works in a field. */
export interface NasFieldControl {
  /** The state of the control. */
  readonly fieldStatus: Signal<NasFieldStatus>;
  /** The element that gets focus. The label points to it. */
  focusTarget(): HTMLElement | null;
  /** The element around several inputs, for the label to name as a group. */
  labelTarget?(): HTMLElement | null;
  /** Tells the control when the field shows an error. */
  readonly fieldFrames?: NasFieldFrames;
  /** Clears the value. Leave it out if the control can't be cleared. */
  clear?(): void;
}

/** The token that connects your own control to a field. */
export const NAS_FIELD_CONTROL = new InjectionToken<NasFieldControl>('NAS_FIELD_CONTROL');
