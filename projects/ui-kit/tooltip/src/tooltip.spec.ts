import { TestBed } from '@angular/core/testing';
import { Component, ErrorHandler, provideZonelessChangeDetection, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink, provideRouter } from '@angular/router';
import { provideUiKit } from '@naswerks/ui-kit/core';
import { fakeScreen, NAS_DESKTOP, NAS_PHONE, type NasFakeScreen } from '@naswerks/ui-kit/testing';
import {
  NAS_TOOLTIP_MARGIN_PX,
  NasTooltip,
  NAS_LONG_PRESS_CLICK_MS,
  NAS_LONG_PRESS_MS,
  NAS_LONG_PRESS_SLOP_PX,
  placeTooltip,
} from './tooltip';
import { tearDownFakeClock } from '../../test-support/leave-fake-clock';

@Component({
  imports: [NasTooltip],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: ` <span class="badge" data-testid="badge" [nasTooltip]="words()">stale</span>
    <button type="button" class="btn" data-testid="button" [nasTooltip]="'the order goes back to draft'" (click)="pressed = pressed + 1">
      Release
    </button>
    <span data-testid="empty" [nasTooltip]="''">—</span>
    <div data-testid="row" (click)="rowClicks = rowClicks + 1">
      <span data-testid="in-row" [nasTooltip]="'on the shelf, its supplier gone'">x</span>
    </div>
    <div role="button" tabindex="0" data-testid="own-tab-stop" [nasTooltip]="'what each order cost'">Packs 3 / 5</div>
    <span tabindex="-1" data-testid="own-minus-one" [nasTooltip]="'focused by its page, never tabbed to'">7</span>
    <div data-testid="name-row" (click)="nameRowClicks = nameRowClicks + 1">
      <div class="truncate" data-testid="name" [nasTooltip]="name()">{{ name() }}</div>
    </div>
    <div role="option" tabindex="0" data-testid="card" (click)="cardClicks = cardClicks + 1">
      <span class="badge" data-testid="in-card" [nasTooltip]="'shipped on paper, the courier gone'">stale</span>
    </div>
    <button type="button" data-testid="figure-button" (click)="figureClicks = figureClicks + 1">
      <span data-testid="in-button" [nasTooltip]="'what each order cost'">$3.41</span>
    </button>
    <label data-testid="toggle-label"
      ><input type="checkbox" data-testid="toggle" /><span data-testid="in-label" [nasTooltip]="'only the items that wait on you'"
        >Waiting on me</span
      ></label
    >
    <span data-testid="around" [nasTooltip]="'the shelf keeps it 90 days'"
      ><button type="button" data-testid="inner" (click)="innerPressed = innerPressed + 1">
        <b data-testid="inner-word">Remove</b>
      </button></span
    >
    <button type="button" data-testid="elsewhere">elsewhere</button>
    <span data-testid="described" aria-describedby="other-note" [nasTooltip]="'more words'">x</span><span id="other-note">the note</span>`,
})
class HintHost {
  readonly words = signal('on the shelf, but its supplier is not answering');
  readonly name = signal('NasLaptop');
  pressed = 0;
  rowClicks = 0;
  nameRowClicks = 0;
  cardClicks = 0;
  figureClicks = 0;
  innerPressed = 0;
}

/**
 * `nasTooltip`: the same words on every pointer. On a mouse the native
 * title and nothing else (a desktop is unchanged); on a touch screen a tap, or Enter or Space, opens them in a bubble that a
 * tap outside or Escape closes; empty renders nothing; a control keeps its own tap. The pair that must disagree: the same
 * host on the two pointers.
 */
