import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideUiKit } from '@naswerks/ui-kit/core';
import { fakeScreen, NAS_DESKTOP, type NasFakeScreen } from '@naswerks/ui-kit/testing';
import { tearDownFakeClock } from '../../test-support/leave-fake-clock';
import { NasTooltip } from './tooltip';

@Component({
  imports: [NasTooltip],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<span class="badge" data-testid="badge" [nasTooltip]="'on the shelf, its supplier gone'">stale</span>
    <span class="inline-block" data-testid="wrapper" [nasTooltip]="'only an admin may delete it'"
      ><button type="button" data-testid="held">Delete</button></span
    >
    <div data-testid="around"><span class="badge" data-testid="scrolled" [nasTooltip]="'in a list that scrolls'">row</span></div>
    <div data-testid="log">a log beside it</div>
    <span class="badge" data-testid="live" [nasTooltip]="words()">3 left</span>
    <div class="truncate" data-testid="name" [nasTooltip]="'a-very-long-name'" nasTooltipWhen="cut">a-very-long-name</div>
    <dialog data-testid="dialog" open><span data-testid="in-dialog" [nasTooltip]="'inside the dialog'">i</span></dialog>`,
})
class BubbleHost {
  readonly words = signal('three of ten are left');
}

/**
 * THE BUBBLE, the kit's default under a mouse: it opens after the kit's delay of hover and at once on keyboard focus, the pointer
 * may cross onto it, Escape closes it before anything else hears the key, it shows a cut name's words only while the name is cut,
 * and inside a dialog it is drawn inside the dialog. In `title` mode a mouse has the title, and keyboard focus still opens it.
 */
describe('nasTooltip — the bubble', () => {
  let screen: NasFakeScreen;
  beforeEach(() => vi.useFakeTimers());
  afterEach(async () => {
    await tearDownFakeClock();
    screen.restore();
    document.querySelectorAll('[data-part="tooltip"]').forEach((b) => b.remove());
  });

  const render = (mode: 'bubble' | 'title' = 'bubble') => {
    screen = fakeScreen(NAS_DESKTOP);
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), ...(mode === 'title' ? provideUiKit({ behavior: { tooltip: 'title' } }) : [])],
    });
    const fixture = TestBed.createComponent(BubbleHost);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const by = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement;
    const bubble = () => document.querySelector('[data-part="tooltip"]') as HTMLElement | null;
    const pointer = (target: EventTarget, type: string) =>
      target.dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', bubbles: type !== 'pointerenter' && type !== 'pointerleave' }));
    /** A key goes down where focus is, and focus lands on `to`, as the browser or a list's own handler moves it. */
    const press = (key: string, to?: HTMLElement) => {
      (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      to?.focus();
    };
    return { fixture, el, by, bubble, pointer, press, done: () => fixture.nativeElement.remove() };
  };

  it('opens after the kit delay of hover, with no title, and the host is described by its words at rest', () => {
    const { by, bubble, pointer, done } = render();
    expect(by('badge').hasAttribute('title')).toBe(false);
    expect(by('badge').getAttribute('aria-description')).toBe('on the shelf, its supplier gone');
    pointer(by('badge'), 'pointerenter');
    vi.advanceTimersByTime(499);
    expect(bubble()).toBeNull();
    vi.advanceTimersByTime(1);
    expect(bubble()?.textContent).toBe('on the shelf, its supplier gone');
    expect(bubble()?.getAttribute('role')).toBe('tooltip');
    expect(by('badge').getAttribute('aria-describedby')).toBe(bubble()!.id);
    expect(by('badge').hasAttribute('aria-labelledby')).toBe(false);
    done();
  });

  it('the pointer may cross onto the bubble; leaving both closes it', () => {
    const { by, bubble, pointer, done } = render();
    pointer(by('badge'), 'pointerenter');
    vi.advanceTimersByTime(500);
    pointer(by('badge'), 'pointerleave');
    vi.advanceTimersByTime(50);
    pointer(bubble()!, 'pointerenter');
    vi.advanceTimersByTime(1000);
    expect(bubble(), 'resting on the bubble keeps it').not.toBeNull();
    pointer(bubble()!, 'pointerleave');
    vi.advanceTimersByTime(200);
    expect(bubble()).toBeNull();
    done();
  });

  it('a pointer that leaves before the delay opens nothing', () => {
    const { by, bubble, pointer, done } = render();
    pointer(by('badge'), 'pointerenter');
    vi.advanceTimersByTime(300);
    pointer(by('badge'), 'pointerleave');
    vi.advanceTimersByTime(1000);
    expect(bubble()).toBeNull();
    done();
  });

  it('keyboard focus opens it at once, on a control inside the host too; focus moving on closes it', () => {
    const { by, bubble, press, done } = render();
    press('Tab', by('held'));
    expect(bubble()?.textContent).toBe('only an admin may delete it');
    by('badge').setAttribute('tabindex', '0');
    press('Tab', by('badge'));
    expect(bubble()?.textContent).toBe('on the shelf, its supplier gone');
    done();
  });

  it('every key that moves focus opens it: a list or a toolbar moves focus by its own handler', () => {
    const { by, bubble, press, done } = render();
    for (const key of ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', 'F6']) {
      press(key, by('held'));
      expect(bubble()?.textContent, key).toBe('only an admin may delete it');
      by('held').blur();
      press('Escape');
      expect(bubble(), key).toBeNull();
    }
    done();
  });

  it('focus that a script moves opens nothing: a dialog that opens, or one that closes and hands focus back', () => {
    const { by, bubble, press, done } = render();
    by('held').focus();
    expect(bubble(), 'a script alone').toBeNull();
    for (const key of ['Enter', ' ', 'Escape', 'n']) {
      by('held').blur();
      press(key, by('held'));
      expect(bubble(), `after ${key}`).toBeNull();
    }
    by('held').blur();
    press('Tab');
    vi.advanceTimersByTime(200);
    by('held').focus();
    expect(bubble(), 'a Tab that is over').toBeNull();
    done();
  });

  it('one key moves focus once: a dialog that opens as a person tabs away takes focus by script', () => {
    const { by, bubble, press, done } = render();
    const next = document.createElement('button');
    document.body.append(next);
    press('Tab', next);
    by('held').focus();
    expect(bubble()).toBeNull();
    next.remove();
    done();
  });

  describe('a key whose own handler moves focus too', () => {
    /** Focus is in a field that hears a key as a list's search box does; what `heard` moves, it moves while the key is on its way. */
    const inField = (heard: (event: KeyboardEvent) => void) => {
      const field = document.createElement('input');
      document.body.append(field);
      field.addEventListener('keydown', heard);
      field.focus();
      return field;
    };

    it('a Tab that closes a list: focus on its trigger is on the way, and the control the browser goes on to opens its bubble', () => {
      const { by, bubble, press, done } = render();
      by('badge').setAttribute('tabindex', '0');
      const seen: (string | null | undefined)[] = [];
      const field = inField(() => {
        by('badge').focus();
        seen.push(bubble()?.textContent);
      });
      press('Tab', by('held'));
      expect(seen, 'nothing opens on the way').toEqual([undefined]);
      expect(bubble()?.textContent).toBe('only an admin may delete it');
      field.remove();
      done();
    });

    it('a Tab a handler keeps, to hold focus in a box: where the handler puts it is where the key went', () => {
      const { by, bubble, press, done } = render();
      const field = inField((event) => {
        event.preventDefault();
        by('held').focus();
      });
      press('Tab');
      expect(bubble()?.textContent).toBe('only an admin may delete it');
      field.remove();
      done();
    });

    it('an arrow that closes a submenu and goes on to the next item: the last place it lands opens its bubble', () => {
      const { by, bubble, press, done } = render();
      by('badge').setAttribute('tabindex', '0');
      const field = inField(() => {
        by('badge').focus();
        by('held').focus();
      });
      press('ArrowRight');
      expect(bubble()?.textContent).toBe('only an admin may delete it');
      field.remove();
      done();
    });

    it('once the key has landed, focus a script moves opens nothing, however soon', () => {
      const { by, bubble, press, done } = render();
      const [next, other] = [document.createElement('button'), document.createElement('button')];
      document.body.append(next, other);
      for (const key of ['Tab', 'ArrowDown']) {
        const field = inField(() => next.focus());
        press(key, key === 'Tab' ? other : undefined);
        by('held').focus();
        expect(bubble(), key).toBeNull();
        by('held').blur();
        field.remove();
      }
      next.remove();
      other.remove();
      done();
    });
  });

  it('Escape closes the open bubble first and is consumed: a dialog around it hears nothing', () => {
    const { by, bubble, press, done } = render();
    let heard = 0;
    by('dialog').addEventListener('keydown', () => (heard += 1));
    by('in-dialog').setAttribute('tabindex', '0');
    press('Tab', by('in-dialog'));
    expect(bubble()).not.toBeNull();
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    by('in-dialog').dispatchEvent(escape);
    expect(bubble()).toBeNull();
    expect(escape.defaultPrevented).toBe(true);
    expect(heard).toBe(0);
    by('in-dialog').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(heard, 'the next press is the dialog’s').toBe(1);
    done();
  });

  it('a scroll that moves its host closes it; one elsewhere on the page, a log following its end, does not', () => {
    const { by, bubble, pointer, done } = render();
    const hover = () => {
      pointer(by('scrolled'), 'pointerenter');
      vi.advanceTimersByTime(500);
      expect(bubble()?.textContent).toBe('in a list that scrolls');
    };
    hover();
    by('log').dispatchEvent(new Event('scroll'));
    expect(bubble(), 'the log moved nothing here').not.toBeNull();
    by('around').dispatchEvent(new Event('scroll'));
    expect(bubble(), 'the list around it scrolled').toBeNull();
    pointer(by('scrolled'), 'pointerleave');
    hover();
    document.dispatchEvent(new Event('scroll'));
    expect(bubble(), 'the page scrolled').toBeNull();
    done();
  });

  it('words that change while it is open change in it, and it closes once there are none', () => {
    const { fixture, by, bubble, pointer, done } = render();
    pointer(by('live'), 'pointerenter');
    vi.advanceTimersByTime(500);
    expect(bubble()?.textContent).toBe('three of ten are left');
    fixture.componentInstance.words.set('two of ten are left');
    fixture.detectChanges();
    expect(bubble()?.textContent).toBe('two of ten are left');
    fixture.componentInstance.words.set('');
    fixture.detectChanges();
    expect(bubble()).toBeNull();
    done();
  });

  it("is drawn inside its host's open dialog, so nothing makes it inert", () => {
    const { by, bubble, press, done } = render();
    by('in-dialog').setAttribute('tabindex', '0');
    press('Tab', by('in-dialog'));
    expect(bubble()?.parentElement).toBe(by('dialog'));
    // A panel beside the page lets the pointer through its own dialog, and what is drawn in it would inherit that.
    expect(bubble()?.style.pointerEvents, 'the pointer can rest on it').toBe('auto');
    done();
  });

  it("a cut name's tooltip shows only while the name is cut", () => {
    const { by, bubble, pointer, done } = render();
    const name = by('name');
    pointer(name, 'pointerenter');
    vi.advanceTimersByTime(600);
    expect(bubble(), 'shown whole: nothing to add').toBeNull();
    pointer(name, 'pointerleave');
    Object.defineProperty(name, 'scrollWidth', { configurable: true, get: () => 300 });
    Object.defineProperty(name, 'clientWidth', { configurable: true, get: () => 120 });
    pointer(name, 'pointerenter');
    vi.advanceTimersByTime(500);
    expect(bubble()?.textContent).toBe('a-very-long-name');
    done();
  });

  it('in title mode a mouse has the title and no bubble on hover; keyboard focus still opens the bubble', () => {
    const { by, bubble, pointer, press, done } = render('title');
    expect(by('badge').getAttribute('title')).toBe('on the shelf, its supplier gone');
    expect(by('badge').hasAttribute('aria-description')).toBe(false);
    pointer(by('badge'), 'pointerenter');
    vi.advanceTimersByTime(2000);
    expect(bubble()).toBeNull();
    press('Tab', by('held'));
    expect(bubble()?.textContent).toBe('only an admin may delete it');
    done();
  });
});
