---
title: 'Utilities'
description: 'Small helpers for your own components: focus, scrolling, IDs, screen size and dialogs.'
order: 5
keywords:
  - 'click outside'
  - 'dismiss'
  - 'close'
  - 'details'
  - 'menu'
  - 'disclosure'
  - 'scroll'
  - 'log'
  - 'chat'
  - 'follow'
  - 'tail'
  - 'dialog'
  - 'modal'
  - 'inert'
  - 'top layer'
  - 'live region'
  - 'toast over a dialog'
  - 'responsive'
  - 'media query'
  - 'breakpoint'
  - 'touch'
  - 'signal'
  - 'ids'
  - 'ssr'
  - 'hydration'
  - 'unique id'
  - 'aria'
  - 'describedby'
  - 'labelledby'
  - 'accessibility'
  - 'testing'
  - 'test id'
  - 'data-testid'
  - 'auto close'
  - 'follow bottom'
  - 'nasfloating'
  - 'screen size signals'
  - 'nasids'
  - 'aria ids'
api:
  - 'NasClickOutside'
  - 'NasAutoClose'
  - 'NasFollowBottom'
  - 'NasFloating'
  - 'NasLiveRegion'
  - 'injectMinWidth'
  - 'injectCoarsePointer'
  - 'injectShortScreen'
  - 'NasIds'
  - 'NasAriaIds'
  - 'addAriaIds'
  - 'removeAriaIds'
  - 'NasAriaIdList'
  - 'NasTestId'
  - 'testIdOf'
  - 'testIdKey'
parts:
  - name: 'live-region'
    desc: 'The element that announces messages.'
  - name: 'live-polite'
    desc: 'The part that waits until the screen reader is free.'
  - name: 'live-assertive'
    desc: 'The part that interrupts, for errors.'
kind: 'part'
since: '0.1.0'
card:
  example: 'click-outside-panel'
---

## Click outside

Tells you when the user clicks outside an element.

Use it for panels you build yourself. The kit's own dropdowns and popovers already close when you click outside them. It's still
`experimental`, so it may change.

```example
click-outside-panel
```

## Overlays from another library

The kit's dropdowns and popovers close when the user clicks outside them. A list that another library draws at the end of the page counts as
outside, even when it was opened from inside a popover. Add `data-nas-overlay` to that list. A click in it then leaves the popover open, and
Escape goes to the list first.

```html
<div class="other-library-list" data-nas-overlay>…</div>
```

Put it on the element the other library draws while the list is open. If the element stays on the page, set `hidden` on it while the list is
closed.

## Auto close

Closes a details menu when the user clicks outside it or presses Escape.

```example
auto-close-menu
```

## Follow bottom

Keeps a list scrolled to the newest line, such as in a log or chat.

Start the log, then scroll up. It stops following until you scroll back down.

```example
follow-bottom-log
```

Use `nasFollowBottomSlack` to set how far the user has to scroll up before it stops.

## NasFloating

Keeps toasts, banners and your own elements usable while a dialog is open.

Browsers block everything outside a modal dialog, also things that are drawn on top of it. The kit solves this by moving toasts and banners into
the open dialog, and back when it closes. You only need `NasFloating` for elements you build yourself.

### Keep your own element usable

```ts
import { DestroyRef, Directive, ElementRef, afterNextRender, inject } from '@angular/core';
import { NasFloating } from '@naswerks/ui-kit';

/** A status bar of your own that stays usable over an open dialog. */
@Directive({ selector: '[appStatusBar]' })
export class StatusBar {
  constructor() {
    const bar = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const floating = inject(NasFloating);
    let stop: (() => void) | null = null;
    afterNextRender(() => (stop = floating.follow(bar))); // in a browser only
    inject(DestroyRef).onDestroy(() => stop?.()); // back to its own place, followed no more
  }
}
```

The element keeps its focus when it moves.

### Announce a message

Call `announce(message, assertive, element)` to have screen readers read a message, also while a dialog is open. `element` has to contain a
`<nas-live-region />`, which is used when no dialog is open. If you build your own `<dialog>`, add a `<nas-live-region />` to it too.

