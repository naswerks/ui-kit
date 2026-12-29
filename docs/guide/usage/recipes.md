---
title: 'Recipes'
description: 'Examples for common tasks that combine a few components.'
order: 3
keywords:
  - 'recipes'
  - 'examples'
  - 'dialog service'
  - 'confirm delete'
  - 'compact'
  - 'tabs in url'
  - 'icons'
  - 'disabled button'
  - 'form errors'
  - 'workspace tabs'
  - 'open pages'
  - 'browser tabs'
  - 'close tab'
  - 'reorder tabs'
  - 'command palette'
  - 'keyboard shortcut'
---

## Open a dialog from code

Usually you put a dialog in your template and call `show()`. If a service needs to open one and wait for the result, you can create the
dialog in code:

```example
guide-recipes-dialog
```

`ask()` returns a promise with the result, or `null` if the user cancels.

## Confirm before deleting

Wrap [`NasConfirm`](../../components/feedback/confirmation.md) in a small service so every delete in your app asks the same way:

```example
guide-recipes-confirm
```

## Make an area more compact

Set daisyUI's `--size-field` to shrink the controls in one area, and use `provideUiKit` to shrink their lists:

```example
guide-recipes-compact
```

Keep rows that contain a control at least 40px tall, so they're still easy to tap.

## Keep the open tab in the URL

Give the tabs a `queryParam`. The open tab is then part of the URL, so users can share the link and use the Back button:

```ts
import { Component, signal } from '@angular/core';
import { NasTabPanel, NasTabs, type NasTab } from '@naswerks/ui-kit';

@Component({
  selector: 'app-customer-page',
  imports: [NasTabPanel, NasTabs],
  template: `
    <nas-tabs #row label="Customer" queryParam="tab" [tabs]="tabs" [(active)]="tab" />
    <section [nasTabPanel]="row">
      @switch (tab()) {
        @case ('orders') {
          <p>Every order, the newest first.</p>
        }
        @default {
          <p>Who they are and how to reach them.</p>
        }
      }
    </section>
  `,
})
export class CustomerPage {
  protected readonly tabs: readonly NasTab[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'orders', label: 'Orders', count: 12 },
  ];
  protected readonly tab = signal<string | null>(null);
}
```

## Use your own icons

Replace any of the kit's [icons](../../components/data/icon.md) by name:

```ts
import { Component } from '@angular/core';
import { provideUiKit } from '@naswerks/ui-kit';

@Component({
  selector: 'app-close-icon',
  template: `<svg viewBox="0 0 16 16" class="block h-full w-full" fill="none" stroke="currentColor">
    <path d="M3 3l10 10M13 3L3 13" />
  </svg>`,
})
export class CloseIcon {}

export const appConfig = {
  providers: [provideUiKit({ glyphs: { close: CloseIcon } })],
};
```

## Explain a disabled button

A button with `disabled` can't get focus, so keyboard users never see its tooltip. Use `aria-disabled` and ignore the click instead:

```example
guide-recipes-disabled
```

## Keep page titles in one place