describe('nasTooltip', () => {
  let screen: NasFakeScreen;
  afterEach(() => {
    screen.restore();
    document.querySelectorAll('[data-part="tooltip"]').forEach((b) => b.remove());
  });

  /** Every error the app reports (a render hook's included) — a hook that throws is logged, never a failed test, unless caught here. */
  let reported: unknown[] = [];

  function render(shape: typeof NAS_PHONE) {
    screen = fakeScreen(shape);
    reported = [];
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: ErrorHandler, useValue: { handleError: (error: unknown) => reported.push(error) } },
        // These specs hold the title mode a host keeps for a mouse; the bubble mode, the kit's default, is tooltip-bubble.spec.ts'.
        provideUiKit({ behavior: { tooltip: 'title' } }),
      ],
    });
    const fixture = TestBed.createComponent(HintHost);
    fixture.detectChanges();
    document.body.appendChild(fixture.nativeElement);
    const el = fixture.nativeElement as HTMLElement;
    const by = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement;
    const bubble = () => document.querySelector('[data-part="tooltip"]') as HTMLElement | null;
    return { fixture, el, by, bubble };
  }

  it('on a mouse: the native title, no tab stop, a click does nothing more — on a touch screen: no title, a tap opens the words', () => {
    const desk = render(NAS_DESKTOP);
    expect(desk.by('badge').getAttribute('title')).toBe('on the shelf, but its supplier is not answering');
    expect(desk.by('badge').hasAttribute('tabindex')).toBe(false);
    desk.by('badge').click();
    expect(desk.bubble(), 'a mouse has its hover').toBeNull();
    desk.fixture.nativeElement.remove();

    const phone = render(NAS_PHONE);
    expect(phone.by('badge').hasAttribute('title'), 'a phone shows no title').toBe(false);
    expect(phone.by('badge').getAttribute('tabindex'), 'reachable by Enter and Space').toBe('0');
    phone.by('badge').click();
    expect(phone.bubble()?.textContent).toBe('on the shelf, but its supplier is not answering');
    expect(phone.bubble()?.getAttribute('role')).toBe('tooltip');
    expect(phone.by('badge').getAttribute('aria-describedby')).toBe(phone.bubble()?.id);
    expect(phone.bubble()?.classList.contains('nas-float'), 'a floating surface').toBe(true);
    phone.fixture.nativeElement.remove();
  });

  it("an open bubble joins the host's own descriptions and leaves them as it closes: another part's description is kept", () => {
    const { by, bubble, fixture } = render(NAS_PHONE);
    by('described').click();
    expect(by('described').getAttribute('aria-describedby'), 'both while open').toBe(`other-note ${bubble()?.id}`);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(bubble()).toBeNull();
    expect(by('described').getAttribute('aria-describedby'), "the host's own, kept").toBe('other-note');
    fixture.nativeElement.remove();
  });

  it('a tap outside closes it, and so does Escape; a second tap on the host closes it too', () => {
    const { by, bubble, fixture } = render(NAS_PHONE);
    by('badge').click();
    by('elsewhere').dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(bubble(), 'a tap outside').toBeNull();
    by('badge').click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(bubble(), 'Escape').toBeNull();
    expect(by('badge').hasAttribute('aria-describedby')).toBe(false);
    by('badge').click();
    by('badge').click();
    expect(bubble(), 'a second tap').toBeNull();
    fixture.nativeElement.remove();
  });

  it('an Escape that ends a composition leaves it open', () => {
    const { by, bubble, fixture } = render(NAS_PHONE);
    by('badge').click();
    for (const init of [{ isComposing: true }, { keyCode: 229 }]) {
      const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...init });
      document.body.dispatchEvent(escape);
      expect([escape.defaultPrevented, bubble() !== null]).toEqual([false, true]);
    }
    fixture.nativeElement.remove();
  });

  it('Enter or Space on a focused host opens it on a touch screen', () => {
    const { by, bubble, fixture } = render(NAS_PHONE);
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    by('badge').dispatchEvent(enter);
    expect(bubble()).not.toBeNull();
    expect(enter.defaultPrevented).toBe(true);
    by('badge').dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    expect(bubble(), 'Space toggles it shut').toBeNull();
    fixture.nativeElement.remove();
  });

  it('a control keeps its own tap: its words are its description, and the tap does its job', () => {
    const { by, bubble, fixture } = render(NAS_PHONE);
    by('button').click();
    expect(fixture.componentInstance.pressed).toBe(1);
    expect(bubble(), 'the button acted; no bubble').toBeNull();
    expect(by('button').getAttribute('aria-description')).toBe('the order goes back to draft');
    expect(by('button').hasAttribute('tabindex'), 'a button is already a tab stop').toBe(false);
    fixture.nativeElement.remove();
  });

  it("a tap on a control inside the host is the control's: it acts, and no bubble opens over what it opened", () => {
    const { by, bubble, fixture } = render(NAS_PHONE);
    by('inner-word').click();
    expect(fixture.componentInstance.innerPressed).toBe(1);
    expect(bubble(), 'the words opened over what the press opened').toBeNull();
    by('around').click(); // a disabled button takes no click: the tap lands on the host around it
    expect(bubble()?.textContent, 'the host itself still answers').toBe('the shelf keeps it 90 days');
    fixture.nativeElement.remove();
  });

  it("Enter and Space on a control inside the host are the control's: neither is stopped, and no bubble opens", () => {
    const { by, bubble, fixture } = render(NAS_PHONE);
    for (const key of ['Enter', ' ']) {
      const pressed = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      by('inner').dispatchEvent(pressed);
      expect(pressed.defaultPrevented, `${key === ' ' ? 'Space' : key} was taken from the button`).toBe(false);
      expect(bubble()).toBeNull();
    }
    fixture.nativeElement.remove();
  });

  it("a tap on a tooltip in a clickable row is the tooltip's alone; an empty tooltip renders nothing on either pointer", () => {
    const phone = render(NAS_PHONE);
    phone.by('in-row').click();
    expect(phone.bubble()).not.toBeNull();
    expect(phone.fixture.componentInstance.rowClicks, 'the row did not toggle under the tooltip').toBe(0);
    expect(phone.by('empty').hasAttribute('tabindex')).toBe(false);
    phone.by('empty').click();
    phone.fixture.nativeElement.remove();
    const desk = render(NAS_DESKTOP);
    expect(desk.by('empty').hasAttribute('title'), 'no title for nothing').toBe(false);
    desk.fixture.nativeElement.remove();
  });

  describe('a long press on a control', () => {
    const finger = (type: string, el: Element, at = { x: 20, y: 20 }, pointerType = 'touch') =>
      el.dispatchEvent(
        new PointerEvent(type, { bubbles: true, cancelable: true, pointerType, pointerId: 7, clientX: at.x, clientY: at.y }),
      );
    const bubbles = () => document.querySelectorAll('[data-part="tooltip"]').length;
    beforeEach(() => vi.useFakeTimers());
    afterEach(tearDownFakeClock);

    it('a tap still presses the control and opens no tooltip', () => {
      const { by, bubble, fixture } = render(NAS_PHONE);
      finger('pointerdown', by('button'));
      vi.advanceTimersByTime(120);
      finger('pointerup', by('button'));
      by('button').click();
      vi.advanceTimersByTime(NAS_LONG_PRESS_MS * 2);
      expect(fixture.componentInstance.pressed, "the tap is the control's").toBe(1);
      expect(bubble()).toBeNull();
      fixture.nativeElement.remove();
    });

    it('a finger held still opens the words; the click its lift brings presses nothing; the next tap presses again', () => {
      const { by, bubble, fixture } = render(NAS_PHONE);
      finger('pointerdown', by('button'));
      vi.advanceTimersByTime(NAS_LONG_PRESS_MS - 1);
      expect(bubble(), 'not before the press is long').toBeNull();
      vi.advanceTimersByTime(1);
      expect(bubble()?.textContent).toBe('the order goes back to draft');
      finger('pointerup', by('button'));
      const swallowed = new MouseEvent('click', { bubbles: true, cancelable: true });
      by('button').dispatchEvent(swallowed);
      expect(fixture.componentInstance.pressed, "the long press's own click pressed nothing").toBe(0);
      expect(swallowed.defaultPrevented, 'nor did it follow a link or submit a form').toBe(true);
      expect(bubble(), 'the words stay up').not.toBeNull();

      finger('pointerdown', by('button')); // a new tap: the guard is gone with it
      finger('pointerup', by('button'));
      by('button').click();
      expect(fixture.componentInstance.pressed, 'exactly one click was swallowed').toBe(1);
      fixture.nativeElement.remove();
    });

    it('a finger held on a control inside the host opens the words too, and that press does nothing else', () => {
      const { by, bubble, fixture } = render(NAS_PHONE);
      finger('pointerdown', by('inner'));
      vi.advanceTimersByTime(NAS_LONG_PRESS_MS);
      expect(bubble()?.textContent).toBe('the shelf keeps it 90 days');
      finger('pointerup', by('inner'));
      by('inner').click();
      expect(fixture.componentInstance.innerPressed).toBe(0);
      fixture.nativeElement.remove();
    });

    it('the swallow is time-bounded: a click long after the lift is a click', () => {
      const { by, fixture } = render(NAS_PHONE);
      finger('pointerdown', by('button'));
      vi.advanceTimersByTime(NAS_LONG_PRESS_MS);
      finger('pointerup', by('button'));
      vi.advanceTimersByTime(NAS_LONG_PRESS_CLICK_MS + 1);
      by('button').click();
      expect(fixture.componentInstance.pressed).toBe(1);
      fixture.nativeElement.remove();
    });

    it('a scroll never opens it: a finger that drifts past the slop, a pointercancel, or a scroll under a still finger', () => {
      const { by, bubble, fixture } = render(NAS_PHONE);
      finger('pointerdown', by('button'));
      finger('pointermove', by('button'), { x: 20, y: 20 + NAS_LONG_PRESS_SLOP_PX + 1 });
      vi.advanceTimersByTime(NAS_LONG_PRESS_MS * 2);
      expect(bubble(), 'a drift is a scroll').toBeNull();

      finger('pointerdown', by('button'));
      finger('pointermove', by('button'), { x: 24, y: 24 }); // a tremble inside the slop is still a press
      finger('pointercancel', by('button'));
      vi.advanceTimersByTime(NAS_LONG_PRESS_MS * 2);
      expect(bubble(), 'the browser took the gesture for a scroll').toBeNull();

      finger('pointerdown', by('button'));
      document.dispatchEvent(new Event('scroll'));
      vi.advanceTimersByTime(NAS_LONG_PRESS_MS * 2);
      expect(bubble(), 'the page scrolled under the finger').toBeNull();
      by('button').click();
      expect(fixture.componentInstance.pressed, 'and nothing was swallowed').toBe(1);
      fixture.nativeElement.remove();
    });

    it('a scroll elsewhere on the page is no scroll of the finger: the press goes on', () => {
      const { by, bubble, fixture } = render(NAS_PHONE);
      const log = document.createElement('div');
      document.body.append(log);
      finger('pointerdown', by('button'));
      log.dispatchEvent(new Event('scroll'));
      vi.advanceTimersByTime(NAS_LONG_PRESS_MS);
      expect(bubble()).not.toBeNull();
      finger('pointerup', by('button'));
      log.remove();
      fixture.nativeElement.remove();
    });

    it("the platform's contextmenu (Android) and the timer never open it twice", () => {
      const { by, fixture } = render(NAS_PHONE);
      finger('pointerdown', by('button'));
      by('button').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      expect(bubbles(), "the platform's press came first").toBe(1);
      vi.advanceTimersByTime(NAS_LONG_PRESS_MS);
      expect(bubbles(), 'the timer finds it open').toBe(1);
      finger('pointerup', by('button'));
      by('button').click();
      expect(fixture.componentInstance.pressed, 'its click is swallowed too').toBe(0);
      fixture.nativeElement.remove();
    });

    it('a press a right-click menu on the way took shows no words, whichever of the two heard it first', () => {
      const { by, bubble, fixture } = render(NAS_PHONE);
      /** The platform's long press, already taken by the menu of the same element. */
      const taken = () => {
        const press = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        press.preventDefault();
        by('button').dispatchEvent(press);
      };
      finger('pointerdown', by('button'));
      taken();
      vi.advanceTimersByTime(NAS_LONG_PRESS_MS * 2);
      expect(bubble(), "the platform's press came first, and the finger is still down").toBeNull();
      finger('pointerup', by('button'));

      finger('pointerdown', by('button'));
      vi.advanceTimersByTime(NAS_LONG_PRESS_MS);
      expect(bubble(), 'the words came first').not.toBeNull();
      taken();
      expect(bubble(), 'and give way to the menu').toBeNull();
      finger('pointerup', by('button'));
      by('button').click();
      expect(fixture.componentInstance.pressed, "the lift's click still presses nothing").toBe(0);
      fixture.nativeElement.remove();
    });

    it("a tooltip inside a control (a card's badge): one bubble, the innermost's, and the card is not picked by the press", () => {
      const { by, bubble, fixture } = render(NAS_PHONE);
      finger('pointerdown', by('in-card'));
      vi.advanceTimersByTime(NAS_LONG_PRESS_MS);
      expect(bubbles()).toBe(1);
      expect(bubble()?.textContent).toBe('shipped on paper, the courier gone');
      finger('pointerup', by('in-card'));
      by('in-card').click();
      expect(fixture.componentInstance.cardClicks, 'the press showed the words; it picked nothing').toBe(0);
      fixture.nativeElement.remove();
    });

    it('a mouse on a fine pointer is unchanged: the native title, no press, no callout mark; a touch control carries the mark', () => {
      const desk = render(NAS_DESKTOP);
      expect(desk.by('button').getAttribute('title')).toBe('the order goes back to draft');
      expect(desk.by('button').hasAttribute('data-tooltip-press'), 'no mark under a mouse').toBe(false);
      finger('pointerdown', desk.by('button'), undefined, 'mouse');
      vi.advanceTimersByTime(NAS_LONG_PRESS_MS * 2);
      expect(desk.bubble()).toBeNull();
      desk.fixture.nativeElement.remove();

      const phone = render(NAS_PHONE);
      expect(phone.by('button').hasAttribute('data-tooltip-press'), 'a control that speaks: its callout is off (phone.css)').toBe(true);
      expect(phone.by('in-card').hasAttribute('data-tooltip-press'), 'a host inside a control too').toBe(true);
      expect(phone.by('badge').hasAttribute('data-tooltip-press'), 'a badge keeps its own tap: no long press needed').toBe(false);
      finger('pointerdown', phone.by('button'), undefined, 'pen');
      vi.advanceTimersByTime(NAS_LONG_PRESS_MS * 2);
      expect(phone.bubble(), 'a finger only').toBeNull();
      phone.fixture.nativeElement.remove();
    });
  });

  it('a tooltip INSIDE a control is the control\'s: in a card (role="option"), a button and a label of a checkbox — no tab stop, the tap does the ancestor\'s job, no bubble, the words its description', () => {
    const { by, bubble, fixture } = render(NAS_PHONE);
    const words: Record<string, string> = {
      'in-card': 'shipped on paper, the courier gone',
      'in-button': 'what each order cost',
      'in-label': 'only the items that wait on you',
    };
    for (const [id, said] of Object.entries(words)) {
      expect(by(id).hasAttribute('tabindex'), `${id}: no tab stop of its own inside a control (nested-interactive)`).toBe(false);
      expect(by(id).getAttribute('aria-description'), `${id}: its words are its description`).toBe(said);
    }
    by('in-card').click();
    expect(bubble(), "a tap on a card's badge opens no bubble").toBeNull();
    expect(fixture.componentInstance.cardClicks, 'the card took the tap: the card is picked').toBe(1);
    by('in-button').click();
    expect(bubble(), "a tap on a button's figure opens no bubble").toBeNull();
    expect(fixture.componentInstance.figureClicks, 'the button pressed').toBe(1);
    by('in-label').click();
    expect(bubble(), "a tap on a toggle's words opens no bubble").toBeNull();
    expect((by('toggle') as HTMLInputElement).checked, 'the label toggled its checkbox').toBe(true);
    fixture.nativeElement.remove();
  });

  it('on a touch screen every tooltip that speaks carries its words for a screen reader at rest; a mouse has its title instead', () => {
    const phone = render(NAS_PHONE);
    expect(phone.by('badge').getAttribute('aria-description'), "a badge's words, before any tap").toBe(
      'on the shelf, but its supplier is not answering',
    );
    expect(phone.by('in-row').getAttribute('aria-description'), 'a tooltip in a clickable row too').toBe('on the shelf, its supplier gone');
    expect(phone.by('empty').hasAttribute('aria-description'), 'nothing for nothing').toBe(false);
    expect(phone.by('name').hasAttribute('aria-description'), 'a name shown whole says nothing the screen does not').toBe(false);
    phone.fixture.nativeElement.remove();
    const desk = render(NAS_DESKTOP);
    expect(desk.by('badge').hasAttribute('aria-description'), 'a mouse reads the title').toBe(false);
    desk.fixture.nativeElement.remove();
  });

  it('a host\'s own tabindex stands on both pointers (a binding that writes null would strip a role="button" of its tab stop)', () => {
    for (const shape of [NAS_DESKTOP, NAS_PHONE]) {
      const { by, fixture } = render(shape);
      expect(by('own-tab-stop').getAttribute('tabindex'), `the stats strip stays a tab stop (${shape.coarse ? 'touch' : 'mouse'})`).toBe(
        '0',
      );
      expect(by('own-minus-one').getAttribute('tabindex'), 'a -1 stays -1').toBe('-1');
      fixture.nativeElement.remove();
    }
  });

  it("a name's tooltip (its words its own text) is a target on a touch screen only while the name is cut; a mouse keeps its title", () => {
    const restoreObserver = withObserver(StandInObserver);
    try {
      const desk = render(NAS_DESKTOP);
      expect(desk.by('name').getAttribute('title'), 'the desktop is unchanged').toBe('NasLaptop');
      desk.fixture.nativeElement.remove();

      const phone = render(NAS_PHONE);
      const name = phone.by('name');
      expect(StandInObserver.watched.has(name), 'watched for resizes once rendered').toBe(true);
      expect(name.hasAttribute('tabindex'), 'shown whole: the tooltip only repeats it').toBe(false);
      name.click();
      expect(phone.bubble()).toBeNull();
      expect(phone.fixture.componentInstance.nameRowClicks, 'the row takes the tap').toBe(1);

      // The control: the same name, cut (its box narrower than its text) — the tooltip says something again.
      Object.defineProperty(name, 'scrollWidth', { configurable: true, get: () => 200 });
      phone.fixture.componentInstance.name.set('NasLaptop-the-long-one');
      TestBed.tick();
      expect(name.getAttribute('tabindex'), 'cut: reachable').toBe('0');
      name.click();
      expect(phone.bubble()?.textContent).toBe('NasLaptop-the-long-one');
      expect(phone.fixture.componentInstance.nameRowClicks, "the tooltip's tap alone").toBe(1);
      expect(reported, 'nothing reported').toEqual([]);
      phone.fixture.destroy();
      phone.fixture.nativeElement.remove();
      expect(StandInObserver.watched.has(name), 'let go with its view').toBe(false);
    } finally {
      restoreObserver();
    }
  });

  it('with no ResizeObserver (a prerender, jsdom) nothing throws and a cut name reads "not cut": no tab stop, the row keeps its tap', () => {
    const restoreObserver = withObserver(undefined);
    try {
      const phone = render(NAS_PHONE);
      const name = phone.by('name');
      Object.defineProperty(name, 'scrollWidth', { configurable: true, get: () => 200 });
      phone.fixture.componentInstance.name.set('NasLaptop-the-long-one');
      TestBed.tick();
      expect(reported, 'nothing thrown in a render hook').toEqual([]);
      expect(name.hasAttribute('tabindex'), 'no observer, no measure').toBe(false);
      name.click();
      expect(phone.bubble()).toBeNull();
      expect(phone.fixture.componentInstance.nameRowClicks, 'the row takes the tap').toBe(1);
      phone.fixture.nativeElement.remove();
    } finally {
      restoreObserver();
    }
  });
});

