import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, input, linkedSignal } from '@angular/core';
import { NasTestId } from '@naswerks/ui-kit/core';

/** The avatar's sizes, by the box's width and the initials' type: whole literals, so the stylesheet build sees every one. */
const SIZE = {
  sm: { box: 'w-8 rounded-full', textClass: 'text-xs' },
  md: { box: 'w-10 rounded-full', textClass: 'text-sm' },
  lg: { box: 'w-16 rounded-full', textClass: 'text-xl' },
} as const;

/** The first character of each of a name's first and last words, upper-cased: `Ada Brook` is `AB`, `Ada` is `A`. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0] ? [...words[0]][0] : '';
  const last = words.length > 1 ? [...words[words.length - 1]!][0] : '';
  return `${first ?? ''}${last ?? ''}`.toLocaleUpperCase();
}

/**
 * A person's picture, or their initials.
 *
 * The picture's
 * alternative text and the initials' name are the person's name, so a screen reader hears who it is either way.
 */
@Component({
  selector: 'nas-avatar',
  imports: [NasTestId],
  templateUrl: './avatar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' },
})
export class NasAvatar {
  /** The person's name. */
  readonly name = input.required<string>();
  /** The URL of the picture, or null for initials. @default null */
  readonly src = input<string | null>(null);
  /** The size. @default 'md' */
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  /** The test ID. @default null */
  readonly testId = input<string | null>(null);

  /** The picture failed to load: the initials stand in. A new picture gets its own chance. */
  private readonly failed = linkedSignal({ source: this.src, computation: () => false });
  protected readonly picture = computed(() => (this.failed() ? null : this.src()));
  protected readonly initials = computed(() => initialsOf(this.name()));
  protected readonly look = computed(() => SIZE[this.size()]);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // A server-rendered picture may have failed before the page's script ran: its `error` is past, and nothing says it again. A
    // drawing with no size of its own reads as nought wide too, so the browser is asked whether it can draw the picture.
    afterNextRender(() => {
      const picture = host.querySelector('img');
      const address = this.src();
      if (!picture?.complete || picture.naturalWidth > 0) return;
      picture.decode?.().catch(() => this.src() === address && this.failed.set(true));
    });
  }

  protected onFailed(): void {
    this.failed.set(true);
  }
}