## Screen size signals

Signals for the window size and the type of pointer.

If a Tailwind class such as `md:flex` can do the job, use that instead. On the server, these signals act like a desktop with a mouse.

```ts
import { Component } from '@angular/core';
import { injectCoarsePointer, injectMinWidth, injectShortScreen } from '@naswerks/ui-kit';

@Component({
  selector: 'app-board',
  template: `
    @if (wide() && !short()) {
      <p>Every column, side by side.</p>
    } @else {
      <p>One column at a time.</p>
    }
    <p>{{ touch() ? 'Press and hold a card to move it.' : 'Drag a card to move it.' }}</p>
  `,
})
export class Board {
  protected readonly wide = injectMinWidth('md'); // Tailwind's md, 48rem
  protected readonly touch = injectCoarsePointer();
  protected readonly short = injectShortScreen(); // a touch screen held sideways
}
```

## NasIds

Creates unique IDs that match between the server and the browser.

The kit uses it for all its own IDs. Use it in your components if they need an ID and your app uses server rendering.

Create the ID in a field, not later in a method. That way, the browser finds the same ID the server used.

```ts
import { Component, inject } from '@angular/core';
import { NasIds } from '@naswerks/ui-kit';

@Component({
  selector: 'app-hint-field',
  template: `<input class="input" [attr.aria-describedby]="hintId" />
    <p [id]="hintId">Three letters or more.</p>`,
})
export class HintField {
  protected readonly hintId = inject(NasIds).next('app-hint'); // 'app-hint-1', then 'app-hint-2', …
}
```

## ARIA IDs

Connects elements for screen readers without removing IDs that are already there.

`aria-describedby`, `aria-labelledby` and `aria-controls` can hold several IDs, and more than one component may add to the same one. These helpers only add and remove their own.

### In a template

Pass one ID or a list. Pass `null` to remove them.

```ts
import { Component, input } from '@angular/core';
import { NasAriaIds } from '@naswerks/ui-kit';

@Component({
  selector: 'app-name-field',
  imports: [NasAriaIds],
  template: `
    <div class="fieldset">
      <label class="fieldset-legend" for="name">Name</label>
      <input id="name" class="input" aria-describedby="name-hint" [nasDescribedBy]="error() ? 'name-error' : null" />
      <p id="name-hint">As it prints on the invoice.</p>
      @if (error()) {
        <p id="name-error">{{ error() }}</p>
      }
    </div>
  `,
})
export class NameField {
  readonly error = input<string | null>(null);
}
```

### In code

```ts
import { addAriaIds, removeAriaIds } from '@naswerks/ui-kit';

export function markWrong(field: HTMLInputElement, wrong: boolean): void {
  if (wrong) {
    addAriaIds(field, 'aria-describedby', ['name-error']); // 'name-hint name-error'
  } else {
    removeAriaIds(field, 'aria-describedby', ['name-error']); // 'name-hint'
  }
}
```

## Test ID

Adds a test ID to your own elements.

It uses `data-testid`, or the attribute you set with `provideUiKit({ testIdAttribute })`. Your elements then always match the kit's components.

```html
<button type="button" class="btn" [nasTestId]="'save'">Save</button>
```

### In code

```ts
import { testIdKey, testIdOf } from '@naswerks/ui-kit';

testIdOf('plan', 'panel'); // 'plan-panel', a part's piece under its id
testIdOf(null, 'panel'); // null: no id, no piece
testIdKey('north west'); // 'north_west', a key as a piece's suffix
```

## Keyboard

Escape closes the menu. Add `nasAutoCloseFocus` to also close it when focus moves away, and to return focus to the button.

## Accessibility

**Click outside.** It only handles clicks. Close your panel on Escape too, and set `aria-expanded` on the button that opens it.

**Auto close.** The `<details>` element keeps its own role, so screen readers treat it as usual.

**Follow bottom.** It only changes the scroll position. If screen readers should announce new lines, add `role="log"` to the list.

**NasFloating.** Normal messages wait their turn, and errors are read right away.
