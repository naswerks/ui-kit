import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NAS_KEY, pressKey } from '@naswerks/ui-kit/testing';
import { NasPopover } from './popover';

@Component({
  imports: [NasPopover],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="btn btn-sm"
      data-part="trigger"
      [nasPopover]="card"
      nasPopoverWidth="30rem"
      nasPopoverAlign="end"
      nasPopoverPanelClass="house-card house-wide"
    >
      details
    </button>
    <span data-part="outside">outside</span>
    <ng-template #card
      ><div data-part="card"><button type="button" data-part="copy">Copy all</button></div></ng-template
    >
  `,
})
class HostComponent {}

describe('NasPopover (rich content behind a trigger)', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  async function render() {
    const fixture = TestBed.createComponent(HostComponent);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, trigger: el.querySelector('[data-part="trigger"]') as HTMLButtonElement };
  }

  async function settle(fixture: ComponentFixture<unknown>) {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const card = () => document.querySelector('[data-part="card"]') as HTMLElement | null;

  it('the trigger keeps its own look and says it opens a dialog', async () => {
    const { trigger } = await render();
    expect(trigger.className).toBe('btn btn-sm');
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('a click opens the shared panel right after the trigger, at the width asked; a second click closes it', async () => {
    const { fixture, trigger } = await render();
    trigger.click();
    await settle(fixture);
    expect(card()).not.toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const pane = document.querySelector('[data-part="popover-panel"]') as HTMLElement;
    expect(pane.contains(card())).toBe(true);
    expect([...pane.classList]).toEqual(expect.arrayContaining(['rounded-box', 'border', 'bg-base-100', 'shadow-xl']));
    expect([...pane.classList].slice(-2), "the host's own classes, after the panel's").toEqual(['house-card', 'house-wide']);
    expect(
      pane.classList.contains('flex-col'),
      "a column: the CDK makes the pane a flex box, which set a card's heading beside its table",
    ).toBe(true);
    expect(pane.style.width).toBe('30rem');
    expect(pane.getAttribute('role'), 'the dialog its trigger announces').toBe('dialog');
    expect(pane.getAttribute('aria-labelledby')).toBe(trigger.id);
    expect(trigger.id).toMatch(/^nas-popover-trigger-\d+$/);
    // Inline placement (right after the trigger, inside a modal) needs the browser's popover API, which the test DOM
    // lacks — the CDK then falls back to its own container. The Playwright walk checks it in a browser.

    trigger.click();
    await settle(fixture);
    expect(card()).toBeNull();
  });

  it('Escape closes it and hands focus back to the trigger', async () => {
    const { fixture, trigger } = await render();
    trigger.click();
    await settle(fixture);
    (card()!.querySelector('[data-part="copy"]') as HTMLButtonElement).focus();
    const escape = pressKey(document.body, 'Escape', NAS_KEY.escape);
    await settle(fixture);
    expect(escape.defaultPrevented).toBe(true);
    expect(card()).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('open is read-only state, told by nasPopoverOpened and nasPopoverClosed; show() opens it, close() closes it', async () => {
    const { fixture, el, trigger } = await render();
    const popover = fixture.debugElement.query((node) => node.nativeElement === trigger).injector.get(NasPopover);
    const told: string[] = [];
    popover.opened.subscribe(() => told.push('opened'));
    popover.closed.subscribe(() => told.push('closed'));
    expect(popover.open()).toBe(false);
    expect('set' in popover.open, 'no caller writes it').toBe(false);
    popover.show();
    await settle(fixture);
    expect([popover.open(), trigger.getAttribute('aria-expanded'), !!card()]).toEqual([true, 'true', true]);
    popover.close(false);
    await settle(fixture);
    expect([popover.open(), trigger.getAttribute('aria-expanded'), !!card()]).toEqual([false, 'false', false]);
    trigger.click();
    await settle(fixture);
    (el.querySelector('[data-part="outside"]') as HTMLElement).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    (el.querySelector('[data-part="outside"]') as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle(fixture);
    expect(told).toEqual(['opened', 'closed', 'opened', 'closed']);
  });

  it('a click outside closes it; a click inside does not', async () => {
    const { fixture, el, trigger } = await render();
    trigger.click();
    await settle(fixture);
    card()!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle(fixture);
    expect(card()).not.toBeNull();

    const outside = el.querySelector('[data-part="outside"]') as HTMLElement;
    outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    outside.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle(fixture);
    expect(card()).toBeNull();
  });
});
