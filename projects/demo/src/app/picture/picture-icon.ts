import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** The drawings of the picture's menu, by name: strokes on a 24-unit grid. */
const DRAWN: Readonly<Record<string, string>> = {
  home: 'M4 11.5 12 5l8 6.5M6.5 10v9h11v-9M10 19v-5h4v5',
  invoice: 'M7 4h10v16l-2.5-1.6L12 20l-2.5-1.6L7 20zM10 9h4M10 13h4',
  people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3.5 19c.4-3 2.5-5 5.5-5s5.1 2 5.5 5M16 5.500a3 3 0 0 1 0 5M17.5 14.300c1.7.7 2.7 2.4 3 4.7',
  chart: 'M5 19V9M10 19V5M15 19v-7M20 19v-4',
  settings:
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.300l1.4 1.400M16.3 16.300l1.4 1.400M17.7 6.300l-1.4 1.400M7.7 16.300l-1.4 1.4',
};

/** The picture's own icons, as a host gives the shell its icon component. */
@Component({
  selector: 'demo-picture-icon',
  templateUrl: './picture-icon.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex size-full items-center justify-center' },
})
export class PictureIcon {
  readonly icon = input.required<string>();
  protected readonly path = computed(() => DRAWN[this.icon()] ?? '');
}
