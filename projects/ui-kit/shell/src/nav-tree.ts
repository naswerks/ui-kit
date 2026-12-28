import { NgComponentOutlet, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NasGlyph, NasTestId, testIdKey, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasTooltip } from '@naswerks/ui-kit/tooltip';
import {
  badgeCount,
  badgeTone,
  menuOf,
  NAS_SHELL,
  showEveryItem,
  showsItem,
  visibleMenu,
  type NasBadgeTone,
  type NasNavGroup,
  type NasNavItem,
  type NasNavTone,
} from './config';
import { injectMenuExpansion, NAS_ACTIVE_ROW } from './expansion';
import { NasShellIcon } from './icon';
import { SHELL_WORDS } from './words';

/** Where the menu is shown. */
export type NasNavTreeForm = 'sidebar' | 'mobile-menu';

/** One row shape's classes at one depth of one form: a page's link, a page with children and its chevron, a section, a plain row. */
interface RowLook {
  readonly link: string;
  readonly parent: string;
  readonly chevron: string;
  readonly toggle: string;
  readonly plain: string;
}

/** A form's look: its rows at the top, beside a group's line and under a section, its groups, and the list a section opens. */
interface TreeLook {
  readonly top: RowLook;
  readonly beside: RowLook;
  readonly under: RowLook;
  readonly group: string;
  readonly heading: string;
  /** A heading with more than its name: an icon before it, or a chevron after it. */
  readonly headingRow: string;
  /** Where such a heading starts: with an icon, over the line its rows stand beside; without one, where a plain name does. */
  readonly headingStart: { readonly icon: string; readonly name: string };
  /** What a heading that opens and closes adds, being a button. */
  readonly headingButton: string;
  /** The rows of a group with an icon, and of one that only opens and closes. */
  readonly besideRows: string;
  readonly openRows: string;
  readonly branch: string;
  readonly branchList: string;
}

const SIDEBAR_ROW_LOOK: RowLook = {
  link: 'flex px-4 py-2 cursor-pointer hover:bg-base-200 transition-colors motion-reduce:transition-none items-center',
  parent: 'flex flex-1 min-w-0 px-4 py-2 cursor-pointer hover:bg-base-200 transition-colors motion-reduce:transition-none items-center',
  chevron: 'btn btn-ghost btn-xs btn-square me-2',
  toggle: 'flex w-full px-4 py-2 cursor-pointer hover:bg-base-200 transition-colors motion-reduce:transition-none items-center text-start',
  plain: 'flex px-4 py-2 items-center',
};

/**
 * Each form's look: the sidebar's rows one shape at every depth, indented under a section; the mobile menu's top rows a 36px line
 * with the icon before them, its rows under a section smaller, the icon inline.
 */
