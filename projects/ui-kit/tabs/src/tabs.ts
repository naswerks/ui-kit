import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  TemplateRef,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChild,
  effect,
  forwardRef,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import {
  NAS_UI_KIT,
  NAS_VALUE_CONTROL,
  NasAriaIds,
  NasGlyph,
  NasIds,
  NasTestId,
  testIdKey,
  testIdOf,
  type NasValueControl,
  ɵinjectWords as injectWords,
} from '@naswerks/ui-kit/core';

/** A tab, with a label and an optional count. */
export interface NasTab {
  readonly id: string;
  readonly label: string;
  readonly count?: number | null;
  readonly tone?: 'warning' | 'error' | null;
}

// Where the tabs sit decides their look: `lift` over the one card the open tab shows (a record page's sections, a side rail), the
// open tab joined to that card; `border` over a well of cards or inside a row's details, the open tab underlined.
/** The style of the tabs: `lift` above a card, or `border` anywhere else. */
export type NasTabsVariant = 'border' | 'lift';

/** What the template can use: the tab. */
export interface NasTabEndContext {
  readonly $implicit: NasTab;
}

// `ng-template[nasTabEnd]` — drawn beside each tab, after it and never inside it: a host's own mark for a tab, such as a workspace
// tab bar's close mark. A tab is one control; a button inside it would be a control in a control. The template's context is the tab.
/** Your own content next to each tab, such as a close button. */
@Directive({ selector: 'ng-template[nasTabEnd]' })
export class NasTabEnd {
  /** The template for each tab. */
  readonly template = inject<TemplateRef<NasTabEndContext>>(TemplateRef);
}

/**
 * Tabs that switch between sections of a page.
 *
 * The host draws the open
 * tab's panel itself (an `@switch` on the open tab) on one element of its own that it marks `[nasTabPanel]="tabs"`, so a panel keeps
 * its own markup, sits wherever the page's layout puts it, and nothing is projected twice. `active` is two-way. Unset, or an id no tab
 * has (an old address, a tab taken away), the row opens its first tab and leaves `active` as it is, so a tab that arrives later
 * still opens: draw the first tab's panel in the `@switch`'s `@default`.
 *
 * **The tab pattern:** the row is one tab stop, the open tab; Left and Right move focus along the row (wrapping, in the reading
 * direction), Home and End to its ends; Enter, Space or a click opens the focused tab. Activation is manual, because a panel may
 * load its data when it opens, so passing over a tab must not. Each tab names the panel in its `aria-controls` once one is marked,
 * and the panel is a `tabpanel` labeled by the open tab.
 *
 * **More tabs than the row holds:** the row scrolls along itself, and a button at each end scrolls it toward that end while there
 * is more that way. The buttons serve a mouse; under a finger there are none, and the row keeps its whole width. The keys move focus
 * from tab to tab, and the focused tab is scrolled into view.
 * A row that holds every tab draws no button and scrolls nothing. The open tab is kept whole in view as it opens and as the row or
 * its tabs change size (a count that arrives later), unless the person has scrolled the row since. With `wrap`, a full row wraps onto
 * more lines instead, every tab in sight and no button. With `touch.css`, below `md` the row stays on one line and scrolls sideways,
 * whether it wraps or not.
 *
 * **A slot beside each tab** (`ng-template[nasTabEnd]`) holds a host's mark for that tab, beside it and never inside it.
 *
 * It is a value control (`NAS_VALUE_CONTROL`) on its own element: whatever acts on a control by its element opens a tab by its id
 * or its label, as a press would.
 *
 * **A page's own tab row may keep its open tab in the address** (`queryParam="tab"`): the open tab is read from the query, and
 * every move to another tab (a press, the value door, the page setting `active`) is a new history entry, so Back steps back
 * through the tabs and then leaves the page. The first tab is no parameter at all. Only a page-level row takes it: tabs inside a
 * row's details, a dialog or a pane never write the address.
 *
 * A block of its own: the margin under a `border` row is its use's to write. Its element says its look in `data-look` (`border` or
 * `lift`) and carries `data-wrap` while it wraps, so a page's own stylesheet can tell its rows apart.
 */
@Component({
  selector: 'nas-tabs',
  templateUrl: './tabs.html',
  imports: [NasAriaIds, NasGlyph, NasTestId, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NAS_VALUE_CONTROL, useExisting: forwardRef(() => NasTabs) }],
  host: { class: 'block', '[attr.data-look]': 'variant()', '[attr.data-wrap]': 'wrap() ? "" : null' },
})
export class NasTabs implements NasValueControl {
  /** The tabs. @default [] */
  readonly tabs = input<readonly NasTab[]>([]);
  /** The ID of the open tab. The first tab is open if it's null. Two-way. */
  readonly active = model<string | null>(null);
  /** The style: `border`, or `lift` above a card. @default 'border' */
  readonly variant = input<NasTabsVariant>('border');
  /** The size. @default 'md' */
  readonly size = input<'sm' | 'md'>('md');
  /** Uses more than one line if the tabs don't fit, instead of scrolling. @default false */
  readonly wrap = input(false, { transform: booleanAttribute });
  /** A name for the tabs, for screen readers. @default null */
  readonly label = input<string | null>(null);
  /** Keeps the open tab in the URL under this query parameter. @default null */
  readonly queryParam = input<string | null>(null);
  /** Old tab IDs that may still be in saved links, and the new ID for each. @default {} */
  readonly aliases = input<Readonly<Record<string, string>>>({});
  /** The test ID. Each tab is `{id}-tab-{tab id}`. @default null */
  readonly testId = input<string | null>(null);

