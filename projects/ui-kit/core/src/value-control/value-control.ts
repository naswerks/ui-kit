import { InjectionToken } from '@angular/core';

// A control that holds a value and is not a native `<input>` or `<select>`: each value control of the `@naswerks/ui-kit/forms/*` entries (the
// select, the multi-select, the combobox and the config field) provides itself under `NAS_VALUE_CONTROL` on its own element.
// Whatever acts on a control by its element (a test, an automation, an assistant) sets it through here, and the control takes the
// same path a person's pick takes: its `committed` and `touch` outputs fire as for a person. It lives in the main entry, apart
// from the pickers, so a reader of it never loads the picker engine.
/** A form control that other code can set, such as a test or an assistant. It then acts as if a user had made the change. */
export interface NasValueControl {
  /** Whether the value can't be changed right now. */
  readonly valueDisabled: boolean;
  /** Sets the value from a text. Returns false if nothing matches. */
  writeValueText(text: string): boolean;
  /** The labels of the options that can be picked. */
  readonly choiceWords: readonly string[];
}

/** The token for finding a form control by its element. */
export const NAS_VALUE_CONTROL = new InjectionToken<NasValueControl>('NAS_VALUE_CONTROL');