const LOOKS: Readonly<Record<NasNavTreeForm, TreeLook>> = {
  sidebar: {
    top: SIDEBAR_ROW_LOOK,
    beside: {
      link: 'flex ps-4 pe-2 py-1.5 cursor-pointer hover:bg-base-200 transition-colors motion-reduce:transition-none items-center',
      parent:
        'flex flex-1 min-w-0 ps-4 pe-2 py-1.5 cursor-pointer hover:bg-base-200 transition-colors motion-reduce:transition-none items-center',
      chevron: 'btn btn-ghost btn-xs btn-square me-2',
      toggle:
        'flex w-full ps-4 pe-2 py-1.5 cursor-pointer hover:bg-base-200 transition-colors motion-reduce:transition-none items-center text-start',
      plain: 'flex ps-4 pe-2 py-1.5 items-center',
    },
    under: SIDEBAR_ROW_LOOK,
    group: 'mb-4',
    heading: 'text-xs font-bold uppercase px-4 py-1 nas-text-primary',
    headingRow: 'flex w-full items-center gap-1.5 pe-2 py-2 text-start text-xs font-bold uppercase nas-text-primary',
    headingStart: { icon: 'ps-3', name: 'ps-4' },
    headingButton: 'cursor-pointer hover:bg-base-200 transition-colors motion-reduce:transition-none',
    besideRows: 'flex flex-col mb-3 ms-5 border-s-2',
    openRows: 'flex flex-col space-y-1 mb-3',
    branch: 'ms-4',
    branchList: 'ps-4 ms-2 flex flex-col space-y-1',
  },
  'mobile-menu': {
    top: {
      link: 'flex h-9 items-center justify-start rounded ps-8 pe-2 text-sm cursor-pointer',
      parent: 'flex flex-1 min-w-0 h-9 items-center justify-start rounded ps-8 pe-2 text-sm cursor-pointer',
      chevron: 'btn btn-ghost btn-xs btn-square',
      toggle: 'flex w-full h-9 items-center rounded ps-8 pe-2 text-sm cursor-pointer text-start',
      plain: 'flex h-9 items-center rounded ps-8 pe-2 text-sm',
    },
    beside: {
      link: 'flex min-h-9 items-center w-full rounded ps-3 pe-2 py-1 text-sm transition-colors motion-reduce:transition-none',
      parent: 'flex flex-1 min-w-0 min-h-9 items-center rounded ps-3 pe-2 py-1 text-sm transition-colors motion-reduce:transition-none',
      chevron: 'btn btn-ghost btn-xs btn-square',
      toggle:
        'flex min-h-9 items-center w-full rounded ps-3 pe-2 py-1 text-sm cursor-pointer transition-colors motion-reduce:transition-none text-start',
      plain: 'flex min-h-9 items-center w-full rounded ps-3 pe-2 py-1 text-sm',
    },
    under: {
      link: 'flex items-center w-full rounded px-2 py-2 text-sm transition-colors motion-reduce:transition-none',
      parent: 'flex flex-1 min-w-0 items-center rounded px-2 py-2 text-sm transition-colors motion-reduce:transition-none',
      chevron: 'btn btn-ghost btn-xs btn-square',
      toggle:
        'flex items-center w-full rounded px-2 py-2 text-sm cursor-pointer transition-colors motion-reduce:transition-none text-start',
      plain: 'flex items-center w-full rounded px-2 py-2 text-sm',
    },
    group: 'pt-4',
    heading: 'mx-1 mb-2 text-xs font-semibold nas-text-primary',
    headingRow: 'flex min-h-9 w-full items-center gap-2 rounded px-1 text-start text-xs font-semibold nas-text-primary',
    headingStart: { icon: '', name: '' },
    headingButton: 'cursor-pointer',
    besideRows: 'flex flex-col mb-2 ms-3 border-s-2',
    openRows: 'flex flex-col space-y-1 mb-2',
    branch: 'ps-4 space-y-1 transition-all duration-300 motion-reduce:transition-none overflow-hidden',
    branchList: 'flex flex-col',
  },
};

/** A plain group's list. */
const PLAIN_ROWS_LOOK = 'flex flex-col space-y-1';

/** A group's colors: its icon's, the shade of the role that reads on every theme, and the line's beside its rows. */
const TONE_LOOKS: Readonly<Record<NasNavTone, { readonly icon: string; readonly line: string }>> = {
  primary: { icon: 'nas-text-primary', line: 'border-primary/70' },
  secondary: { icon: 'nas-text-secondary', line: 'border-secondary/70' },
  accent: { icon: 'nas-text-accent', line: 'border-accent/70' },
  info: { icon: 'nas-text-info', line: 'border-info/70' },
};

/** One drawn item: the config's own object (the expansion's key) and its children that show. */
interface NavNode {
  readonly item: NasNavItem;
  readonly children: readonly NavNode[];
}

/** One drawn group: its name, its icon and colors, whether a rule follows it, and its items that show. */
interface NavGroupView {
  readonly label: string;
  readonly icon: string | null;
  readonly tone: { readonly icon: string; readonly line: string };
  /** A collapsible group as the open sections keep it; null for one that is always open. */
  readonly section: NasNavItem | null;
  readonly separator: boolean;
  readonly nodes: readonly NavNode[];
}

/**
 * The links in the sidebar and mobile menu.
 *
 * A row with a page is a link to it, active on that page alone; an item with children opens them by a
 * chevron at its row's end, or, with no page of its own, by its whole row; another site's row is a plain link that leaves the
 * application. A row's tag is a short word beside its label. Open sections are the tree's own, never written on the config; the icon
 * rail draws no children, and gives each row its label, with its count, as its name and on a tooltip. A section with no page of its
 * own, pressed on the rail, opens and says so (`railSectionPressed`), since its pages are drawn at the full width alone. A group
 * with an icon stands its rows beside a line in the group's tone. A collapsible group's name opens and closes its rows, and is one more
 * open section; the icon rail, which draws no group name, shows its rows always.
 */