  private readonly router = inject(Router, { optional: true });
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly query = toSignal(this.route?.queryParamMap ?? of(null), { initialValue: null });
  /** The tab id the address last held (`undefined` until first read: the address wins on arrival). */
  private lastFromAddress: string | null | undefined = undefined;

  private readonly baseId = inject(NasIds).next('nas-tabs');
  private readonly kit = inject(NAS_UI_KIT);
  protected readonly formatCount = this.kit.formats.number;
  protected readonly words = injectWords('tabs', { scrollBack: 'Previous tabs', scrollOn: 'Next tabs' });
  protected readonly endSlot = contentChild(NasTabEnd);
  private readonly row = viewChild<ElementRef<HTMLElement>>('row');
  private readonly view = inject(DOCUMENT).defaultView;
  /** The row holds more tabs than it shows, and how far it is from each end. */
  protected readonly scroll = signal({ more: false, back: false, on: false });
  /** The ID of the panel. */
  readonly panelId = `${this.baseId}-panel`;
  /** How many panels are marked for this row: the tabs name the panel only while it is there. */
  private readonly panels = signal(0);
  protected readonly controls = computed(() => (this.panels() > 0 ? this.panelId : null));

  /** The open tab's id: `active`, else the first tab, for none set and for an id no tab has. */
  private readonly openId = computed(() => {
    const [active, tabs] = [this.active(), this.tabs()];
    return tabs.some((tab) => tab.id === active) ? active : (tabs[0]?.id ?? null);
  });
  /** The ID of the open tab's element, or null. */
  readonly activeTabId = computed(() => {
    const index = this.tabs().findIndex((tab) => tab.id === this.openId());
    return index < 0 ? null : this.tabId(index);
  });
  /** The tab that holds the row's one tab stop: the open one, else the first. */
  private readonly stop = computed(() =>
    Math.max(
      0,
      this.tabs().findIndex((tab) => tab.id === this.openId()),
    ),
  );

