import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  booleanAttribute,
  computed,
  contentChild,
  inject,
  input,
  output,
} from '@angular/core';
import { Router, RouterLink, type UrlTree } from '@angular/router';
import { NasAutoClose } from '@naswerks/ui-kit/auto-close';
import {
  injectMinWidth,
  injectShortScreen,
  NAS_UI_KIT,
  NasGlyph,
  NasTestId,
  testIdOf,
  ɵinjectWords as injectWords,
} from '@naswerks/ui-kit/core';
import { NasEditableTitle } from '@naswerks/ui-kit/editable-title';
import type { NasHeadingLevel } from '@naswerks/ui-kit/modal-band';
import { NasTooltip } from '@naswerks/ui-kit/tooltip';

/** A breadcrumb, with a label and an optional route. */
export interface NasBreadcrumb {
  readonly label: string;
  /** The page it links to, such as `/reports?status=open`. */
  readonly route?: string;
}

/** What counts as an action pressed inside the fold: a button, a link, or an element a page made a control by its role. */
const FOLD_ACTION = 'button, a, [role="button"], [role="link"], [role="menuitem"]';

/**
 * The title of a page, with breadcrumbs, badges and buttons.
 *
 * On a phone the
 * trail is one link back ("‹ Parent"), the title wraps to two lines then truncates (its whole name on its tooltip), the badges
 * and actions wrap, and the page's outline actions fold behind one "More" menu. A page keeps what stays on a phone in
 * `[page-actions]` (the main act, an icon-only control) and writes its outline actions in `<ng-template #more>` inside the
 * header: from `md` they are stamped inline right after `[page-actions]`; below `md` they are stamped inside the fold. A header
 * with no `#more` has no fold.
 *
 * The trail is a landmark of the page, a `nav` named by the kit's word; its last crumb, when it is no link, is the page a person is
 * on. The title is a heading at `level` (an `h1` unless the page puts the header inside another region). The badges are no heading;
 * they carry `data-part="header-badges"`. The margin under the header is its use's to write.
 *
 * Two forms by a signal, on purpose (`md`, and not a short screen): the forms differ in content, not only in layout. The outline
 * actions are stamped once, inline or inside the fold, so no action is on the page twice; the desktop's trail is the phone's one
 * link back; and a short screen (a phone held sideways, `md` across) folds as a phone does, which a width class cannot say.
 */
