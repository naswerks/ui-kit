import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, type Type } from '@angular/core';
import { NAS_UI_KIT, type NasGlyphDrawing, type NasGlyphValue } from '../ui-kit/ui-kit';
import { NAS_GLYPHS_ALONG_THE_LINE } from './glyphs';

/**
 * Shows an icon by its name.
 *
 * It draws the registered drawing's paths in the text color,
 * or the host's own icon component registered under that name. Always decorative: a reader skips it, and the control it sits in
 * carries the name. A glyph that points along the line (back, next) turns over on a right-to-left page.
 */
@Component({
  selector: 'nas-glyph',
  imports: [NgComponentOutlet],
  templateUrl: './glyph.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-block shrink-0',
    '[class.inline-block]': '!inline()',
    '[class.contents]': 'inline()',
    'aria-hidden': 'true',
    '[attr.data-glyph]': 'name()',
    '[class.rtl:-scale-x-100]': 'alongTheLine()',
  },
})
export class NasGlyph {
  /** The name of the icon. */
  readonly name = input.required<string>();

  private readonly glyphs = inject(NAS_UI_KIT).glyphs;
  protected readonly alongTheLine = computed(() => NAS_GLYPHS_ALONG_THE_LINE.has(this.name()));
  protected readonly drawing = computed((): NasGlyphDrawing | null => {
    const value = this.glyphs[this.name()];
    return value && typeof value === 'object' && 'paths' in value ? value : null;
  });
  protected readonly component = computed((): Type<unknown> | null => {
    const value: NasGlyphValue | undefined = this.glyphs[this.name()];
    if (typeof value === 'function') return value;
    return value && 'component' in value ? value.component : null;
  });
  /** A registered component that draws at its line's width: the glyph's own box gives way (`display: contents`). */
  protected readonly inline = computed(() => {
    const value = this.glyphs[this.name()];
    return !!value && typeof value === 'object' && 'component' in value && value.inline === true;
  });
}
