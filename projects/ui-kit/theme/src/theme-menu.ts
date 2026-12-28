import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {
  injectCoarsePointer,
  NasGlyph,
  NasTestId,
  testIdOf,
  ɵinjectMenuLayer as injectMenuLayer,
  ɵinjectWords as injectWords,
} from '@naswerks/ui-kit/core';
import { derivePalette, NAS_SCHEMES, oklchCss, themeModes, type NasScheme, type NasThemeId } from '@naswerks/ui-kit/engine';
import { engineThemeOf, NAS_THEMES, themeNameOf } from './registry';
import { NasThemeState } from './state';

/**
 * One dot of a registered theme's swatch, painted in the browser through the element's style object after it renders: a server
 * render carries no style attribute, which a strict content security policy would refuse.
 */
@Directive({ selector: '[nasSwatchDot]' })
class NasSwatchDot {
  /** The dot's color, a CSS color. */
  readonly nasSwatchDot = input.required<string>();

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      element.style.background = this.nasSwatchDot();
    });
  }
}

/** One theme's row: its id, its name and tag, and its swatch (four colors for a registered theme, its own variables for a plain one). */
interface ThemeRow {
  readonly id: NasThemeId;
  readonly name: string;
  readonly tag: string | undefined;
  /** A registered theme's ground, voice, second and spark in the scheme on screen; null for a plain theme, drawn from its own colors. */
  readonly dots: readonly string[] | null;
}

/**
 * A menu for choosing a theme and mode.
 *
 * Top to bottom: the scheme row
 * (Light, Dark, Darker), where the scheme comes from (the system, or the person's choice and the way back to it), then the themes,
 * the registered ones with a four-dot swatch and the plain daisyUI ones after them, and a host's own rows in `[extra-rows]`. It
 * closes on a press outside it, on focus moving on to something else, and on Escape.
 *
 * A choice the theme rules out (a scheme the theme lacks, any scheme under a plain theme, which keeps its own) is never hidden: it
 * is `aria-disabled`, keeps its tab stop and has its reason as its description, and pressing it says why on a line under its row.
 */
@Component({
  selector: 'nas-theme-menu',
  imports: [NasGlyph, NasSwatchDot, NasTestId],
  templateUrl: './theme-menu.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-block',
    '(focusout)': 'onFocusOut($event)',
  },
})
export class NasThemeMenu {
  /**
   * The test ID. The menu is `{id}-panel`, a mode is `{id}-scheme-{scheme}`, the system option is `{id}-system` and a theme is
   * `{id}-theme-{theme id}`.
   * @default null
   */
  readonly testId = input<string | null>(null);
  private readonly state = inject(NasThemeState);
  private readonly registry = inject(NAS_THEMES);
  private readonly menu = viewChild.required<ElementRef<HTMLDetailsElement>>('menu');
  protected readonly words = injectWords('themeMenu', {
    trigger: 'Theme',
    scheme: 'Scheme',
    schemes: { light: 'Light', dark: 'Dark', darker: 'Darker' },
    follow: 'Follow my system',
    following: 'Following your system',
    themes: 'Theme',
    lacks: (theme, scheme) => `${theme} has no ${scheme}`,
    ownScheme: (theme) => `${theme} sets its own scheme`,
  });
  protected readonly coarse = injectCoarsePointer();

  protected readonly activeTheme = this.state.shownTheme;
  protected readonly activeName = computed(() => {
    const theme = this.activeTheme();
    return theme === null ? '' : themeNameOf(this.registry, theme);
  });
  private readonly shown = this.state.shownScheme;
  /** Whether the theme on screen is an engine theme, which takes a scheme; a plain theme keeps its own. */
  protected readonly engineShown = computed(() => !!engineThemeOf(this.registry, this.activeTheme()));
  protected readonly schemeChosen = computed(() => this.state.scheme() !== null);
  /** The reason a pressed, ruled-out choice gave, and the row it is said under; cleared by any choice and by closing. */
  protected readonly said = signal<{ readonly row: string; readonly words: string } | null>(null);

  /** The scheme row: each scheme, current when shown, ruled out with its reason when the theme lacks it or keeps its own. */
  protected readonly schemes = computed(() => {
    const theme = this.activeTheme();
    const definition = engineThemeOf(this.registry, theme);
    const name = theme === null ? '' : themeNameOf(this.registry, theme);
    return NAS_SCHEMES.map((id) => ({
      id,
      label: this.words.schemes[id],
      current: this.engineShown() && id === this.shown(),
      reason: !definition
        ? this.words.ownScheme(name)
        : themeModes(definition).includes(id)
          ? null
          : this.words.lacks(name, this.words.schemes[id]),
    }));
  });

  /** The themes' rows: the registered ones, then the plain ones. */
  protected readonly rows = computed<readonly ThemeRow[]>(() => [
    ...this.registry.themes.map((theme) => {
      const p = derivePalette(theme, this.shown());
      return { id: theme.id, name: theme.name, tag: theme.tag, dots: [p.base300, p.primary, p.secondary, p.accent].map(oklchCss) };
    }),
    ...this.registry.plain.map((theme) => ({ id: theme.id, name: theme.name, tag: theme.tag, dots: null })),
  ]);

  constructor() {
    // Open, the menu closes on Escape, focus back on its trigger, and on a press outside it; what opens over it has both first.
    injectMenuLayer(() => this.menu().nativeElement, {
      opener: (menu) => menu.querySelector('summary'),
      close: (why) => this.close(this.menu().nativeElement, why === 'escape'),
    });
  }

  /** Focus moving on to something outside it closes it. Focus going nowhere is no move: Safari gives a pressed button none. */
  protected onFocusOut(event: FocusEvent): void {
    const details = this.menu().nativeElement;
    const next = event.relatedTarget as Node | null;
    if (next && !details.contains(next)) this.close(details, false);
  }

  protected idOf(piece: string): string | null {
    return testIdOf(this.testId(), piece);
  }

  private close(details: HTMLDetailsElement, refocus: boolean): void {
    if (!details.open) return;
    details.open = false;
    this.said.set(null);
    if (refocus) details.querySelector('summary')?.focus();
  }

  /** A ruled-out choice, pressed: it says why under its row instead of choosing. */
  protected say(row: string, words: string): void {
    this.said.set({ row, words });
  }

  protected setTheme(id: NasThemeId): void {
    this.said.set(null);
    this.state.setTheme(id);
  }

  protected setScheme(scheme: NasScheme): void {
    this.said.set(null);
    this.state.setScheme(scheme);
  }

  /** Follows the system's scheme again. */
  protected followSystem(): void {
    this.state.setScheme(null);
  }
}
