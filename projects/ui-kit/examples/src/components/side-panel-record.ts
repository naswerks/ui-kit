import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { NasGlyph, NasSidePanel } from '@naswerks/ui-kit';

/**
 * A record in a panel of its own width, with buttons in its header.
 *
 * A line of the record opens in the same panel, with a back button before the heading. Focus moves with what the panel shows. */
@Component({
  selector: 'nas-example-side-panel-record',
  imports: [NasGlyph, NasSidePanel],
  templateUrl: './side-panel-record.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleSidePanelRecord {
  private readonly injector = inject(Injector);
  private readonly backButton = viewChild<ElementRef<HTMLElement>>('backButton');
  private readonly lineButtons = viewChildren<ElementRef<HTMLElement>>('lineButton');

  protected readonly lines = ['Design review', 'Hosting', 'Support'];
  protected readonly at = signal<number | null>(null);
  protected readonly open = computed(() => {
    const at = this.at();
    return at === null ? null : (this.lines[at] ?? null);
  });
  protected readonly said = signal('');

  protected show(at: number): void {
    this.at.set(at);
    afterNextRender(() => this.backButton()?.nativeElement.focus(), { injector: this.injector });
  }

  protected back(): void {
    const from = this.at() ?? 0;
    this.at.set(null);
    afterNextRender(() => this.lineButtons()[from]?.nativeElement.focus(), { injector: this.injector });
  }
}
