import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasFileDrop, type NasFileProgress } from '@naswerks/ui-kit';

/** Up to five attachments at once, each checked first; the uploads are the host's, a bar for each shown in the area. */
@Component({
  selector: 'nas-example-file-drop-attachments',
  imports: [NasFileDrop],
  templateUrl: './file-drop-attachments.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleFileDropAttachments {
  protected readonly uploads = signal<readonly NasFileProgress[]>([]);
  protected readonly names = signal<readonly string[]>([]);

  /** Stands in for the uploads: each bar fills at its own pace, and a file's name moves to the list once it is sent. */
  protected upload(files: readonly File[]): void {
    this.uploads.update((all) => [...all, ...files.map((file) => ({ file, value: 0 }))]);
    files.forEach((file, i) => {
      const timer = setInterval(
        () => {
          const value = (this.uploads().find((each) => each.file === file)?.value ?? 0) + 25;
          if (value < 100) {
            this.uploads.update((all) => all.map((each) => (each.file === file ? { file, value } : each)));
            return;
          }
          clearInterval(timer);
          this.uploads.update((all) => all.filter((each) => each.file !== file));
          this.names.update((all) => [...all, file.name]);
        },
        300 + 150 * i,
      );
    });
  }
}
