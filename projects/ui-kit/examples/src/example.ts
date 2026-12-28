import type { Provider, Type } from '@angular/core';

// What an example shows before it runs: its own rendered markup (`markup`); the markup of another example of the same part, a
// resting state it names (`rest`), for one whose markup is a moment (an open list); or a sized frame (`frame`), for one that
// needs a browser to lay out.
/** What to show before the example loads: its HTML, the HTML of another example (`rest`), or an empty space of a set height. */
export type NasExamplePoster =
  { readonly kind: 'markup' } | { readonly kind: 'rest'; readonly example: string } | { readonly kind: 'frame'; readonly height: string };

/** One example, with its source code. */
export interface NasExample {
  /** The unique ID of the example. */
  readonly id: string;
  readonly name: string;
  /** A short caption. */
  readonly caption?: string;
  /** The inputs to set on the component. */
  readonly inputs?: Readonly<Record<string, unknown>>;
  /** The example's own component, if it needs one. */
  readonly component?: Type<unknown>;
  /** The providers the example needs. */
  readonly providers?: readonly Provider[];
  readonly poster: NasExamplePoster;
  readonly source: string;
}

/** A component and its examples. */
export interface NasExampleEntry {
  /** The ID of the component's page, such as `select`. */
  readonly id: string;
  /** The component. */
  readonly component: Type<unknown>;
  /** A short description of the component. */
  readonly description: string;
  readonly examples: readonly NasExample[];
}