Define the title and breadcrumbs of every page once, and pass them to your [page layouts](../../components/layout/page-layouts.md#list-frame):

```ts
import { Component } from '@angular/core';
import type { NasBreadcrumb } from '@naswerks/ui-kit';
import { NasListFrame } from '@naswerks/ui-kit/layouts';

interface Page {
  readonly heading: string;
  readonly trail: readonly NasBreadcrumb[];
}

export const PAGES = {
  invoices: { heading: 'Invoices', trail: [] },
  drafts: { heading: 'Drafts', trail: [{ label: 'Invoices', route: '/invoices' }, { label: 'Drafts' }] },
} satisfies Record<string, Page>;

@Component({
  selector: 'app-drafts-page',
  imports: [NasListFrame],
  template: `<nas-list-frame [heading]="page.heading" [breadcrumbs]="page.trail"><p>The drafts go here.</p></nas-list-frame>`,
})
export class DraftsPage {
  protected readonly page = PAGES.drafts;
}
```

## Show an error for the whole form

When a form fails to submit, show what went wrong at the top. `aria-describedby` connects the message to the form for screen readers:

```example
guide-recipes-form-error
```

## Allow scrolling behind a dialog

daisyUI stops the page from scrolling while a dialog is open. To turn that off, change your daisyUI import:

```css
@plugin "daisyui" {
  exclude: rootscrolllock;
}
```

## A panel beside the page

An assistant, a chat or a list of filters can stay next to every page. Put a [splitter](../../components/layout/splitter.md) in the
[app shell](../../components/layout/app-shell.md) with the panel on one side and your pages on the other:

- `storageKey` remembers the width the user chose, and `presets` adds sizes with a name to the divider's menu.
- `collapsed` hides the panel. The page keeps everything it has, because it's never removed.
- On a phone there's no room for both. Hide the panel there and open the same content in a
  [side panel](../../components/overlays/side-panel.md), which covers the page.

```example
guide-recipes-panel
```

In the app shell, the splitter fills the page area and each side scrolls by itself:

<!-- code
  readonly shown = () => true;
-->

```html
<nas-shell>
  <nas-splitter class="h-full" storageKey="app.assistant" [size]="30" [collapsed]="shown() ? null : 'start'">
    <aside split-start aria-label="Assistant">The panel</aside>
    <div split-end><router-outlet /></div>
  </nas-splitter>
</nas-shell>
```

## A page of links

For a page that only links to other pages, such as a settings menu, use the
[dashboard layout](../../components/layout/page-layouts.md#dashboard-frame) with a card for each link. Each card is an `<a>` with daisyUI's
`card` class:

```example
guide-recipes-links
```

## Workspace tabs

Some apps let users keep several pages open at once. You can build that with the [tabs](../../components/navigation/tabs.md), a
[menu](../../components/actions/menu.md) and [`nasReorderTabs`](../../components/data/reorder-list.md):

```ts
import { Component, ElementRef, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { NasTabEnd, NasTabs, type NasTab } from '@naswerks/ui-kit';
import { NasMenu } from '@naswerks/ui-kit/forms/menu';
import { NasReorderTabs, type NasTabMoved } from '@naswerks/ui-kit/lists/reorder';

@Component({
  selector: 'app-workspace-bar',
  imports: [NasMenu, NasReorderTabs, NasTabEnd, NasTabs],
  template: `
    <div class="flex items-center gap-1">
      <nas-tabs
        class="min-w-0 flex-1"
        label="Open pages"
        nasReorderTabs
        [tabs]="open()"
        [active]="current()"
        (activeChange)="go($event)"
        (moved)="move($event)"
        (keydown)="onKeydown($event)"
      >
        <ng-template nasTabEnd let-tab>
          <button
            type="button"
            class="btn btn-ghost btn-xs btn-square"
            tabindex="-1"
            aria-hidden="true"
            [title]="'Close ' + tab.label"
            (click)="close(tab.id)"
          >
            ×
          </button>
        </ng-template>
      </nas-tabs>
      <nas-menu label="All open pages" [items]="menuItems()" (picked)="go($event)" />
      <button type="button" class="btn btn-ghost btn-sm" (click)="newPage()">New page</button>
    </div>
  `,
})
export class WorkspaceBar {
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** The open pages: each tab's id is its address. */
  protected readonly open = signal<readonly NasTab[]>([]);
  /** The page a person is on. */
  protected readonly current = signal(this.router.url);
  protected readonly menuItems = computed(() => this.open().map((tab) => ({ id: tab.id, label: tab.label })));

  constructor() {
    if (this.router.navigated) this.arrive();
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.arrive());
  }

  /** The address moved, by a tab, a link or Back: the page it names has a tab, and that tab is the open one. */
  private arrive(): void {
    const id = this.router.url;
    if (!this.open().some((tab) => tab.id === id)) this.open.update((tabs) => [...tabs, { id, label: this.titleOfPage() }]);
    this.current.set(id);
  }

  /** The title the page's route declares. */
  private titleOfPage(): string {
    let route = this.router.routerState.snapshot.root;
    while (route.firstChild) route = route.firstChild;
    return route.title ?? this.router.url;
  }

  protected async go(id: string | null): Promise<void> {
    if (!id) return;
    this.current.set(id);
    if (await this.router.navigateByUrl(id)) return;
    // The page asked the person to stay, with what they typed unsaved. The row draws the pressed tab first, then goes back.
    afterNextRender(() => this.current.set(this.router.url), { injector: this.injector });
  }

  protected newPage(): void {
    void this.router.navigateByUrl('/new');
  }

  protected move({ from, to }: NasTabMoved): void {
    const next = [...this.open()];
    next.splice(to, 0, ...next.splice(from, 1));
    this.open.set(next);
  }

  /** Closes a tab. The one a person is on goes to its neighbor first, or to the start page, so nobody is left on a closed tab's page. */
  protected async close(id: string): Promise<void> {
    if (id === this.current()) {
      const tabs = this.open();
      const at = tabs.findIndex((tab) => tab.id === id);
      const next = tabs[at + 1] ?? tabs[at - 1];
      if (!(await this.router.navigateByUrl(next?.id ?? '/'))) return; // the page asked to stay: so does its tab
    }
    this.open.update((tabs) => tabs.filter((tab) => tab.id !== id));
  }

  /** Delete on a tab closes it, the keyboard's way to the close mark beside it, and focus goes on to the open tab. */
  protected async onKeydown(event: KeyboardEvent): Promise<void> {
    const id = (event.target as HTMLElement).getAttribute('data-tab');
    if (event.key !== 'Delete' || !id) return;
    await this.close(id);
    afterNextRender(() => this.host.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus(), { injector: this.injector });
  }
}
```

Each tab's ID is the URL of its page, so clicking a tab, following a link and pressing Back all work the same way. The tab's label comes from
the route's `title`.

- **Closing tabs.** Users can click the close icon, or press Delete on the focused tab. Closing the current tab opens the one next to it.
- **Finding a tab.** The menu at the end lists every open page, which helps when there are too many to fit.
- **Reordering.** Users can drag a tab, or move the focused one with Alt, Shift and an arrow key.
- **Saving.** To bring the tabs back on the next visit, save `open()` in local storage or on your server.

## Command palette

A [combobox](../../components/forms/combobox.md) in a [dialog](../../components/overlays/dialog.md) that opens with Ctrl+K, or
Command+K on a Mac:

```ts
import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { NasDialog } from '@naswerks/ui-kit';
import { NasCombobox } from '@naswerks/ui-kit/forms/combobox';
import type { NasOption } from '@naswerks/ui-kit/forms/common';

@Component({
  selector: 'app-command-palette',
  imports: [NasCombobox, NasDialog],
  template: `
    <nas-dialog heading="Go to" size="sm" (closed)="text.set('')">
      <nas-combobox label="Page" placeholder="Type a page's name" [options]="pages" [(value)]="text" (picked)="go($event)" />
    </nas-dialog>
  `,
  host: { '(document:keydown.control.k)': 'open($event)', '(document:keydown.meta.k)': 'open($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandPalette {
  private readonly router = inject(Router);
  private readonly dialog = viewChild.required(NasDialog);
  private readonly box = viewChild.required(NasCombobox);

  protected readonly text = signal('');
  protected readonly pages: readonly NasOption<string>[] = [
    { value: '/invoices', label: 'Invoices', group: 'Billing' },
    { value: '/customers', label: 'Customers', group: 'Billing' },
    { value: '/settings/profile', label: 'Profile', group: 'Settings' },
  ];

  protected open(event: Event): void {
    event.preventDefault();
    this.dialog().show();
    this.box().focus();
  }

  protected go(page: NasOption<string>): void {
    this.dialog().close();
    void this.router.navigateByUrl(page.value);
  }
}
```

Add `<app-command-palette />` once, in your root component. To search on your server, pass the combobox `suggest` instead of `options`.
