import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, Injector, computed, inject, input } from '@angular/core';
import { NAS_EXAMPLES, type NasExample } from '@naswerks/ui-kit/examples';

/** One part's page: its description, then every example, each under its name and caption, drawn live. */
@Component({
  selector: 'demo-part-page',
  imports: [NgComponentOutlet],
  templateUrl: './part-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PartPage {
  /** The part's id, from the route's data. */
  readonly part = input.required<string>();

  private readonly injector = inject(Injector);
  protected readonly entry = computed(() => NAS_EXAMPLES.find((entry) => entry.id === this.part()) ?? null);

  /** Each example with what it draws and the injector its providers make. */
  protected readonly examples = computed(() =>
    (this.entry()?.examples ?? []).map((example: NasExample) => ({
      example,
      draws: example.component ?? this.entry()!.component,
      inputs: example.inputs ?? {},
      injector: example.providers?.length ? Injector.create({ providers: [...example.providers], parent: this.injector }) : this.injector,
    })),
  );
}
