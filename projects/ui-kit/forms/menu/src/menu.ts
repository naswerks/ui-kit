import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  contentChild,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NAS_UI_KIT, NasAriaIds, NasGlyph, NasIds, NasTestId } from '@naswerks/ui-kit/core';
import { NasListPanel, NasRow, type NasListDismiss, type NasMenuItem, type NasPickerSize } from '@naswerks/ui-kit/forms/common';

/** The icon trigger's classes, by size: whole literals, so the stylesheet build sees every one. A pill is the kit's pill look. */
const ICON: Record<NasPickerSize, string> = {
  md: 'btn btn-ghost btn-square',
  sm: 'btn btn-ghost btn-sm btn-square',
  xs: 'btn btn-ghost btn-xs btn-square',
};

/**
 * A button that opens a list of actions, links or choices.
 *
 * The trigger is a pill that names the menu, or an icon (three dots) at the end of a row or a
 * header; its sizes are the pickers' scale. A row template (`<ng-template [nasRow]="items" let-item>`) draws an item's inside.
 *
 * An item may also be a link to a page (`route` or `href`), a checkbox or a radio (`mark` and `checked`, the state the host's), or sit
 * under a group's heading; a rule may follow it.
 *
 * Keyboard: Arrow Down or Up on the trigger opens it on the first item; in the menu the arrows move, a letter jumps, Enter or Space
 * runs the item or follows its link, Escape closes, and focus comes back to the trigger. Space on a checkbox or a radio item leaves
 * the menu open. `picked` emits the item's id.
 */
@Component({
  selector: 'nas-menu',
  imports: [NasAriaIds, NasGlyph, NasListPanel, NasTestId],
  templateUrl: './menu.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' },
})
export class NasMenu {
  /** The items. @default [] */
  readonly items = input<readonly NasMenuItem[]>([]);
  /** The text on the button, or the label of the three-dot button for screen readers. */
  readonly label = input.required<string>();
  /** A button with text, or three dots. @default 'pill' */
  readonly variant = input<'pill' | 'icon'>('pill');
  /** The size. @default 'sm' */
  readonly size = input<NasPickerSize>('sm');
  /** Which edge of the button the menu lines up with. @default 'start' */
  readonly align = input<'start' | 'end'>('start');
  /** Disables the button. @default false */
  readonly disabled = input(false, { transform: booleanAttribute });
  /** The test ID. The menu is `{id}-panel` and an item is `{id}-option-{item id}`. @default null */
  readonly testId = input<string | null>(null);
  /** The user picked an item. Returns its ID. */
  readonly picked = output<string>();
  /** The menu opened. */
  readonly opened = output<void>();
  /** The menu closed. */
  readonly closed = output<void>();

  private readonly isShown = signal(false);
  /** Whether the menu is open. */
  readonly open = this.isShown.asReadonly();

  protected readonly menuId = inject(NasIds).next('nas-menu');
  protected readonly rowTemplate = contentChild(NasRow);
  private readonly looks = inject(NAS_UI_KIT).looks;
  protected readonly triggerClass = computed(() => (this.variant() === 'pill' ? this.looks.pillTrigger[this.size()] : ICON[this.size()]));

  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly panel = viewChild(NasListPanel);

  protected toggle(): void {
    if (this.isShown()) this.close(true);
    else this.show();
  }

  /** Opens the menu. */
  show(): void {
    if (this.disabled() || this.isShown()) return;
    this.isShown.set(true);
    this.opened.emit();
  }

  /** Closes the menu now (a Tab must not land in it on its way out); `refocus` hands focus back to the trigger. */
  protected close(refocus: boolean): void {
    if (!this.isShown()) return;
    this.isShown.set(false);
    this.panel()?.closeNow();
    if (refocus) this.trigger().nativeElement.focus();
    this.closed.emit();
  }

  protected onTriggerKeydown(event: KeyboardEvent): void {
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !this.disabled()) {
      event.preventDefault();
      this.show();
    }
  }

  /** Escape, Tab and the overlay leaving hand focus back; a press outside leaves it where it went. */
  protected onDismiss(why: NasListDismiss): void {
    this.close(why !== 'outside');
  }

  protected run(item: NasMenuItem): void {
    if (item.disabled) return;
    this.close(true);
    this.picked.emit(item.id);
  }
}