/** jsdom has no `ResizeObserver`: a stand-in that records what it watches (a browser's own also calls back on a resize). */
class StandInObserver {
  static readonly watched = new Set<Element>();
  constructor(_callback: ResizeObserverCallback) {}
  observe(el: Element): void {
    StandInObserver.watched.add(el);
  }
  unobserve(el: Element): void {
    StandInObserver.watched.delete(el);
  }
  disconnect(): void {
    StandInObserver.watched.clear();
  }
}

/** Puts `observer` on `window` as `ResizeObserver` (`undefined` deletes the global) and returns what puts the window back. */
function withObserver(observer: unknown): () => void {
  const own = Object.getOwnPropertyDescriptor(window, 'ResizeObserver');
  if (observer === undefined) delete (window as { ResizeObserver?: unknown }).ResizeObserver;
  else Object.defineProperty(window, 'ResizeObserver', { configurable: true, writable: true, value: observer });
  return () => {
    if (own) Object.defineProperty(window, 'ResizeObserver', own);
    else delete (window as { ResizeObserver?: unknown }).ResizeObserver;
  };
}

describe('placeTooltip — the bubble never leaves the screen', () => {
  const screen = { width: 360, height: 740 };
  it("a tooltip at a 360 screen's right edge is clamped 8px in; one at the left edge too; one at the foot opens above", () => {
    const right = placeTooltip({ left: 330, right: 352, top: 100, bottom: 120 }, { width: 200, height: 40 }, screen);
    expect(right.left + 200, 'its right edge').toBe(360 - NAS_TOOLTIP_MARGIN_PX);
    const left = placeTooltip({ left: 4, right: 20, top: 100, bottom: 120 }, { width: 200, height: 40 }, screen);
    expect(left.left).toBe(NAS_TOOLTIP_MARGIN_PX);
    const foot = placeTooltip({ left: 100, right: 140, top: 700, bottom: 720 }, { width: 120, height: 40 }, screen);
    expect(foot.top + 40, 'above the host when there is no room below').toBeLessThanOrEqual(700);
    const middle = placeTooltip({ left: 100, right: 140, top: 100, bottom: 120 }, { width: 120, height: 40 }, screen);
    expect(middle, 'centered under the host when there is room').toEqual({ left: 60, top: 126 });
  });
});

