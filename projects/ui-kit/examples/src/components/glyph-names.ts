import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NAS_GLYPHS, NasGlyph, type NasGlyphName } from '@naswerks/ui-kit';

/** All the icons and their names. */
@Component({
  selector: 'nas-example-glyph-names',
  imports: [NasGlyph],
  templateUrl: './glyph-names.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGlyphNames {
  protected readonly names = Object.keys(NAS_GLYPHS) as NasGlyphName[];
}