  /** Watches the row's box and every tab's, in a browser that can. */
  private sizes: ResizeObserver | null = null;
  /** The row as last read, which a scroll is judged against. */
  private last = { left: 0, holds: 0, shows: 0 };
  /** The person moved along the row since the open tab was last put in view, by a scroll or by the keys: it stays where they left it. */
  private movedAway = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const row = this.row()?.nativeElement;
      if (!row || !this.view) return;
      const onScroll = (): void => this.onScroll();
      row.addEventListener('scroll', onScroll, { passive: true });
      const Observer = this.view.ResizeObserver;
      if (Observer) this.sizes = new Observer(() => this.settle());
      this.watchTabs();
      destroyRef.onDestroy(() => {
        row.removeEventListener('scroll', onScroll);
        this.sizes?.disconnect();
      });
      this.settle();
    });
    // A tab added or taken away, or the row set to wrap, changes what the row holds.
    afterRenderEffect(() => {
      this.tabs();
      this.wrap();
      untracked(() => {
        this.watchTabs();
        this.settle();
      });
    });
    // Another tab opens: it comes into view, wherever the person had scrolled the row to look for it.
    afterRenderEffect(() => {
      this.openId();
      untracked(() => {
        this.movedAway = false;
        this.settle();
      });
    });
    effect(() => {
      const param = this.queryParam();
      const query = this.query();
      if (!param || !this.router || !query) return;
      const raw = query.get(param);
      const alias = raw === null ? undefined : this.aliases()[raw];
      const fromAddress = alias ?? raw;
      const open = this.inAddressForm(this.active());
      if (fromAddress !== this.lastFromAddress) {
        // The address moved (arrival, Back, a link): it wins.
        this.lastFromAddress = fromAddress;
        if (alias !== undefined) untracked(() => this.write(param, fromAddress, true));
        if (fromAddress !== open) untracked(() => this.active.set(fromAddress ?? this.tabs()[0]?.id ?? null));
        return;
      }
      // The open tab moved (a press, the value door, the page): a new entry in the history.
      if (open !== fromAddress) untracked(() => this.write(param, open, false));
    });
  }

  /** The row and every tab it draws, watched for a change of size: a count that arrives later widens its tab, never the row's own box. */
  private watchTabs(): void {
    const row = this.row()?.nativeElement;
    if (!row || !this.sizes) return;
    this.sizes.disconnect();
    for (const box of [row, ...Array.from(row.querySelectorAll('[role="tab"]'))]) this.sizes.observe(box);
  }

  /** The row scrolled: by the person, unless what it holds or shows changed size, which moves the scroll by itself. */
  private onScroll(): void {
    const row = this.row()?.nativeElement;
    if (!row) return;
    const { left, holds, shows } = this.last;
    if (row.scrollWidth === holds && row.clientWidth === shows && Math.abs(row.scrollLeft - left) > 1) this.movedAway = true;
    this.measure();
  }

  /** The row changed size, or opened another tab: the open tab is whole in view, unless the person has scrolled the row away. */
  private settle(): void {
    if (!this.movedAway) this.showOpenTab();
    this.measure();
  }

  /** Scrolls the row, and nothing around it, by the least that shows the whole of the open tab; of one wider than the row, its start. */
  private showOpenTab(): void {
    const row = this.row()?.nativeElement;
    const tab = row?.querySelector('[role="tab"][aria-selected="true"]');
    if (!row || !tab) return;
    const [box, open] = [row.getBoundingClientRect(), tab.getBoundingClientRect()];
    const [before, after] = [open.left - box.left, open.right - box.right];
    if (before < 0) row.scrollLeft += before;
    else if (after > 0) row.scrollLeft += Math.min(after, before);
  }

  /** Reads whether the row holds more than it shows, and on which side: toward its start (`back`) or its end (`on`). */
  private measure(): void {
    const row = this.row()?.nativeElement;
    if (!row) return;
    this.last = { left: row.scrollLeft, holds: row.scrollWidth, shows: row.clientWidth };
    // A wrapping row draws no buttons: it shows every tab, or a finger scrolls it where a stylesheet keeps it on one line.
    const room = this.wrap() ? 0 : row.scrollWidth - row.clientWidth;
    const from = Math.abs(row.scrollLeft);
    this.scroll.set({ more: room > 1, back: room > 1 && from > 1, on: room > 1 && from < room - 1 });
  }

  /**
   * Scrolls the row by most of its width toward its start (-1) or its end (1), in the reading direction: gliding, or at once for a
   * person who asks for reduced motion.
   */
  protected scrollToward(way: -1 | 1): void {
    const row = this.row()?.nativeElement;
    if (!row) return;
    const rtl = this.view?.getComputedStyle(row).direction === 'rtl';
    const still = this.view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    row.scrollBy({ left: way * (rtl ? -1 : 1) * Math.max(80, row.clientWidth * 0.8), behavior: still ? 'auto' : 'smooth' });
  }

  /** Connects a panel to these tabs. Returns a function that disconnects it. */
  attachPanel(): () => void {
    this.panels.update((n) => n + 1);
    return () => this.panels.update((n) => n - 1);
  }

  /** A tab id as the address writes it: the first tab is no parameter. */
  private inAddressForm(id: string | null): string | null {
    return id === null || id === this.tabs()[0]?.id ? null : id;
  }

  private write(param: string, id: string | null, replaceUrl: boolean): void {
    void this.router?.navigate([], { relativeTo: this.route, queryParams: { [param]: id }, queryParamsHandling: 'merge', replaceUrl });
  }

  protected tabId(index: number): string {
    return `${this.baseId}-tab-${index}`;
  }

  protected tabTestId(tab: NasTab): string | null {
    return testIdOf(this.testId(), `tab-${testIdKey(tab.id)}`);
  }

  protected isActive(tab: NasTab): boolean {
    return this.openId() === tab.id;
  }

  protected isStop(index: number): boolean {
    return this.stop() === index;
  }

  protected hasCount(tab: NasTab): boolean {
    return tab.count !== null && tab.count !== undefined;
  }

  /**
   * The row's keys (the tab pattern, manual activation): Left and Right move focus to the tab before and after, wrapping, in the
   * reading direction; Home and End to the first and the last. Focus moves; the open tab stays until Enter, Space or a click.
   */
  protected onKeydown(event: KeyboardEvent, index: number): void {
    const row = (event.currentTarget as HTMLElement | null)?.closest('[role="tablist"]');
    const tabs = row ? [...row.querySelectorAll<HTMLElement>(':scope > [role="tab"]')] : [];
    if (tabs.length === 0) return;
    const rtl = row!.ownerDocument.defaultView?.getComputedStyle(row!).direction === 'rtl';
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key];
    let to: number;
    if (step !== undefined) to = (index + step + tabs.length) % tabs.length;
    else if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = tabs.length - 1;
    else return;
    event.preventDefault();
    this.movedAway = true;
    tabs[to]!.focus();
    tabs[to]!.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  /** Always false, because every tab can be opened. */
  readonly valueDisabled = false;

  /** The IDs of the tabs. */
  get choiceWords(): readonly string[] {
    return this.tabs().map((t) => t.id);
  }

  /** Opens a tab by its ID or label. Returns false if there isn't one. */
  writeValueText(text: string): boolean {
    const want = text.trim().toLowerCase();
    const tab = this.tabs().find((t) => t.id.toLowerCase() === want || t.label.toLowerCase() === want);
    if (!tab) return false;
    this.active.set(tab.id);
    return true;
  }
}
