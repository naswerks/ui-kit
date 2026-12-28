import { CdkDrag, CdkDragHandle, CdkDropList, type CdkDragDrop } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ElementRef,
  Injector,
  TemplateRef,
  ViewContainerRef,
  afterNextRender,
  booleanAttribute,
  computed,
  contentChild,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import {
  NasAriaIds,
  NasGlyph,
  NasIds,
  NasTestId,
  testIdKey,
  testIdOf,
  ɵinjectWords as injectWords,
  ɵLazyMenu as LazyMenu,
} from '@naswerks/ui-kit/core';
import { ɵtextKey as textKey, type NasMenuItem, type ɵActionsRequest as ActionsRequest } from '@naswerks/ui-kit/forms/common';

/** What the item template can use: the item and its position. */
export interface NasReorderItemContext<T> {
  readonly $implicit: T;
  readonly index: number;
}

/** A moved item, with its old and new position. */
export interface NasReordered<T> {
  readonly item: T;
  readonly from: number;
  readonly to: number;
}

/** How an item looks. */
@Directive({ selector: 'ng-template[nasReorderItem]' })
export class NasReorderItem {
  /** The template for each item. */
  readonly template = inject<TemplateRef<NasReorderItemContext<unknown>>>(TemplateRef);
}

/**
 * A list that users can put in order.
 *
 * Each item has a handle: a drag on it moves the item (the CDK's drag and drop), a click on it opens a menu that moves the item up,
 * down, to the top or to the bottom, and from the keyboard Space or Enter on it picks the item up, the arrows move it, Space or
 * Enter drops it and Escape puts it back where it was. Every step is said aloud: picked up, its place as it moves ("Position 3 of
 * 5"), dropped or put back. `items` is two-way and takes the new order as the item moves; `moved` says what moved once it is
 * dropped. An item draws as its `itemLabel`, or the host's
 * `ng-template[nasReorderItem]`.
 */
