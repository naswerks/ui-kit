import type { ViewContainerRef } from '@angular/core';

/** A menu that code opens, as its opener knows it. */
interface OpenedMenu<Request, Item> {
  readonly open: boolean;
  show(request: Request): void;
  items(items: readonly Item[]): void;
  remove(): boolean;
}

/**
 * A menu a component opens from code and seldom needs, such as the moves a drag handle offers on a click. Its code is loaded when
 * the first one opens, so a page that only drags never loads a list panel. The opener says how to load it.
 */
export class LazyMenu<Request, Item> {
  private menu: OpenedMenu<Request, Item> | null = null;
  /** Counts what was asked: a menu still loading when it is removed, or asked for again, is never shown. */
  private asked = 0;

  constructor(
    private readonly load: () => Promise<new (container: ViewContainerRef) => OpenedMenu<Request, Item>>,
    private readonly container: ViewContainerRef,
  ) {}

  /** Whether a menu is open. */
  get open(): boolean {
    return this.menu?.open ?? false;
  }

  async show(request: Request): Promise<void> {
    const mine = ++this.asked;
    const Menu = await this.load();
    if (mine !== this.asked) return;
    (this.menu ??= new Menu(this.container)).show(request);
  }

  /** Draws new items in the open menu. */
  items(items: readonly Item[]): void {
    this.menu?.items(items);
  }

  /** Takes the menu away, one still loading too, and answers whether one was open. */
  remove(): boolean {
    this.asked += 1;
    return this.menu?.remove() ?? false;
  }
}
