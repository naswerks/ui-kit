import { ChangeDetectionStrategy, Component, ElementRef, Renderer2, computed, effect, inject, input, viewChild } from '@angular/core';
import { NasIds, NasTestId, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasToastHost } from '@naswerks/ui-kit/toast';
import { injectPageUrl } from './page-url';
import { keepScrollPlaces } from './scroll-places';
import { SHELL_WORDS } from './words';

/** The background of the page: `well` (base-300) or `raised` (base-100). */
export type NasShellGround = 'well' | 'raised';

const GROUND_CLASSES: Readonly<Record<NasShellGround, string>> = { well: 'bg-base-300', raised: 'bg-base-100' };

/**
 * The frame of your app, with places for a sidebar, a navbar, your pages and a footer.
 *
 * In order: a layer behind everything (`[shell-backdrop]`, which a host may fill), the skip link (the first
 * thing a keyboard reaches), then the slots: the sidebar (`[shell-sidebar]`), the top bar (`[shell-navbar]`), the page (the default
 * slot, inside `<main>`, the frame's one scroll area) and the footer (`[shell-footer]`, which may stay empty).
 *
 * Four things keep a page from spilling past the screen: the frame is the dynamic viewport's height and clips; the column beside the
 * sidebar may shrink below its content's width (`min-w-0`); the page's area is the only element that scrolls; and a page that wants
 * its own rails to scroll sets its own height. The frame pads the phone's safe areas, so a notch or a rounded corner never covers
 * it, and its foot is the dock's and a sheet's own. A page whose root carries `data-bleed` takes a phone's screen edge to edge.
 *
 * A page opens as it does in a browser's window: a new one at its top, one gone back to where it was left (`keepScrollPlaces`).
 *
 * A stylesheet finds a box by its `data-part`: `shell`, `shell-frame`, `shell-column`, `shell-content`.
 */
@Component({
  selector: 'nas-shell',
  imports: [NasTestId, NasToastHost],
  templateUrl: './shell.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-dvh w-full flex-col bg-base-100', 'data-part': 'shell' },
})
export class NasShell {
  /** The background: `well` for pages made of cards, or `raised` for a plain page. @default 'well' */
  readonly ground = input<NasShellGround>('well');
  /** Extra attributes for the `<main>` element. @default {} */
  readonly contentAttributes = input<Readonly<Record<string, string>>>({});
  /** The ID of the `<main>` element. Set it if you want to link to it. @default null */
  readonly contentId = input<string | null>(null);
  /** The test ID. The skip link is `{id}-skip` and the content is `{id}-content`. @default null */
  readonly testId = input<string | null>(null);

  protected readonly words = injectWords('shell', SHELL_WORDS);
  private readonly renderer = inject(Renderer2);
  private readonly column = viewChild.required<ElementRef<HTMLElement>>('column');
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');
  protected readonly skipId = computed(() => testIdOf(this.testId(), 'skip'));
  protected readonly contentTestId = computed(() => testIdOf(this.testId(), 'content'));
  private readonly ownId = `${inject(NasIds).next('nas-shell')}-content`;
  protected readonly areaId = computed(() => this.contentId() ?? this.ownId);
  protected readonly groundClass = computed(() => GROUND_CLASSES[this.ground()]);

  private readonly url = injectPageUrl();
  /**
   * The skip link's address: this page's own, at the page's area. A bare fragment would resolve against the document's
   * base address, and leave the page before the browser takes over a page drawn ahead of time, or with script off.
   */
  protected readonly skipHref = computed(() => `${this.url().split('#')[0]}#${this.areaId()}`);

  constructor() {
    keepScrollPlaces(this.column, this.content);
    // The attributes follow the input: a name it no longer holds is taken off. Through the renderer, so a server render carries them.
    let applied: readonly string[] = [];
    effect(() => {
      const element = this.content().nativeElement;
      const wanted = this.contentAttributes();
      for (const name of applied) if (!(name in wanted)) this.renderer.removeAttribute(element, name);
      for (const [name, value] of Object.entries(wanted)) this.renderer.setAttribute(element, name, value);
      applied = Object.keys(wanted);
    });
  }

  /**
   * The skip link: focus lands in the page's area, so the next Tab is the page's first control, with no navigation. The area takes
   * focus only for this move, so a click inside the page never focuses the whole area.
   */
  protected skipToContent(event: Event): void {
    event.preventDefault();
    const area = this.content().nativeElement;
    this.renderer.setAttribute(area, 'tabindex', '-1');
    const stop = this.renderer.listen(area, 'blur', () => {
      this.renderer.removeAttribute(area, 'tabindex');
      stop();
    });
    area.focus();
  }
}
