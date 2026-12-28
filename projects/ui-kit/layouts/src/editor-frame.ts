import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input } from '@angular/core';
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
  /** The sections to link to. Each needs the ID of its element. @default [] */
  readonly sections = input<readonly NasFrameSection[]>([]);
  /** The test ID. The save status is `{id}-save` and a section link is `{id}-section-{section id}`. @default null */
  readonly testId = input<string | null>(null);

  private readonly doc = inject(DOCUMENT);
  protected readonly words = injectWords('editorFrame', {
    saved: 'All changes saved',
    saving: 'Saving',
    unsaved: 'Changes not saved yet',
    failed: 'Could not save',
    sections: 'Sections',
  });
  protected readonly saveId = computed(() => testIdOf(this.testId(), 'save'));
  protected readonly sectionId = (section: NasFrameSection) => testIdOf(this.testId(), `section-${section.id}`);

  /** Brings a section into view and focus (the host gives the section's element `tabindex="-1"` to take it). */
  protected jump(section: NasFrameSection): void {
    const target = this.doc.getElementById(section.id);
    target?.scrollIntoView?.({ block: 'start' });
    target?.focus({ preventScroll: true });
  }
}
