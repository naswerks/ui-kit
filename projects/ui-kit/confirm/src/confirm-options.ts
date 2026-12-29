import type { Signal, TemplateRef } from '@angular/core';

/** The options for a confirmation. */
export interface NasConfirmOptions<T = unknown> {
  /** The heading, such as "Delete the source". */
  readonly heading: string;
  /** The item the action is for, shown next to the heading. */
  readonly context?: string | null;
  /** The question, as text or a template. */
  readonly body?: string | TemplateRef<unknown> | null;
  /** The text on the confirm button, such as "Delete". */
  readonly act: string;
  /** Shows the confirm button in red. */
  readonly danger?: boolean;
  /** The name of an icon to show in the heading. */
  readonly glyph?: string | null;
  /** A list of what else will change. The first five are shown, with a button for the rest. */
  readonly affected?: readonly string[];
  /** A text the user has to type before they can confirm. */
  readonly phrase?: string | null;
  /** Accepts `phrase` in capital or small letters. Without it, the text has to match exactly. */
  readonly phraseAnyCase?: boolean;
  /** Keeps the confirm button disabled until this signal is true or this promise settles, even if it fails. */
  readonly ready?: Signal<boolean> | Promise<unknown> | null;
  // The act itself. The confirmation stays open while it runs (busy, a second press refused, none of its doors closing it), shows
  // its failure inside and stays open for another try, and closes when it succeeds. Without it, the confirmation closes on the
  // press and the caller acts.
  /** The action to run. The dialog stays open while it runs, and shows an error if it fails. Without it, the dialog closes and you act on the result. */
  readonly run?: (() => T | Promise<T>) | null;
  /** The test ID of the dialog. The buttons are `{id}-confirm` and `{id}-cancel`, and the text input is `{id}-phrase`. */
  readonly testId?: string | null;
}

/** Whether the user confirmed, with the result of the action. */
export type NasConfirmOutcome<T = unknown> = { readonly confirmed: true; readonly result: T | undefined } | { readonly confirmed: false };
