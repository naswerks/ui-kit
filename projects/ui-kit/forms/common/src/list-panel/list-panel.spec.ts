import { CdkConnectedOverlay } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NAS_KEY, pressKey } from '@naswerks/ui-kit/testing';
import type { NasOption } from '../option/option';
import { NasListPanel, type NasListDismiss } from './list-panel';

const ACTS: NasOption<string>[] = [
  { value: 'copy', label: 'Copy' },
  { value: 'open', label: 'Open', group: 'Go' },
  { value: 'gone', label: 'Gone', group: 'Go', disabled: true, disabledReason: 'deleted' },
];

/** The panel opened with no trigger, at a point on the page (a right-click): the list owns focus and its keys. */
@Component({
  imports: [NasListPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <nas-list-panel
    [at]="point"
    [open]="open()"
    [width]="width()"
    listId="at-point"
    label="Row"
    part="point-list"
    [options]="options()"
    [picked]="picked()"
    empty="Nothing to do"
    [failed]="failed()"
    (retry)="retries = retries + 1"
    (pick)="picks.push($event)"
    (dismiss)="onDismiss($event)"
  />`,
})
class AtPointHost {
  readonly point = { x: 120, y: 80 };
  readonly open = signal(false);
  readonly width = signal<'trigger' | 'exact'>('trigger');
  readonly options = signal(ACTS);
  readonly picked = signal<readonly string[]>([]);
  readonly failed = signal(false);
  readonly picks: (readonly string[])[] = [];
  retries = 0;
  readonly dismissed: NasListDismiss[] = [];

  onDismiss(why: NasListDismiss): void {
    this.dismissed.push(why);
    this.open.set(false);
  }
}

/** The panel opened under a trigger that stands inside an element of the page that scrolls. */
@Component({
  imports: [NasListPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div data-scroller>
    <button #trigger type="button" data-trigger>Row</button>
    <nas-list-panel
      [at]="trigger"
      [open]="open()"
      listId="under"
      label="Row"
      part="under-list"
      [options]="options"
      [picked]="[]"
      (dismiss)="onDismiss($event)"
    />
  </div>`,
})
class UnderTriggerHost {
  readonly open = signal(true);
  readonly options = ACTS;
  readonly dismissed: NasListDismiss[] = [];

  onDismiss(why: NasListDismiss): void {
    this.dismissed.push(why);
    this.open.set(false);
  }
}

async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('NasListPanel (the list panel, apart from any trigger)', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  const list = () => document.querySelector('[data-part="point-list"]') as HTMLElement | null;
  const active = (owner: HTMLElement) => document.getElementById(owner.getAttribute('aria-activedescendant') ?? '');

  async function opened() {
    const fixture = TestBed.createComponent(AtPointHost);
    await settle(fixture);
    expect(list(), 'closed, nothing is on the page').toBeNull();
    fixture.componentInstance.open.set(true);
    await settle(fixture);
    return fixture;
  }

  it("at exactly its trigger's width the surface sets no minimum of its own; at a trigger's width it keeps one", async () => {
    const fixture = await opened();
    expect(list()!.classList.contains('min-w-48'), 'at least the trigger').toBe(true);
    fixture.componentInstance.open.set(false);
    fixture.componentInstance.width.set('exact');
    await settle(fixture);
    fixture.componentInstance.open.set(true);
    await settle(fixture);
    expect(list()!.classList.contains('min-w-48')).toBe(false);
    expect([...list()!.classList]).toEqual(expect.arrayContaining(['nas-float', 'w-full', 'rounded-box', 'shadow-xl', 'max-h-72']));
  });

  it('opens at a point on the shared surface, the list taking focus: a listbox under its headings', async () => {
    await opened();
    const el = list()!;
    expect(el.getAttribute('role')).toBe('listbox');
    expect(el.id).toBe('at-point');
    expect(el.getAttribute('aria-label')).toBe('Row');
    expect(el.classList.contains('rounded-box') && el.classList.contains('shadow-xl'), "the one panel's surface").toBe(true);
    expect(document.activeElement, 'no trigger: the list owns focus').toBe(el);
    expect([...el.querySelectorAll('[role="group"]')].map((g) => g.getAttribute('aria-label'))).toEqual(['Go']);
    expect([...el.querySelectorAll('[role="option"]')].map((o) => o.id)).toEqual([
      'at-point-option-copy',
      'at-point-option-open',
      'at-point-option-gone',
    ]);
  });

  it('it owns its keys: the arrows move, a disabled row is reached and never picked, Enter picks', async () => {
    const fixture = await opened();
    const el = list()!;
    expect(active(el)?.id, 'the first row').toBe('at-point-option-copy');
    pressKey(el, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    pressKey(el, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    expect(active(el)?.id).toBe('at-point-option-gone');
    pressKey(el, 'Enter', NAS_KEY.enter);
    await settle(fixture);
    expect(fixture.componentInstance.picks, 'a disabled row picks nothing').toEqual([]);
    pressKey(el, 'ArrowUp', NAS_KEY.up);
    await settle(fixture);
    pressKey(el, 'Enter', NAS_KEY.enter);
    await settle(fixture);
    expect(fixture.componentInstance.picks).toEqual([['open']]);
  });

  it('a single list holding a disabled pick hears it picked, and Enter, Space and a click pick another row', async () => {
    const fixture = TestBed.createComponent(AtPointHost);
    fixture.componentInstance.picked.set(['gone']);
    fixture.componentInstance.open.set(true);
    await settle(fixture);
    const el = list()!;
    const gone = document.getElementById('at-point-option-gone')!;
    expect([gone.getAttribute('aria-selected'), gone.getAttribute('aria-disabled')], 'heard as it is drawn').toEqual(['true', 'true']);
    expect(active(el)?.id, 'it opens on the pick, as on any').toBe('at-point-option-gone');
    pressKey(el, 'ArrowUp', NAS_KEY.up);
    await settle(fixture);
    expect(active(el)?.id).toBe('at-point-option-open');
    pressKey(el, 'Enter', NAS_KEY.enter);
    await settle(fixture);
    pressKey(el, ' ', NAS_KEY.space);
    await settle(fixture);
    (document.getElementById('at-point-option-copy') as HTMLElement).click();
    await settle(fixture);
    expect(fixture.componentInstance.picks, "Enter and Space take the keyboard's row, a click its own; never the disabled pick").toEqual([
      ['open'],
      ['open'],
      ['copy'],
    ]);
  });

  it("an open panel places itself again when anything outside it scrolls; its own list's scrolling, and a closed panel, do nothing", async () => {
    const fixture = await opened();
    // The overlay's directive stands on a template, which is a node and never an element.
    const overlay = fixture.debugElement.queryAllNodes(By.directive(CdkConnectedOverlay))[0]!.injector.get(CdkConnectedOverlay);
    const placed = vi.spyOn(overlay.overlayRef, 'updatePosition');
    document.body.dispatchEvent(new Event('scroll'));
    expect(placed, 'an element of the page scrolled').toHaveBeenCalledTimes(1);
    document.dispatchEvent(new Event('scroll'));
    expect(placed, 'the window scrolled: the overlay follows that itself, once').toHaveBeenCalledTimes(2);
    list()!.dispatchEvent(new Event('scroll'));
    expect(placed, "the panel's own list").toHaveBeenCalledTimes(2);
    fixture.componentInstance.open.set(false);
    await settle(fixture);
    document.body.dispatchEvent(new Event('scroll'));
    expect(placed, 'closed').toHaveBeenCalledTimes(2);
  });

  it('a panel whose trigger has left the view of what scrolled asks to close; one still in view stays', async () => {
    const fixture = TestBed.createComponent(UnderTriggerHost);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const scroller = el.querySelector<HTMLElement>('[data-scroller]')!;
    const trigger = el.querySelector<HTMLElement>('[data-trigger]')!;
    const box = (top: number, bottom: number) => ({
      top,
      bottom,
      left: 0,
      right: 300,
      width: 300,
      height: bottom - top,
      x: 0,
      y: top,
      toJSON: () => ({}),
    });
    scroller.getBoundingClientRect = () => box(100, 500);
    trigger.getBoundingClientRect = () => box(120, 160);
    scroller.dispatchEvent(new Event('scroll'));
    expect(fixture.componentInstance.dismissed, 'the trigger is in view').toEqual([]);
    // A scroller elsewhere on the page cannot have moved the trigger, wherever the trigger stands against its box.
    const elsewhere = document.body.appendChild(document.createElement('div'));
    elsewhere.getBoundingClientRect = () => box(600, 700);
    elsewhere.dispatchEvent(new Event('scroll'));
    expect(fixture.componentInstance.dismissed, 'another scroller, which does not hold the trigger').toEqual([]);
    elsewhere.remove();
    trigger.getBoundingClientRect = () => box(40, 80);
    scroller.dispatchEvent(new Event('scroll'));
    expect(fixture.componentInstance.dismissed, 'the trigger went above the top of what scrolled').toEqual(['outside']);
    await settle(fixture);
    fixture.nativeElement.remove();
  });

  it('Escape asks to close, and stops there; the opener closes it', async () => {
    const fixture = await opened();
    const escape = pressKey(list()!, 'Escape', NAS_KEY.escape);
    await settle(fixture);
    expect(escape.defaultPrevented).toBe(true);
    expect(fixture.componentInstance.dismissed).toEqual(['escape']);
    expect(list()).toBeNull();
  });

  it('nothing to choose is a quiet line, never an option', async () => {
    const fixture = TestBed.createComponent(AtPointHost);
    fixture.componentInstance.options.set([]);
    fixture.componentInstance.open.set(true);
    await settle(fixture);
    const line = list()!.querySelector('[data-part="list-empty"]');
    expect(line?.textContent?.trim()).toBe('Nothing to do');
    expect(line?.getAttribute('role')).toBe('presentation');
    expect(list()!.querySelectorAll('[role="option"]').length).toBe(0);
  });

  it('options that could not be loaded are a quiet line over a Retry row, pressed by Enter or a click as often as it stands', async () => {
    const fixture = TestBed.createComponent(AtPointHost);
    fixture.componentInstance.options.set([]);
    fixture.componentInstance.failed.set(true);
    fixture.componentInstance.open.set(true);
    await settle(fixture);
    const el = list()!;
    const line = el.querySelector('[data-part="list-failed"]')!;
    expect([line.textContent?.trim(), line.getAttribute('role'), line.id]).toEqual([
      'Could not load options',
      'presentation',
      'at-point-failed',
    ]);
    expect(el.querySelector('[data-part="list-empty"]'), 'never the line for nothing to choose').toBeNull();
    const retry = el.querySelector<HTMLElement>('[data-part="list-retry"]')!;
    expect([retry.getAttribute('role'), retry.id, active(el)?.id]).toEqual(['option', 'at-point-retry', 'at-point-retry']);
    for (const press of [() => pressKey(el, 'Enter', NAS_KEY.enter), () => pressKey(el, 'Enter', NAS_KEY.enter), () => retry.click()]) {
      press();
      await settle(fixture);
    }
    expect([fixture.componentInstance.retries, fixture.componentInstance.picks]).toEqual([3, []]);
  });
});
