import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input, output, signal } from '@angular/core';
import {
  formatBytes,
  NAS_UI_KIT,
  NasAriaIds,
  NasGlyph,
  NasIds,
  NasTestId,
  testIdOf,
  ɵEN_UNITS as EN_UNITS,
  ɵinjectWords as injectWords,
} from '@naswerks/ui-kit/core';
import { NasProgress } from '@naswerks/ui-kit/progress';

/** A rejected file, with the reason. */
export interface NasFileRefusal {
  readonly file: File;
  readonly reason: 'type' | 'size' | 'count';
}

/** The upload progress of a file. */
export interface NasFileProgress {
  readonly file: File;
  /** The progress as a percentage, or null if it's unknown. */
  readonly value: number | null;
}

/** Whether a file is one of the types an `accept` list names: an extension (`.csv`), a family (`image/*`), a type (`text/csv`) or all. */
export function acceptsFile(accept: string, file: Pick<File, 'name' | 'type'>): boolean {
  const tokens = accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0 || tokens.includes('*/*')) return true;
  const name = file.name.toLowerCase();
  const type = (file.type || '').toLowerCase();
  return tokens.some((token) =>
    token.startsWith('.') ? name.endsWith(token) : token.endsWith('/*') ? type.startsWith(token.slice(0, -1)) : type === token,
  );
}

/**
 * An area for dropping or choosing files.
 *
 * Every file is checked before it goes
 * anywhere: its type against `accept`, its size against `maxSize`, and how many came at once against `maxFiles`. The files it takes
 * are `added`, those it refuses are `refused` and drawn under the area, one line each with its reason, said aloud as they appear.
 * Sending the files is the host's; the host may show how far each has come through `progress`, a bar per file.
 */
@Component({
  selector: 'nas-file-drop',
  imports: [NasAriaIds, NasGlyph, NasProgress, NasTestId],
  templateUrl: './file-drop.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class NasFileDrop {
  /** The file types to accept, as in a file input. Add the extension too, such as `.csv,text/csv`. @default '' */
  readonly accept = input<string>('');
  /** The largest file to accept, in bytes. @default null */
  readonly maxSize = input<number | null>(null);
  /** The most files to accept at once. @default 1 */
  readonly maxFiles = input<number>(1);
  /** A text that says which files are allowed. @default null */
  readonly hint = input<string | null>(null);
  /** The upload progress of each file. @default [] */
  readonly progress = input<readonly NasFileProgress[]>([]);
  /** Disables the area. @default false */
  readonly disabled = input(false, { transform: booleanAttribute });
  /** The test ID. The rejected files are `{id}-refused`. @default null */
  readonly testId = input<string | null>(null);
  /** The files that were accepted. */
  readonly added = output<readonly File[]>();
  /** The files that were rejected, with the reason. */
  readonly refused = output<readonly NasFileRefusal[]>();

  private readonly kit = inject(NAS_UI_KIT);
  private readonly units = injectWords('units', EN_UNITS);
  protected readonly words = injectWords('fileDrop', {
    drop: (many) => (many ? 'Drop files here, or' : 'Drop a file here, or'),
    choose: (many) => (many ? 'Choose files' : 'Choose a file'),
    progress: 'Uploading',
    refusedType: (name) => `${name}: file type not allowed`,
    refusedSize: (name, limit) => `${name}: larger than ${limit}`,
    refusedCount: (name, most) => `${name}: more than ${most} ${most === 1 ? 'file' : 'files'} at once`,
  });
  protected readonly hintId = `${inject(NasIds).next('nas-file-drop')}-hint`;
  /** A drag carrying files is over the area. */
  protected readonly over = signal(false);
  /** The last drop's refusals, drawn under the area. */
  protected readonly refusals = signal<readonly NasFileRefusal[]>([]);
  protected readonly many = computed(() => this.maxFiles() > 1);
  protected readonly refusedId = computed(() => testIdOf(this.testId(), 'refused'));

  /** A refusal in words. */
  /** The most a file may hold, in the app's own figures and units. */
  private limit(): string {
    return formatBytes(this.maxSize(), this.kit.formats.number, this.units) ?? '';
  }

  protected say(refusal: NasFileRefusal): string {
    if (refusal.reason === 'type') return this.words.refusedType(refusal.file.name);
    if (refusal.reason === 'size') return this.words.refusedSize(refusal.file.name, this.limit());
    return this.words.refusedCount(refusal.file.name, this.maxFiles());
  }

  protected onChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.take([...(input.files ?? [])]);
    // The same file chosen again is a new choice.
    input.value = '';
  }

  protected onDragOver(event: DragEvent): void {
    // Disabled, the area still answers the drag, with no effect: left to the browser, a file let go here would open over the page.
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = this.disabled() ? 'none' : 'copy';
    this.over.set(!this.disabled());
  }

  protected onDragLeave(event: DragEvent): void {
    const area = event.currentTarget as Element;
    if (event.relatedTarget instanceof Node && area.contains(event.relatedTarget)) return;
    this.over.set(false);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.over.set(false);
    if (this.disabled()) return;
    this.take([...(event.dataTransfer?.files ?? [])]);
  }

  /** Checks each file: its type, its size, and its place among the most at once. */
  private take(files: readonly File[]): void {
    if (files.length === 0) return;
    const taken: File[] = [];
    const refused: NasFileRefusal[] = [];
    const limit = this.maxSize();
    for (const file of files) {
      if (!acceptsFile(this.accept(), file)) refused.push({ file, reason: 'type' });
      else if (limit !== null && file.size > limit) refused.push({ file, reason: 'size' });
      else if (taken.length >= this.maxFiles()) refused.push({ file, reason: 'count' });
      else taken.push(file);
    }
    this.refusals.set(refused);
    if (taken.length > 0) this.added.emit(taken);
    if (refused.length > 0) this.refused.emit(refused);
  }
}
