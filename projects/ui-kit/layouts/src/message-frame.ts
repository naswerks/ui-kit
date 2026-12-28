import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NasGlyph, NasTestId } from '@naswerks/ui-kit/core';

/**
 * A full page for one message, such as "Page not found".
 *
 * Its `role` says how a reader hears it: `status` (said when the reader is
 * free), `alert` (said at once) or none.
 */
@Component({
  selector: 'nas-message-frame',
  imports: [NasGlyph, NasTestId],
  templateUrl: './message-frame.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class NasMessageFrame {
  /** The message. */
  readonly text = input.required<string>();
  /** The name of the icon. @default 'info' */
  readonly glyph = input<string>('info');
  /** How screen readers read the message. @default 'status' */
  readonly role = input<'status' | 'alert' | null>('status');
  /** The test ID. @default null */
  readonly testId = input<string | null>(null);
}
