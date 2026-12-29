import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  NasAlertBanner,
  NasAvatar,
  NasClickOutside,
  NasConfirm,
  NasCopyButton,
  NasDialog,
  NasFileDrop,
  NasFollowBottom,
  NasGrow,
  NasProgress,
  NasSplitter,
  NasSteps,
  NasDetailList,
  NasTabs,
  NasEditableTitle,
  NasEmptyState,
  NasIdentityBand,
  NasLoadingSpinner,
  NasModalBand,
  NasPageHeader,
  NasPagination,
  NasRecordView,
  NasSidePanel,
  NasTabPanel,
  NasTooltip,
  NasTooltipButton,
  NasValue,
} from '@naswerks/ui-kit';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { NasCombobox } from '@naswerks/ui-kit/forms/combobox';
import { NasMenu } from '@naswerks/ui-kit/forms/menu';
import { NasPopover } from '@naswerks/ui-kit/forms/popover';
import { NasConfigField } from '@naswerks/ui-kit/forms/config-field';
import { NasDateRange } from '@naswerks/ui-kit/forms/date-range';
import { NasCalendar, NasCalendarRange } from '@naswerks/ui-kit/forms/calendar';
import { NasMoneyBox } from '@naswerks/ui-kit/forms/money-box';
import { NasNumberBox } from '@naswerks/ui-kit/forms/number-box';
import { NasBulletList } from '@naswerks/ui-kit/forms/bullet-list';
import { NasTree } from '@naswerks/ui-kit/lists/tree';
import { NasReorderList } from '@naswerks/ui-kit/lists/reorder';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTableRow, NasTableRowLink } from '@naswerks/ui-kit/table/row';
import { NasTableState } from '@naswerks/ui-kit/table/state';
import { NasInfiniteScroll } from '@naswerks/ui-kit/table/infinite-scroll';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';
import { NasRowSelect, NasRowSelectAll } from '@naswerks/ui-kit/table/select';
import { NasColumnPin } from '@naswerks/ui-kit/table/pin';
import { NasColumnResize } from '@naswerks/ui-kit/table/resize';
import { NasColumnFilter, NasFilterChips, type NasColumnFilters } from '@naswerks/ui-kit/table/filters';
import { NasCellError } from '@naswerks/ui-kit/table/cell-error';

interface Person {
  readonly id: string;
  readonly name: string;
  readonly team: string;
}

const PEOPLE: readonly Person[] = Array.from({ length: 60 }, (_, i) => ({
  id: `p${i}`,
  name: `Person ${i}`,
  team: ['North', 'East'][i % 2]!,
}));

/** One of each part, mounted eagerly, the table's among them; the multi-select alone is the lazy page's. */
@Component({
  selector: 'app-home',
  imports: [
    NasAlertBanner,
    NasAvatar,
    NasBulletList,
    NasClickOutside,
    NasCombobox,
    NasDateRange,
    NasCalendar,
    NasCalendarRange,
    NasDialog,
    NasFileDrop,
    NasFollowBottom,
    NasGrow,
    NasMoneyBox,
    NasNumberBox,
    NasProgress,
    NasReorderList,
    NasSplitter,
    NasSteps,
    NasTree,
    NasConfigField,
    NasCopyButton,
    NasDetailList,
    NasTabs,
    NasEditableTitle,
    NasEmptyState,
    NasIdentityBand,
    NasLoadingSpinner,
    NasMenu,
    NasModalBand,
    NasPageHeader,
    NasPagination,
    NasPopover,
    NasRecordView,
    NasSelect,
    NasSidePanel,
    NasTabPanel,
    NasTooltip,
    NasTooltipButton,
    NasValue,
    NasTable,
    NasTableScroll,
    NasStickyHeader,
    NasColumnSort,
    NasTableRow,
    NasTableRowLink,
    NasTableState,
    NasInfiniteScroll,
    NasVirtualRows,
    NasRowSelect,
    NasRowSelectAll,
    NasColumnPin,
    NasColumnResize,
    NasColumnFilter,
    NasFilterChips,
    NasCellError,
  ],
  templateUrl: './home.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  private readonly confirm = inject(NasConfirm);
  protected readonly options: NasOption<string>[] = [
    { value: 'north', label: 'North' },
    { value: 'south', label: 'South' },
  ];
  protected readonly plan = signal<string | null>('north');
  protected readonly text = signal('');
  protected readonly tab = signal<string | null>('one');
  protected readonly people = tableSource<Person, string, NasColumnFilters>({
    key: (row) => row.id,
    mode: 'append',
    filter: {},
    load: async ({ start, count, filter }) => {
      const kept = PEOPLE.filter((p) => !filter['team'] || p.team === filter['team']);
      return { rows: kept.slice(start, start + count), total: kept.length };
    },
  });

  protected ask(): void {
    void this.confirm.ask({ heading: 'Delete the report', act: 'Delete', run: async () => undefined });
  }
}
