import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasDateRange, type NasDateRangePreset, type NasDateRangeValue } from '@naswerks/ui-kit/forms/date-range';

/** A day `days` before today, as the date box writes it, in the browser's time zone. */
function daysAgo(days: number): string {
  const day = new Date();
  day.setDate(day.getDate() - days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

/** A report's range: From and To, either end open, and three presets worked out when pressed. */
@Component({
  selector: 'nas-example-date-range-report',
  imports: [NasDateRange],
  templateUrl: './date-range-report.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleDateRangeReport {
  protected readonly range = signal<NasDateRangeValue>({ from: '2026-03-01', to: '2026-03-31' });
  protected readonly presets: readonly NasDateRangePreset[] = [
    { id: 'day', label: 'Last day', range: () => ({ from: daysAgo(1), to: daysAgo(0) }) },
    { id: 'week', label: 'Last week', range: () => ({ from: daysAgo(7), to: daysAgo(0) }) },
    { id: 'month', label: 'Last month', range: () => ({ from: daysAgo(30), to: daysAgo(0) }) },
  ];
}