/** A tooltip a page reads the open state of, and hears open and close. */
@Component({
  imports: [NasTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span
      data-testid="host"
      [nasTooltip]="'the order goes back to draft'"
      #tooltip="nasTooltip"
      (opened)="said.push('opened')"
      (closed)="said.push('closed')"
      >x</span
    >
    <p data-testid="state">{{ tooltip.open() }}</p>`,
})
class OpenShapeHost {
  readonly said: string[] = [];
}

/** ONE SHAPE FOR "IS IT OPEN": `open` read-only, `show()`, `close()`, `toggle()`, `opened` and `closed`. */
describe('nasTooltip — its open state in the one shape', () => {
  let screen: NasFakeScreen;
  afterEach(() => {
    screen.restore();
    document.querySelectorAll('[data-part="tooltip"]').forEach((b) => b.remove());
  });

  it('open is a read-only signal; show() and close() move it, and say opened and closed once each', async () => {
    screen = fakeScreen(NAS_DESKTOP);
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(OpenShapeHost);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const tooltip = fixture.debugElement.query((d) => d.nativeElement?.getAttribute?.('data-testid') === 'host').injector.get(NasTooltip);
    expect([tooltip.open(), 'set' in tooltip.open]).toEqual([false, false]);
    tooltip.show();
    tooltip.show();
    fixture.detectChanges();
    await fixture.whenStable();
    expect([tooltip.open(), el.querySelector('[data-testid="state"]')?.textContent]).toEqual([true, 'true']);
    tooltip.toggle();
    tooltip.close();
    fixture.detectChanges();
    expect(tooltip.open()).toBe(false);
    expect(fixture.componentInstance.said).toEqual(['opened', 'closed']);
    fixture.nativeElement.remove();
  });

  it('a tooltip destroyed while open takes its bubble with it and says nothing', () => {
    screen = fakeScreen(NAS_DESKTOP);
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(OpenShapeHost);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const tooltip = fixture.debugElement.query((d) => d.nativeElement?.getAttribute?.('data-testid') === 'host').injector.get(NasTooltip);
    tooltip.show();
    fixture.destroy();
    expect(document.querySelector('[data-part="tooltip"]')).toBeNull();
    expect(fixture.componentInstance.said).toEqual(['opened']);
  });
});

/** A host that brings its own description (a value's exact form), with a tooltip whose words differ. */
@Component({
  imports: [NasTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span data-testid="own" [nasTooltip]="'5m ago'" [nasTooltipDescription]="'2026-11-02 10:00 UTC'">11/2/26</span>
    <span data-testid="plain" [nasTooltip]="'what each order cost'">$3.41</span>`,
})
class DescribedHost {}

/**
 * ONE DESCRIPTION: a host that brings its own description keeps it on every pointer — the tooltip writes it, never its own
 * words over it; a host that brings none is described as it always was (its words on a touch screen, the title on a mouse).
 */
describe("nasTooltip — a host's own description", () => {
  let screen: NasFakeScreen;
  afterEach(() => screen.restore());

  for (const [shape, name] of [
    [NAS_DESKTOP, 'a mouse'],
    [NAS_PHONE, 'a touch screen'],
  ] as const) {
    it(`on ${name}: the host's own description, once; the other host as before`, () => {
      screen = fakeScreen(shape);
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideUiKit({ behavior: { tooltip: 'title' } })] });
      const fixture = TestBed.createComponent(DescribedHost);
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;
      const own = el.querySelector('[data-testid="own"]') as HTMLElement;
      const plain = el.querySelector('[data-testid="plain"]') as HTMLElement;
      expect(own.getAttribute('aria-description')).toBe('2026-11-02 10:00 UTC');
      expect(own.getAttribute('title'), "the hover is the tooltip's, as ever").toBe(shape === NAS_DESKTOP ? '5m ago' : null);
      expect(plain.getAttribute('aria-description')).toBe(shape === NAS_DESKTOP ? null : 'what each order cost');
    });
  }
});