@Component({
  selector: 'nas-nav-tree',
  imports: [RouterLink, RouterLinkActive, NasTooltip, NasTestId, NasGlyph, NgComponentOutlet, NgTemplateOutlet],
  templateUrl: './nav-tree.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class NasNavTree {
  private readonly shell = inject(NAS_SHELL);
  private readonly canShow = this.shell.canShow ?? showEveryItem;
  private readonly configMenu = menuOf(this.shell);
  protected readonly words = injectWords('shell', SHELL_WORDS);
  protected readonly iconComponent = this.shell.icon ?? NasShellIcon;

  /** Which menu it's for: the sidebar or the mobile menu. @default 'sidebar' */
  readonly form = input<NasNavTreeForm>('sidebar');
  /** Shows only the icons. @default false */
  readonly collapsed = input(false);
  /** A menu to show instead of the one from `provideNasShell`. @default null */
  readonly menu = input<readonly NasNavGroup[] | null>(null);
  /** The labels of the sections that start open. @default [] */
  readonly openSections = input<readonly string[]>([]);
  /** The test ID. A link is `{id}-row-{route}`, and the arrow of a section is `{id}-toggle-{route}`. @default null */
  readonly testId = input<string | null>(null);
  /** A link was clicked. */
  readonly linkPressed = output<void>();
  /** A section was clicked while the sidebar is collapsed. */
  readonly railSectionPressed = output<void>();

  private readonly drawn = computed(() => this.menu() ?? this.configMenu());
  /** Each collapsible group as a section with no page of its own, one object for each group, by which the open sections know it. */
  private readonly groupSections = new WeakMap<NasNavGroup, NasNavItem>();
  protected readonly groups = computed<NavGroupView[]>(() =>
    this.drawn().flatMap((group) =>
      visibleMenu([group], this.canShow).map((shown) => ({
        label: group.label,
        icon: group.icon ?? null,
        tone: TONE_LOOKS[group.tone ?? 'primary'],
        section: this.sectionOf(group),
        separator: !!group.separator,
        nodes: shown.items.map((item) => this.nodeOf(item)),
      })),
    ),
  );
  private readonly expansion = injectMenuExpansion(
    () => this.drawn().flatMap((group) => this.sectionOf(group) ?? group.items),
    // A group's section is the tree's own, and never the host's to judge: it shows while one of its rows does.
    (item) => this.isGroup(item) || this.canShow(item),
    () => this.openSections(),
  );
  protected readonly look = computed(() => LOOKS[this.form()]);
  /** An application with menu badges anchors each top icon in a relative box, where the rail pins the badge's dot. */
  protected readonly hasBadges = !!this.shell.badges;
  protected readonly activeRow = NAS_ACTIVE_ROW;

  /** What names a row on the icon rail, where its words are not drawn: its label, and its count where it has one. */
  protected railName(item: NasNavItem): string | null {
    if (!this.collapsed()) return null;
    const count = this.badgeCount(item);
    return count > 0 ? `${item.label}: ${count}` : item.label;
  }

  protected idOf(piece: 'row' | 'toggle' | 'group', item: NasNavItem): string | null {
    return testIdOf(this.testId(), `${piece}-${testIdKey(item.route ?? item.label)}`);
  }

  protected badgeCount(item: NasNavItem): number {
    return badgeCount(this.shell, item.badge);
  }

  protected badgeTone(item: NasNavItem): NasBadgeTone {
    return badgeTone(this.shell, item.badge);
  }

  protected isOpen(item: NasNavItem): boolean {
    return this.expansion.isOpen(item);
  }

  protected toggle(item: NasNavItem): void {
    this.expansion.toggle(item);
  }

  /** A section with no page of its own, pressed: it opens or closes. On the icon rail, where nothing shows it open, it only opens. */
  protected pressSection(item: NasNavItem, event: Event): void {
    if (!this.collapsed()) {
      this.toggle(item);
      return;
    }
    if (!this.isOpen(item)) this.toggle(item);
    // Safari gives a pressed button no focus of its own.
    (event.currentTarget as HTMLElement).focus();
    this.railSectionPressed.emit();
  }

  /** The classes of a heading with an icon or a chevron. */
  protected headingClass(group: NavGroupView): string {
    const { headingRow, headingStart, headingButton } = this.look();
    return [headingRow, group.icon ? headingStart.icon : headingStart.name, group.section ? headingButton : ''].filter(Boolean).join(' ');
  }

  /** The classes of a group's list: a plain group's on the icon rail, which draws no heading and no line. */
  protected rowsClass(group: NavGroupView): string {
    if (this.collapsed()) return PLAIN_ROWS_LOOK;
    if (group.icon) return `${this.look().besideRows} ${group.tone.line}`;
    return group.section ? this.look().openRows : PLAIN_ROWS_LOOK;
  }

  private sectionOf(group: NasNavGroup): NasNavItem | null {
    if (!group.collapsible) return null;
    const known = this.groupSections.get(group);
    if (known) return known;
    const section: NasNavItem = { label: group.label, route: null, children: group.items };
    this.groupSections.set(group, section);
    return section;
  }

  private isGroup(item: NasNavItem): boolean {
    return this.drawn().some((group) => this.groupSections.get(group) === item);
  }

  private nodeOf(item: NasNavItem): NavNode {
    return { item, children: (item.children ?? []).filter((child) => showsItem(child, this.canShow)).map((child) => this.nodeOf(child)) };
  }
}