@Component({
  selector: 'nas-page-header',
  imports: [RouterLink, NgTemplateOutlet, NasAutoClose, NasEditableTitle, NasGlyph, NasTestId, NasTooltip],
  templateUrl: './page-header.html',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasPageHeader {
  /** The title. */
  readonly heading = input.required<string>();
  /** The breadcrumbs. @default [] */
  readonly breadcrumbs = input<readonly NasBreadcrumb[]>([]);
  /** The heading level. @default 1 */
  readonly level = input<NasHeadingLevel>(1);
  /** The size: `lg` for a page, `md` next to figures, or `sm` for a compact header. @default 'lg' */
  readonly size = input<'lg' | 'md' | 'sm'>('lg');
  /** Shows the breadcrumbs on the same line as the title. @default false */
  readonly inlineTrail = input(false, { transform: booleanAttribute });
  /** Shows a button back to the last breadcrumb with a route. It replaces the breadcrumbs above the title. @default false */
  readonly back = input(false, { transform: booleanAttribute });
  /** Lets users rename the title. @default false */
  readonly renamable = input(false, { transform: booleanAttribute });
  /** Whether the new name is being saved. @default false */
  readonly renameBusy = input(false, { transform: booleanAttribute });
  /** The error message, if the new name was rejected. @default null */
  readonly renameRefusal = input<string | null>(null);
  /** A label for the rename input, for screen readers. @default 'Name' */
  readonly renameLabel = input('Name');
  /** The test ID. The rename input is `{id}-input`, the back link is `{id}-back` and the More menu is `{id}-more`. @default null */
  readonly testId = input<string | null>(null);
  /** The new name, or null if it's blank. */
  readonly rename = output<string | null>();

  private readonly kit = inject(NAS_UI_KIT);
  private readonly router = inject(Router);
  protected readonly words = injectWords('pageHeader', {
    breadcrumbs: 'Breadcrumb',
    backTo: (parent) => `Back to ${parent}`,
    more: 'More',
  });
  protected readonly floating = this.kit.looks.floating;
  protected readonly backId = computed(() => testIdOf(this.testId(), 'back'));
  protected readonly moreId = computed(() => testIdOf(this.testId(), 'more'));

  /** A compact or renamable header's title row takes the room beside the actions, so a bar there can drop under the name. */
  protected readonly fills = computed(() => this.size() === 'sm' || this.renamable());

  /** The crumbs, each with where it links; null for one that does not. */
  protected readonly crumbs = computed(() =>
    this.breadcrumbs().map(({ label, route }) => ({ label, link: route ? this.linkOf(route) : null })),
  );

  /** The crumbs that lead the title: every linked one (the current page is the title itself). */
  protected readonly trail = computed(() => this.crumbs().filter((crumb) => crumb.link !== null));

  /** On a phone, the one link back: the nearest linked crumb. */
  protected readonly parent = computed(() => this.trail().at(-1) ?? null);

  /**
   * A crumb's address as the router takes it: read whole, since a router link given text takes all of it as the path and writes a
   * query's `?` as `%3F`. An address that starts anywhere but the root is the router link's own to resolve.
   */
  private linkOf(route: string): UrlTree | string {
    return route.startsWith('/') ? this.router.parseUrl(route) : route;
  }

  /** The page's outline actions (`<ng-template #more>`): inline from `md`, behind the fold below it. */
  protected readonly more = contentChild<TemplateRef<unknown>>('more');

  /** From `md` the header's full form; below it, or on a short screen, the phone's. */
  private readonly md = injectMinWidth('md');
  private readonly short = injectShortScreen();
  protected readonly wide = computed(() => this.md() && !this.short());
  /** From `xl` the actions sit on one line; from `md` to `xl` they wrap when they do not fit. */
  protected readonly xl = injectMinWidth('xl');

  /**
   * The compact record header on a phone (`sm`): one line holds the way back (the chevron alone, the parent's name on its
   * tooltip), the name, the page's `[page-actions]` and More; the badges take the line under it. The rows are the wide header's
   * own elements, flattened (`contents`) into one wrapping row and placed by `order`, so every slot is projected once.
   */
  protected readonly compact = computed(() => this.size() === 'sm' && !this.wide());

  /** The title row's classes: one row, wrapping where the title may, flattened into the compact header's line. */
  protected readonly titleRowClass = computed(() => {
    const wide = this.wide();
    const fills = this.fills();
    return [
      this.compact() ? 'contents' : 'flex',
      'items-center gap-2',
      // A trail that leads the title goes on to the next line whole crumb by whole crumb, never squeezed beside it.
      this.size() !== 'lg' || !wide || (this.inlineTrail() && this.trail().length > 0) ? 'flex-wrap' : '',
      !wide || fills ? 'min-w-0' : '',
      !wide ? 'w-full' : '',
      fills && wide ? 'flex-1' : '',
      fills ? 'gap-y-1' : '',
    ]
      .filter(Boolean)
      .join(' ');
  });

  /**
   * The title's classes by its size: renamable, the box of its rename control; `sm`, one line, truncated; `md` and `lg` at their
   * sizes, wrapping to two lines on a phone. On the compact header it takes the line's room, never under 8rem.
   */
  protected readonly titleClass = computed(() => {
    const size = this.size();
    const compact = this.compact() ? ' grow basis-32' : '';
    const phone = this.wide() ? '' : ' line-clamp-2 break-words';
    if (this.renamable()) return `m-0 flex min-w-0 max-w-full${compact}`;
    if (size === 'sm') return `m-0 min-w-0 truncate text-base font-semibold${compact}`;
    return `${size === 'md' ? 'text-lg' : 'text-2xl'} font-bold${phone}`;
  });

  /** The title's tooltip: its whole name where it may be cut (`sm`; `md` and `lg` on a phone); none on its rename control. */
  protected readonly titleHint = computed(() => {
    if (this.renamable()) return '';
    return this.size() === 'sm' || !this.wide() ? this.heading() : '';
  });

  /** The heading's own test id: the title's, unless the rename button carries it. */
  protected readonly titleId = computed(() => (this.renamable() ? null : this.testId()));

  /**
   * An action in the fold ran (a button, a link, or anything a page made a control by its role): the fold closes, and focus goes
   * back to More, unless the action took it somewhere (a dialog it opened). A disabled action ran nothing and leaves it open.
   */
  protected onFoldClick(event: Event, fold: NasAutoClose): void {
    const pressed = (event.target as Element | null)?.closest(FOLD_ACTION);
    if (!pressed || (pressed as HTMLButtonElement).disabled || pressed.getAttribute('aria-disabled') === 'true') return;
    const details = pressed.closest('details');
    const focusStayed = !!details && details.contains(details.ownerDocument.activeElement);
    fold.close();
    if (focusStayed) details!.querySelector<HTMLElement>(':scope > summary')?.focus();
  }
}