/** Links whose address another directive writes after the tooltip is made, and hosts named by the words their tooltip shows. */
@Component({
  imports: [NasTooltip, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<a data-testid="link" [nasTooltip]="'every order, the newest first'" routerLink="/orders">Orders</a>
    <button type="button" data-testid="named" aria-label="Archive" [nasTooltip]="'Archive'">x</button>
    <button type="button" data-testid="more" aria-label="Archive" [nasTooltip]="'Archive: it can be undone'">x</button>`,
})
class LinksAndNames {}

describe('nasTooltip — what its host is, asked when it matters', () => {
  let screen: NasFakeScreen;
  afterEach(() => {
    screen.restore();
    document.querySelectorAll('[data-part="tooltip"]').forEach((b) => b.remove());
  });

  const render = (shape: typeof NAS_PHONE) => {
    screen = fakeScreen(shape);
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideRouter([{ path: 'orders', children: [] }])] });
    const fixture = TestBed.createComponent(LinksAndNames);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const by = (id: string) => (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`) as HTMLElement;
    const tooltip = (id: string) =>
      fixture.debugElement.query((d) => d.nativeElement?.getAttribute?.('data-testid') === id).injector.get(NasTooltip);
    return { by, tooltip, done: () => fixture.nativeElement.remove() };
  };

  it("a router's link is a link, though its address comes after the tooltip: its tap is its own, and a long press shows the words", () => {
    const { by, done } = render(NAS_PHONE);
    const link = by('link');
    expect(link.getAttribute('href'), 'the subject is real').toBe('/orders');
    expect([link.hasAttribute('tabindex'), link.hasAttribute('data-tooltip-press')]).toEqual([false, true]);
    link.click();
    expect(document.querySelector('[data-part="tooltip"]')).toBeNull();
    link.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    expect(document.querySelector('[data-part="tooltip"]')?.textContent).toBe('every order, the newest first');
    done();
  });

  for (const [shape, name] of [
    [NAS_DESKTOP, 'a mouse'],
    [NAS_PHONE, 'a touch screen'],
  ] as const) {
    it(`words that are the host's name are never its description too, at rest or open, under ${name}`, () => {
      const { by, tooltip, done } = render(shape);
      expect(by('named').hasAttribute('aria-description')).toBe(false);
      expect(by('more').getAttribute('aria-description'), 'words that say more than the name').toBe('Archive: it can be undone');
      tooltip('named').show();
      expect(document.querySelector('[data-part="tooltip"]')?.textContent, 'the bubble still shows them').toBe('Archive');
      expect(by('named').hasAttribute('aria-describedby')).toBe(false);
      tooltip('more').show();
      expect(by('more').hasAttribute('aria-describedby')).toBe(true);
      done();
    });
  }
});
