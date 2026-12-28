import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { expectGolden, goldenPath, serializeForGolden } from '../../test-support/dom-golden';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { fakeScreen, NAS_DESKTOP, NAS_KEY, NAS_PHONE, pressKey, type NasFakeScreen } from '@naswerks/ui-kit/testing';
import { NasTooltip } from '@naswerks/ui-kit/tooltip';
import { NasTooltipButton } from './tooltip-button';

/** A fact found nowhere else on the page, beside the figure it is about. */
@Component({
  imports: [NasTooltipButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p>Budget <nas-tooltip-button label="About the token budget" text="The budget resets at midnight UTC." /></p>
    <button type="button" data-testid="elsewhere">elsewhere</button>`,
})
class FactHost {}

/**
 * The tooltip button: a fact found nowhere else gets a small button that takes focus and
 * opens it — named by what it is about, the words a screen reader's at rest and in the bubble while it is open; a press
 * (a click, or Enter or Space, a button's own activation) toggles the bubble, Escape closes it with the focus kept.
 */
describe('nas-tooltip-button', () => {
  let screen: NasFakeScreen;
  afterEach(() => {
    screen.restore();
    document.querySelectorAll('[data-part="tooltip"]').forEach((bubble) => bubble.remove());
  });

  const render = async (shape = NAS_DESKTOP) => {
    screen = fakeScreen(shape);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(FactHost);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const button = el.querySelector('[data-part="tooltip-button"]') as HTMLButtonElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    const bubble = () => document.querySelector('[data-part="tooltip"][role="tooltip"]');
    return { fixture, el, button, settle, bubble };
  };

  it('a button that takes focus, named by what the fact is about, the fact its description at rest', async () => {
    const { button, fixture } = await render();
    expect([button.tagName, button.getAttribute('type'), button.getAttribute('aria-label')]).toEqual([
      'BUTTON',
      'button',
      'About the token budget',
    ]);
    button.focus();
    expect(document.activeElement).toBe(button);
    expect(button.getAttribute('aria-description'), 'a mouse: the words as the description at rest, the bubble on a press').toBe(
      'The budget resets at midnight UTC.',
    );
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fixture.nativeElement.remove();

    const touch = await render(NAS_PHONE);
    expect(touch.button.getAttribute('aria-description'), 'a touch screen: the words as the description').toBe(
      'The budget resets at midnight UTC.',
    );
    touch.fixture.nativeElement.remove();
  });

  it("the keyboard: Enter opens the words (a button's own press), Escape closes them and the focus stays", async () => {
    const { button, settle, bubble, fixture } = await render();
    button.focus();
    // A browser turns Enter on a focused button into its click; jsdom does not, so the spec sends both, as the browser would.
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    button.dispatchEvent(enter);
    expect(enter.defaultPrevented, "nothing eats the Enter: the button's own press follows").toBe(false);
    button.click();
    await settle();
    expect(bubble()?.textContent).toBe('The budget resets at midnight UTC.');
    expect([button.getAttribute('aria-expanded'), button.getAttribute('aria-describedby')]).toEqual(['true', bubble()!.id]);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle();
    expect(bubble()).toBeNull();
    expect([button.getAttribute('aria-expanded'), document.activeElement]).toEqual(['false', button]);
    fixture.nativeElement.remove();
  });

  it('a click toggles it: a second press closes it, and a press elsewhere closes it too', async () => {
    const { button, settle, bubble, el, fixture } = await render();
    button.click();
    await settle();
    expect(bubble()).not.toBeNull();
    button.click();
    await settle();
    expect(bubble(), 'the second press').toBeNull();
    button.click();
    await settle();
    (el.querySelector('[data-testid="elsewhere"]') as HTMLElement).dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await settle();
    expect(bubble(), 'a press elsewhere').toBeNull();
    fixture.nativeElement.remove();
  });

  it('renders as its golden: at rest beside the figure it is about, on a desktop', async () => {
    const { el, fixture } = await render();
    expectGolden(goldenPath('ui', 'tooltip-button--beside-a-figure.html'), serializeForGolden(el));
    fixture.nativeElement.remove();
  });

  it("renders the gallery's golden: the part alone at rest, as the registry renders an entry (its inputs set one by one)", async () => {
    screen = fakeScreen(NAS_DESKTOP);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(NasTooltipButton);
    fixture.componentRef.setInput('label', 'About the token budget');
    fixture.componentRef.setInput('text', 'The budget resets at midnight UTC.');
    fixture.detectChanges();
    await fixture.whenStable();
    expectGolden(goldenPath('ui', 'tooltip-button--rest.html'), serializeForGolden(fixture.nativeElement as HTMLElement));
  });
});

/** The hint button inside a modal dialog, as Access's Add user and Approve dialogs hold it (the site roles' "Why it is unreadable"). */
@Component({
  imports: [NasTooltipButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<dialog class="modal" open data-testid="dialog">
    <form><nas-tooltip-button label="Why it is unreadable" text="The site's roles could not be read." /></form>
  </dialog>`,
})
class FactInDialogHost {}

/**
 * ESCAPE CLOSES THE INNERMOST POPUP ONLY: with the bubble open, Escape is the bubble's —
 * consumed (prevented and stopped) as it closes it, so the modal dialog around it keeps its form; with no bubble open, Escape is
 * not touched, and the dialog's own Escape goes through.
 */
describe('nas-tooltip-button — Escape inside a dialog', () => {
  let screen: NasFakeScreen;
  afterEach(() => {
    screen.restore();
    document.querySelectorAll('[data-part="tooltip"]').forEach((bubble) => bubble.remove());
  });

  it("an open bubble takes the Escape (prevented and stopped) and closes; a second Escape is the dialog's", async () => {
    screen = fakeScreen(NAS_DESKTOP);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(FactInDialogHost);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const dialog = el.querySelector('[data-testid="dialog"]') as HTMLDialogElement;
    const button = el.querySelector('[data-part="tooltip-button"]') as HTMLButtonElement;
    const reachedDialog: KeyboardEvent[] = [];
    dialog.addEventListener('keydown', (e) => reachedDialog.push(e));
    const escape = () => {
      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
      button.dispatchEvent(event);
      return event;
    };

    button.focus();
    button.click();
    fixture.detectChanges();
    expect(document.querySelector('[data-part="tooltip"]'), 'the bubble is open').not.toBeNull();

    const first = escape();
    fixture.detectChanges();
    expect(first.defaultPrevented, "the bubble's Escape is consumed: the dialog does not close").toBe(true);
    expect(reachedDialog.length, 'and stopped before it reaches the dialog').toBe(0);
    expect(document.querySelector('[data-part="tooltip"]'), 'the bubble closed').toBeNull();

    const second = escape();
    expect(second.defaultPrevented, 'no bubble: Escape is not touched').toBe(false);
    expect(reachedDialog.length, 'the dialog has its own Escape').toBe(1);
    fixture.nativeElement.remove();
  });
});

/** Two hint buttons and a select in one dialog: the popups that can be open at once. */
@Component({
  imports: [NasTooltipButton, NasSelect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<dialog class="modal" open data-testid="dialog">
    <form>
      <nas-tooltip-button data-testid="a" label="Why A" text="fact A" />
      <nas-tooltip-button data-testid="b" label="Why B" text="fact B" />
      <nas-select label="Plan" [options]="options" [(value)]="plan" />
    </form>
  </dialog>`,
})
class PopupsInDialogHost {
  readonly options: NasOption<string>[] = [
    { value: 'free', label: 'Free' },
    { value: 'team', label: 'Team' },
  ];
  readonly plan = signal<string | null>('free');
}

/**
 * ONE ESCAPE, ONE POPUP, THE NEWEST: a bubble closes when focus moves on from its
 * host, so the keyboard never leaves one open behind it; with two open, Escape closes the newer only; and a control holding its own
 * open popup (a select's list, opened after the bubble) keeps the key for it.
 */
describe('nas-tooltip-button — Escape among the popups open at once', () => {
  let screen: NasFakeScreen;
  afterEach(() => {
    screen.restore();
    document.querySelectorAll('[data-part="tooltip"]').forEach((bubble) => bubble.remove());
  });

  async function render() {
    screen = fakeScreen(NAS_DESKTOP);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(PopupsInDialogHost);
    document.body.appendChild(fixture.nativeElement);
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      await new Promise((resolve) => setTimeout(resolve, 0));
      fixture.detectChanges();
      await fixture.whenStable();
    };
    await settle();
    const el = fixture.nativeElement as HTMLElement;
    const button = (id: string) => el.querySelector(`[data-testid="${id}"] button`) as HTMLButtonElement;
    const hint = (id: string) => fixture.debugElement.query(By.css(`[data-testid="${id}"] button`)).injector.get(NasTooltip);
    const trigger = el.querySelector('[data-part="select-trigger"]') as HTMLButtonElement;
    const reachedDialog: KeyboardEvent[] = [];
    el.querySelector('[data-testid="dialog"]')!.addEventListener('keydown', (e) => reachedDialog.push(e as KeyboardEvent));
    return { fixture, settle, button, hint, trigger, reachedDialog };
  }
  const bubbles = () => [...document.querySelectorAll('[data-part="tooltip"]')].map((b) => b.textContent);
  const escape = (target: EventTarget) => pressKey(target, 'Escape', NAS_KEY.escape);

  it("focus moving on closes a bubble: Enter on A, Tab to B and Enter leaves B's alone open, and Escape closes it", async () => {
    const { fixture, settle, button, reachedDialog } = await render();
    button('a').focus();
    button('a').click();
    button('b').focus();
    button('b').click();
    await settle();
    expect(bubbles(), 'A closed as focus moved on').toEqual(['fact B']);
    escape(button('b'));
    await settle();
    expect([bubbles(), reachedDialog.length]).toEqual([[], 0]);
    escape(button('b'));
    expect(reachedDialog.length, 'no bubble: the dialog has its Escape').toBe(1);
    fixture.nativeElement.remove();
  });

  it("two bubbles open (shown by their parts, focus elsewhere): one Escape closes the newer, the next the older, then the dialog's", async () => {
    const { fixture, settle, hint, trigger, reachedDialog } = await render();
    trigger.focus();
    hint('a').show();
    hint('b').show();
    await settle();
    expect(bubbles()).toEqual(['fact A', 'fact B']);
    escape(trigger);
    expect(bubbles(), 'one Escape, one popup: the newest').toEqual(['fact A']);
    escape(trigger);
    expect([bubbles(), reachedDialog.length]).toEqual([[], 0]);
    escape(trigger);
    expect(reachedDialog.length).toBe(1);
    fixture.nativeElement.remove();
  });

  it('a select opened after a bubble keeps the Escape for its list; the next Escape closes the bubble', async () => {
    const { fixture, settle, hint, trigger } = await render();
    trigger.focus();
    hint('a').show();
    await settle();
    pressKey(trigger, 'ArrowDown', NAS_KEY.down);
    await settle();
    expect(document.querySelector('[data-part="select-list"]'), 'the list is open').not.toBeNull();
    escape(trigger);
    await settle();
    expect([!!document.querySelector('[data-part="select-list"]'), bubbles()], 'the list closes first, the older bubble stays').toEqual([
      false,
      ['fact A'],
    ]);
    escape(trigger);
    await settle();
    expect(bubbles()).toEqual([]);
    fixture.nativeElement.remove();
  });
});