@Component({
  selector: 'nas-reorder-list',
  imports: [CdkDrag, CdkDragHandle, CdkDropList, NasAriaIds, NasGlyph, NasTestId, NgTemplateOutlet],
  templateUrl: './reorder-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class NasReorderList<T = unknown> {
  /** The items. Two-way. */
  readonly items = model<readonly T[]>([]);
  /** A name for the list, for screen readers. */
  readonly label = input.required<string>();
  /** Returns a unique text for each item. @default String(value) */
  readonly key = input<(item: T) => string>(textKey);
  /** Returns the name of an item, for screen readers. @default String(value) */
  readonly itemLabel = input<(item: T) => string>(textKey);
  /** Turns off reordering. @default false */
  readonly disabled = input(false, { transform: booleanAttribute });
  /** The test ID. Each handle is `{id}-handle-{key}`, and the menu of moves is `{id}-moves-panel`. @default null */
  readonly testId = input<string | null>(null);
  /** The user moved an item. */
  readonly moved = output<NasReordered<T>>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  protected readonly words = injectWords('reorder', {
    handle: (item) => `Move ${item}`,
    instructions: 'Space or Enter picks the item up; the arrows move it; Space or Enter drops it; Escape puts it back.',
    lifted: (item, place, count) => `${item} picked up, position ${place} of ${count}`,
    position: (place, count) => `Position ${place} of ${count}`,
    dropped: (item, place, count) => `${item} dropped, position ${place} of ${count}`,
    cancelled: (item, place, count) => `${item} put back, position ${place} of ${count}`,
    moveUp: 'Move up',
    moveDown: 'Move down',
    moveToTop: 'Move to top',
    moveToBottom: 'Move to bottom',
  });
  /** The list's id, from the kit's generator, so a server render and its client agree on it. */
  protected readonly listId = inject(NasIds).next('nas-reorder');
  protected readonly hintId = `${this.listId}-hint`;
  /** The menu a click on a handle opens. */
  private readonly moves = new LazyMenu<ActionsRequest, NasMenuItem>(
    () => import('@naswerks/ui-kit/forms/common').then((entry) => entry.ɵActionsAt),
    inject(ViewContainerRef),
  );
  /** A drag began on the handle that is down: the click that ends it opens no menu. */
  private dragged = false;
  protected readonly itemTemplate = contentChild(NasReorderItem);
  /** The item picked up by the keyboard, and where it started. */
  protected readonly lifted = signal<{ key: string; from: number } | null>(null);
  /** What the list last said aloud. */
  protected readonly said = signal('');
  protected readonly count = computed(() => this.items().length);

  protected keyOf(item: T): string {
    return this.key()(item);
  }

  protected labelOf(item: T): string {
    return this.itemLabel()(item);
  }

  protected handleId(item: T): string | null {
    return testIdOf(this.testId(), `handle-${testIdKey(this.keyOf(item))}`);
  }

  protected isLifted(item: T): boolean {
    return this.lifted()?.key === this.keyOf(item);
  }

  protected onHandleDown(): void {
    this.dragged = false;
  }

  protected onDragStarted(): void {
    this.dragged = true;
    this.moves.remove();
  }

  /** Space is the keyboard's: it picks up and drops, and clicks nothing as it is let go. */
  protected onHandleKeyup(event: KeyboardEvent): void {
    if (event.key === ' ') event.preventDefault();
  }

  /** A click on a handle, with no drag: a menu of the moves the item can make. */
  protected onHandleClick(index: number, event: MouseEvent): void {
    const item = this.items()[index];
    if (this.dragged || this.disabled() || this.lifted() || !item) {
      this.dragged = false;
      return;
    }
    const count = this.count();
    const last = count - 1;
    const items: NasMenuItem[] = [
      { id: 'up', label: this.words.moveUp, disabled: index === 0 },
      { id: 'down', label: this.words.moveDown, disabled: index === last, separator: true },
      { id: 'top', label: this.words.moveToTop, disabled: index === 0 },
      { id: 'bottom', label: this.words.moveToBottom, disabled: index === last },
    ];
    const to: Readonly<Record<string, number>> = { up: index - 1, down: index + 1, top: 0, bottom: last };
    void this.moves.show({
      host: event.currentTarget as HTMLElement,
      items,
      listId: `${this.listId}-moves`,
      label: this.words.handle(this.labelOf(item)),
      part: 'reorder-moves',
      testId: testIdOf(this.testId(), 'moves'),
      run: (move) => {
        this.moves.remove();
        const place = to[move.id];
        if (place === undefined || place === index) return;
        this.place(index, place);
        this.said.set(this.words.dropped(this.labelOf(item), place + 1, count));
        this.moved.emit({ item, from: index, to: place });
        this.refocus(item);
      },
      dismiss: (why) => {
        if (this.moves.remove() && why !== 'outside') this.refocus(item);
      },
    });
  }

  /** A drag let go over the list. */
  protected onDropped(event: CdkDragDrop<readonly T[]>): void {
    if (this.disabled() || event.previousIndex === event.currentIndex) return;
    const item = this.items()[event.previousIndex]!;
    this.place(event.previousIndex, event.currentIndex);
    this.said.set(this.words.dropped(this.labelOf(item), event.currentIndex + 1, this.count()));
    this.moved.emit({ item, from: event.previousIndex, to: event.currentIndex });
  }

  /** The handle's keys: Space or Enter picks up and drops, the arrows move, Escape puts back. */
  protected onHandleKeydown(index: number, event: KeyboardEvent): void {
    if (this.disabled()) return;
    const items = this.items();
    const item = items[index]!;
    const lifted = this.lifted();
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (!lifted) {
        this.lifted.set({ key: this.keyOf(item), from: index });
        this.said.set(this.words.lifted(this.labelOf(item), index + 1, items.length));
        return;
      }
      this.lifted.set(null);
      this.said.set(this.words.dropped(this.labelOf(item), index + 1, items.length));
      if (lifted.from !== index) this.moved.emit({ item, from: lifted.from, to: index });
    } else if (lifted && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      const to = index + (event.key === 'ArrowUp' ? -1 : 1);
      if (to < 0 || to >= items.length) return;
      this.place(index, to);
      this.said.set(this.words.position(to + 1, items.length));
      this.refocus(item);
    } else if (lifted && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.place(index, lifted.from);
      this.lifted.set(null);
      this.said.set(this.words.cancelled(this.labelOf(item), lifted.from + 1, items.length));
      this.refocus(item);
    }
  }

  /** Focus leaving a picked-up item drops it where it is. */
  protected onHandleBlur(index: number): void {
    const lifted = this.lifted();
    const item = this.items()[index];
    if (!lifted || !item || lifted.key !== this.keyOf(item)) return;
    // A move redraws the item, which takes focus from it for a moment: decide once focus has settled.
    afterNextRender(
      () => {
        if (this.host.ownerDocument.activeElement?.closest('[data-part="reorder-handle"]')?.getAttribute('data-key') === lifted.key) return;
        const at = this.items().findIndex((i) => this.keyOf(i) === lifted.key);
        if (at < 0 || !this.lifted()) return;
        this.lifted.set(null);
        this.said.set(this.words.dropped(this.labelOf(this.items()[at]!), at + 1, this.count()));
        if (lifted.from !== at) this.moved.emit({ item: this.items()[at]!, from: lifted.from, to: at });
      },
      { injector: this.injector },
    );
  }

  private place(from: number, to: number): void {
    const next = [...this.items()];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    this.items.set(next);
  }

  /** Puts focus back on an item's handle once it is drawn in its new place. */
  private refocus(item: T): void {
    const key = this.keyOf(item);
    afterNextRender(
      () =>
        [...this.host.querySelectorAll<HTMLElement>('[data-part="reorder-handle"]')]
          .find((h) => h.getAttribute('data-key') === key)
          ?.focus(),
      { injector: this.injector },
    );
  }
}
