import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterEveryRender,
  booleanAttribute,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NasTestId, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasPageHeader, type NasBreadcrumb } from '@naswerks/ui-kit/page-header';

/** The save status of a page. */
export type NasSaveState = 'saved' | 'saving' | 'unsaved' | 'failed';

/** A section of the page, with its ID and label. */
export interface NasFrameSection {
  readonly id: string;
  readonly label: string;
}

/**
 * A page layout for editing a record.
 *
 * A form that saves by itself passes `saveState`;
 * the page guards its leaving with `injectLeaveGuard`, whose `unsaved` is the same fact.
 *
 * Among the links to its sections, the one whose section is in view is the current one (`aria-current`): the first section the
 * body shows, or the one a link last jumped to while that is still in view. It is watched in the browser alone, where the browser
 * can watch what a scroll area shows.
 */
@Component({
  selector: 'nas-editor-frame',
  imports: [NasPageHeader, NasTestId],
  templateUrl: './editor-frame.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex h-full min-h-0 flex-col gap-3' },
})
export class NasEditorFrame {
  /** The title. */
  readonly heading = input.required<string>();
  /** The breadcrumbs. @default [] */
  readonly breadcrumbs = input<readonly NasBreadcrumb[]>([]);
  /** Shows a button back to the last breadcrumb with a route. @default false */
  readonly back = input(false, { transform: booleanAttribute });
  /** The save status, or null to hide it. @default null */
  readonly saveState = input<NasSaveState | null>(null);
  /** The sections to link to. Each needs the ID of its element. The link of the section in view is marked as the current one. @default [] */
  readonly sections = input<readonly NasFrameSection[]>([]);
  /** The test ID. The save status is `{id}-save` and a section link is `{id}-section-{section id}`. @default null */
  readonly testId = input<string | null>(null);

  private readonly doc = inject(DOCUMENT);
  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');
  /** The sections the body shows now, by id. */
  private readonly shown = new Set<string>();
  /** The section elements being watched, in the order of `sections`. */
  private watched: readonly HTMLElement[] = [];
  private observer: IntersectionObserver | null = null;
  /** The section a link last jumped to: the current one while it stays in view. */
  private jumped: string | null = null;
  /** The id of the section in view. */
  private readonly inView = signal<string | null>(null);
  /** The section whose link is the current one: the one in view, while `sections` still names it. */
  protected readonly current = computed(() => {
    const id = this.inView();
    return this.sections().some((section) => section.id === id) ? id : null;
  });
  protected readonly words = injectWords('editorFrame', {
    saved: 'All changes saved',
    saving: 'Saving',
    unsaved: 'Changes not saved yet',
    failed: 'Could not save',
    sections: 'Sections',
  });
  protected readonly saveId = computed(() => testIdOf(this.testId(), 'save'));
  protected readonly sectionId = (section: NasFrameSection) => testIdOf(this.testId(), `section-${section.id}`);

  constructor() {
    // The sections are the page's own content, drawn when the page draws them: each render, the ones on the page are the ones watched.
    afterEveryRender({ read: () => this.watch() });
    inject(DestroyRef).onDestroy(() => this.observer?.disconnect());
  }

  /** Brings a section into view and focus (the host gives the section's element `tabindex="-1"` to take it). */
  protected jump(section: NasFrameSection): void {
    const target = this.doc.getElementById(section.id);
    target?.scrollIntoView?.({ block: 'start' });
    target?.focus({ preventScroll: true });
    if (target && this.observer) {
      this.jumped = section.id;
      this.inView.set(section.id);
    }
  }

  /** Watches the section elements the body holds now, when they are not the ones watched already. */
  private watch(): void {
    const Observer = this.doc.defaultView?.IntersectionObserver;
    if (!Observer) return;
    const body = this.body().nativeElement;
    const found = this.sections()
      .map((section) => this.doc.getElementById(section.id))
      .filter((element): element is HTMLElement => element !== null && body.contains(element));
    if (found.length === this.watched.length && found.every((element, i) => element === this.watched[i])) return;
    this.observer?.disconnect();
    this.shown.clear();
    this.watched = found;
    this.observer = new Observer((entries) => this.see(entries), { root: body });
    for (const element of found) this.observer.observe(element);
    // A section that is gone from the page is in view no longer; the watcher says what shows of the ones that are there.
    const there = (id: string | null): boolean => found.some((element) => element.id === id);
    if (!there(this.jumped)) this.jumped = null;
    if (!there(this.inView())) this.inView.set(null);
  }

  /** What the body shows has changed: the current section is the one jumped to while it shows, else the first that shows. */
  private see(entries: readonly IntersectionObserverEntry[]): void {
    for (const entry of entries) {
      if (entry.isIntersecting) this.shown.add(entry.target.id);
      else this.shown.delete(entry.target.id);
    }
    if (this.jumped !== null && !this.shown.has(this.jumped)) this.jumped = null;
    const first = this.watched.find((element) => this.shown.has(element.id))?.id;
    // With none in view, between two sections, the last one stays the current one.
    if (this.jumped !== null) this.inView.set(this.jumped);
    else if (first !== undefined) this.inView.set(first);
  }
}
