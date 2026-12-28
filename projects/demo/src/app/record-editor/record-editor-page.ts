import { CdkDrag, CdkDragHandle, CdkDropList, type CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  type WritableSignal,
  computed,
  inject,
  signal,
  viewChildren,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { NasGlyph, NasGrow } from '@naswerks/ui-kit';
import { NasBulletList } from '@naswerks/ui-kit/forms/bullet-list';
import { NasCombobox, type NasSuggest } from '@naswerks/ui-kit/forms/combobox';
import { NasControlState } from '@naswerks/ui-kit/forms/common';
import { NasDateRange } from '@naswerks/ui-kit/forms/date-range';
import { NasField, NasFieldInput, type NasFieldState } from '@naswerks/ui-kit/forms/field';
import { NasMoneyBox } from '@naswerks/ui-kit/forms/money-box';
import { NasMultiSelect } from '@naswerks/ui-kit/forms/multi-select';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { NasEditorFrame, type NasSaveState } from '@naswerks/ui-kit/layouts';
import { NasTree } from '@naswerks/ui-kit/lists/tree';
import { COMPANIES, CURRENCIES, FIRST, PEOPLE, PRIORITIES, REGIONS, TAGS, TIERS, type DemoRecord, type RecordLine } from './record-data';

/** How the switch draws every field: one of the field frame's states, or editable with an error on each. */
type Look = NasFieldState | 'error';

type Fields = { readonly [K in keyof DemoRecord]: WritableSignal<DemoRecord[K]> };

/** A writable signal per field of a record. */
function fieldsOf(record: DemoRecord): Fields {
  return Object.fromEntries(Object.entries(record).map(([key, value]) => [key, signal(value)])) as unknown as Fields;
}

/**
 * The record editor: twenty fields in four sections, each in a field frame, drawn in any of the five states by the switch, one select
 * holding a value that is no longer offered. It saves by itself (each control's `committed`), and a stand-in server pushes the record
 * again ("Push a refresh", a `demo-push` event on the document, or every few seconds with `?auto`): the push writes every field but
 * the one a person is using (focused, or its panel open: the control's `active` signal), so a keystroke is never lost; a value written by the push
 * reports no change.
 */
@Component({
  selector: 'demo-record-editor-page',
  imports: [
    CdkDrag,
    CdkDragHandle,
    CdkDropList,
    NasBulletList,
    NasCombobox,
    NasDateRange,
    NasEditorFrame,
    NasField,
    NasFieldInput,
    NasGlyph,
    NasGrow,
    NasMoneyBox,
    NasMultiSelect,
    NasSelect,
    NasTree,
  ],
  templateUrl: './record-editor-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecordEditorPage {
  protected readonly tiers = TIERS;
  protected readonly tags = TAGS;
  protected readonly currencies = CURRENCIES;
  protected readonly people = PEOPLE;
  protected readonly priorities = PRIORITIES;
  protected readonly regions = REGIONS;
  protected readonly looks: readonly Look[] = ['editable', 'loading', 'preview', 'read-only', 'error'];

  /** The record as the stand-in server holds it, and the fields as the page shows them. */
  private server: DemoRecord = FIRST;
  protected readonly f = fieldsOf(FIRST);
  protected readonly look = signal<Look>('editable');
  protected readonly state = computed((): NasFieldState => {
    const look = this.look();
    return look === 'error' ? 'editable' : look;
  });
  protected readonly erring = computed(() => this.look() === 'error');
  protected readonly errors = [{ kind: 'server', message: 'The server refused this value' }];
  protected readonly regionsOpen = signal<readonly string[]>(['emea', 'americas']);
  protected readonly saveState = signal<NasSaveState>('saved');
  /** Every change a control reported: a push must add none. */
  protected readonly reported = signal(0);
  protected readonly pushes = signal(0);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly controls = viewChildren(NasControlState);
  private saving: ReturnType<typeof setTimeout> | undefined;

  /** Stands in for a server's search of companies. */
  protected readonly suggest: NasSuggest = (text) =>
    new Promise((answer) =>
      setTimeout(
        () =>
          answer(
            COMPANIES.filter((name) => name.toLowerCase().includes(text.trim().toLowerCase())).map((name) => ({
              value: name,
              label: name,
            })),
          ),
        200,
      ),
    );

  constructor() {
    const push = (): void => this.push();
    this.doc.addEventListener('demo-push', push);
    const auto = inject(ActivatedRoute).snapshot.queryParamMap.has('auto');
    const view = this.doc.defaultView;
    const timer = auto && view ? view.setInterval(push, 3000) : undefined;
    inject(DestroyRef).onDestroy(() => {
      this.doc.removeEventListener('demo-push', push);
      if (timer !== undefined) view?.clearInterval(timer);
      clearTimeout(this.saving);
    });
  }

  /** A person changed a field: the page says it is not saved yet. */
  protected typed(): void {
    this.reported.update((n) => n + 1);
    if (this.saveState() !== 'saving') this.saveState.set('unsaved');
  }

  /** A person's change is final: the page saves it by itself. */
  protected committed(): void {
    this.reported.update((n) => n + 1);
    this.saveState.set('saving');
    clearTimeout(this.saving);
    this.saving = setTimeout(() => {
      this.server = this.snapshot();
      this.saveState.set('saved');
    }, 500);
  }

  /** A native box's text, as a person types it. */
  protected write<K extends keyof DemoRecord>(key: K, event: Event): void {
    (this.f[key] as WritableSignal<unknown>).set((event.target as HTMLInputElement).value);
    this.typed();
  }

  /** The fields a person is using: focus inside one, or a control of it with its panel open. */
  private inUse(): ReadonlySet<string> {
    const keys = new Set<string>();
    const focused = this.doc.activeElement;
    for (const field of this.host.querySelectorAll('[data-field]')) {
      if (focused && field.contains(focused)) keys.add(field.getAttribute('data-field')!);
    }
    for (const control of this.controls()) {
      const key = control.active() ? control.focusTarget()?.closest('[data-field]')?.getAttribute('data-field') : null;
      if (key) keys.add(key);
    }
    return keys;
  }

  /**
   * The stand-in server pushes the record again, a little changed (its reference moves on). Every field takes the server's value but
   * the one in use, which keeps what the person has typed.
   */
  protected push(): void {
    this.pushes.update((n) => n + 1);
    this.server = { ...this.server, reference: `Ref ${1000 + this.pushes() + 1}` };
    const keep = this.inUse();
    for (const [key, value] of Object.entries(this.server)) {
      if (keep.has(key)) continue;
      (this.f[key as keyof DemoRecord] as WritableSignal<unknown>).set(value);
    }
  }

  private snapshot(): DemoRecord {
    return Object.fromEntries(
      Object.entries(this.f).map(([key, field]) => [key, (field as WritableSignal<unknown>)()]),
    ) as unknown as DemoRecord;
  }

  protected addLine(): void {
    const lines = this.f.lines();
    this.f.lines.set([...lines, { id: `l${Date.now()}`, item: '', quantity: 1 }]);
    this.committed();
  }

  protected removeLine(line: RecordLine): void {
    this.f.lines.set(this.f.lines().filter((l) => l.id !== line.id));
    this.committed();
  }

  protected moveLine(event: CdkDragDrop<readonly RecordLine[]>): void {
    if (event.previousIndex === event.currentIndex) return;
    const lines = [...this.f.lines()];
    moveItemInArray(lines, event.previousIndex, event.currentIndex);
    this.f.lines.set(lines);
    this.committed();
  }

  protected editLine(line: RecordLine, item: string): void {
    this.f.lines.set(this.f.lines().map((l) => (l.id === line.id ? { ...l, item } : l)));
    this.typed();
  }
}
