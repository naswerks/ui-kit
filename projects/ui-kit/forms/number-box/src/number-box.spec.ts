import { ChangeDetectionStrategy, Component, LOCALE_ID, signal, type Provider } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NAS_VALUE_CONTROL, provideUiKit } from '@naswerks/ui-kit/core';
import { NasNumberBox } from './number-box';

@Component({
  imports: [NasNumberBox],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-number-box
      testId="count"
      label="Count"
      [digits]="6"
      [decimals]="decimals()"
      [min]="min()"
      [max]="max()"
      [step]="step()"
      [format]="format()"
      [stepper]="stepper()"
      [disabled]="disabled()"
      [readonly]="readonly()"
      [(value)]="count"
      (typing)="told.push('typing')"
      (committed)="told.push('committed')"
      (touch)="told.push('touch')"
      (refused)="refusals.push($event)"
    />
    <button type="button" data-testid="away">Away</button>
  `,
})
class Host {
  readonly count = signal<number | null>(12);
  readonly decimals = signal(0);
  readonly min = signal<number | undefined>(0);
  readonly max = signal<number | undefined>(undefined);
  readonly step = signal(1);
  readonly format = signal<((value: number) => string) | null>(null);
  readonly stepper = signal(false);
  readonly disabled = signal(false);
  readonly readonly = signal(false);
  readonly told: string[] = [];
  readonly refusals: string[] = [];
}

async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('nas-number-box', () => {
  const render = async (locale = 'en-US', providers: Provider[] = []) => {
    TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: locale }, ...providers] });
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const box = el.querySelector<HTMLInputElement>('[data-testid="count"]')!;
    const input = async (text: string, inputType: string) => {
      box.value = text;
      box.dispatchEvent(new InputEvent('input', { bubbles: true, inputType }));
      await settle(fixture);
    };
    const type = (text: string) => input(text, 'insertText');
    const paste = (text: string) => input(text, 'insertFromPaste');
    /** A key pressed in the box; the event says whether the box kept the key for itself. */
    const key = async (name: string, init: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init });
      box.dispatchEvent(event);
      await settle(fixture);
      return event;
    };
    const leave = async () => {
      el.querySelector<HTMLButtonElement>('[data-testid="away"]')!.focus();
      await settle(fixture);
    };
    const button = (which: 'decrease' | 'increase') => el.querySelector<HTMLButtonElement>(`[data-testid="count-${which}"]`);
    /** A press on a button, as a mouse makes one: the button keeps focus where it is. */
    const press = async (which: 'decrease' | 'increase') => {
      const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      button(which)!.dispatchEvent(down);
      button(which)!.click();
      await settle(fixture);
      return down;
    };
    const set = async (change: (host: Host) => void) => {
      change(fixture.componentInstance);
      await settle(fixture);
    };
    return {
      fixture,
      host: fixture.componentInstance,
      el,
      box,
      type,
      paste,
      key,
      leave,
      button,
      press,
      set,
      done: () => fixture.nativeElement.remove(),
    };
  };

  it("left and focused, the box shows the number's digits; left, the host's format where it gives one", async () => {
    const { host, box, set, leave, done } = await render();
    await set((h) => h.count.set(1234));
    expect(box.value).toBe('1234');
    box.focus();
    expect(box.value).toBe('1234');
    await leave();
    await set((h) => h.format.set((value) => `${value} kg`));
    expect(box.value).toBe('1234 kg');
    expect(host.told.filter((said) => said !== 'touch')).toEqual([]);
    done();
  });

  it('entered, a box with a format holds the digits before the next draw, so the text a browser selects on Tab stays selected', async () => {
    const { fixture, box, set, done } = await render();
    await set((h) => h.format.set((value) => `${value} kg`));
    box.select();
    box.focus();
    expect([box.value, box.selectionStart, box.selectionEnd]).toEqual(['12', 0, 2]);
    await settle(fixture);
    expect([box.value, box.selectionStart, box.selectionEnd]).toEqual(['12', 0, 2]);
    done();
  });

  it('typing sets the number; leaving commits it once', async () => {
    const { host, box, type, leave, done } = await render();
    box.focus();
    await type('4');
    await type('42');
    expect([box.value, host.count()]).toEqual(['42', 42]);
    await leave();
    expect(box.value).toBe('42');
    expect(host.told).toEqual(['typing', 'typing', 'committed', 'touch']);
    done();
  });

  it('a keystroke past the digits, a point in a box of whole numbers or a letter changes nothing; an empty box is null', async () => {
    const { host, box, type, done } = await render();
    box.focus();
    await type('123456');
    await type('1234567');
    expect([box.value, host.count()], 'six digits').toEqual(['123456', 123456]);
    await type('12.5');
    await type('12a');
    expect(box.value).toBe('123456');
    await type('');
    expect(host.count()).toBeNull();
    done();
  });

  it('a refused keystroke or paste tells the host why, and a text the box takes tells it nothing', async () => {
    const { host, box, type, paste, set, done } = await render();
    box.focus();
    await type('123456');
    expect(host.refusals, 'a number within the limits').toEqual([]);
    await type('1234567');
    await type('12a');
    await type('-5');
    await type('12.5');
    expect(host.refusals).toEqual(['digits', 'not-a-number', 'minus', 'decimals']);
    await set((h) => h.decimals.set(1));
    await type('1.55');
    await paste('seven');
    expect(host.refusals.slice(4)).toEqual(['decimals', 'not-a-number']);
    expect([box.value, host.count()], 'the box is as it stood').toEqual(['123456', 123456]);
    done();
  });

  it('a box that cannot be changed refuses in silence, and the value door tells the host nothing', async () => {
    const { fixture, host, box, type, set, done } = await render();
    await set((h) => h.readonly.set(true));
    box.focus();
    await type('12a');
    await set((h) => h.readonly.set(false));
    const door = fixture.debugElement.children[0]!.injector.get(NAS_VALUE_CONTROL);
    expect(door.writeValueText('not a number')).toBe(false);
    expect(host.refusals).toEqual([]);
    done();
  });

  it('with places, a half-typed number stays as it is typed, and a keystroke past the places changes nothing', async () => {
    const { host, box, type, set, done } = await render();
    await set((h) => h.decimals.set(2));
    box.focus();
    for (const text of ['7', '7.', '7.0', '7.05']) {
      await type(text);
      expect(box.value).toBe(text);
    }
    await type('7.055');
    expect([box.value, host.count()]).toEqual(['7.05', 7.05]);
    done();
  });

  it('a minus only where min allows a number under zero', async () => {
    const { host, box, type, set, done } = await render();
    box.focus();
    await type('-5');
    expect(host.count(), 'min 0: no minus').toBe(12);
    await set((h) => h.min.set(undefined));
    await type('-5');
    expect(host.count()).toBe(-5);
    done();
  });

  it('a value the program set shows at once and fires nothing', async () => {
    const { host, box, set, done } = await render();
    await set((h) => h.count.set(30));
    expect(box.value).toBe('30');
    box.focus();
    await set((h) => h.count.set(31));
    expect(box.value).toBe('31');
    expect(host.told).toEqual([]);
    done();
  });

  it("a number the program sets after a person typed is the program's: leaving commits nothing, and a change typed after it is held against it", async () => {
    const { host, box, type, set, leave, done } = await render();
    box.focus();
    await type('15');
    await set((h) => h.count.set(40));
    expect([box.value, host.count()]).toEqual(['40', 40]);
    await leave();
    expect(host.told, 'the number as they leave is the one the program set').toEqual(['typing', 'touch']);

    host.told.length = 0;
    box.focus();
    await type('41');
    await set((h) => h.count.set(50));
    await type('506');
    await type('50');
    await leave();
    expect(host.told, 'typed back to the number the program set').toEqual(['typing', 'typing', 'typing', 'touch']);

    host.told.length = 0;
    box.focus();
    await type('51');
    await set((h) => h.count.set(60));
    await type('61');
    await leave();
    expect([host.count(), host.told]).toEqual([61, ['typing', 'typing', 'committed', 'touch']]);
    done();
  });

  it('a paste may be grouped', async () => {
    const { host, box, paste, set, done } = await render();
    await set((h) => h.decimals.set(1));
    box.focus();
    for (const [text, value] of [
      ['1,234.5', 1234.5],
      [' 12,345 ', 12345],
      ['1.234,5', 1234.5],
    ] as const) {
      await set((h) => h.count.set(null));
      await paste(text);
      expect(host.count(), text).toBe(value);
    }
    expect(box.value, 'as a person would have typed it').toBe('1234.5');
    await paste('12 apples');
    expect(host.count(), 'no number: nothing changes').toBe(1234.5);
    done();
  });

  it("the arrows step, Page Up and Page Down take ten steps, and each key is the box's own", async () => {
    const { host, box, key, leave, done } = await render();
    box.focus();
    expect((await key('ArrowUp')).defaultPrevented).toBe(true);
    expect([box.value, host.count()]).toEqual(['13', 13]);
    await key('ArrowDown');
    await key('ArrowDown');
    expect(host.count()).toBe(11);
    await key('PageUp');
    expect(host.count()).toBe(21);
    await key('PageDown');
    await key('PageDown');
    expect(host.count()).toBe(1);
    await key('PageDown');
    await key('PageDown');
    expect(host.count(), 'held to the least').toBe(0);
    expect(host.told, 'a change for each key that moved the number').toEqual(Array.from({ length: 7 }, () => 'typing'));
    await leave();
    expect(host.told.slice(7)).toEqual(['committed', 'touch']);
    done();
  });

  it('a step is held to the least, the most and the places, by the step the host gives', async () => {
    const { host, key, box, set, done } = await render();
    await set((h) => {
      h.decimals.set(1);
      h.step.set(0.1);
      h.max.set(0.3);
      h.count.set(0.1);
    });
    box.focus();
    await key('ArrowUp');
    await key('ArrowUp');
    expect([box.value, host.count()], 'no stray places').toEqual(['0.3', 0.3]);
    await key('ArrowUp');
    expect(host.count(), 'held to the most').toBe(0.3);
    await set((h) => {
      h.step.set(0.25);
      h.max.set(undefined);
      h.count.set(1);
    });
    await key('ArrowUp');
    expect(host.count(), 'a step finer than the places lands on a place').toBe(1.3);
    done();
  });

  it("Home and End go to the least and the most where one is set, and are the text box's own keys where none is", async () => {
    const { host, key, box, set, done } = await render();
    box.focus();
    const end = await key('End');
    expect([end.defaultPrevented, host.count()], 'no most: End moves in the text').toEqual([false, 12]);
    const home = await key('Home');
    expect([home.defaultPrevented, host.count()]).toEqual([true, 0]);
    await set((h) => h.max.set(99));
    await key('End');
    expect(host.count()).toBe(99);
    done();
  });

  it("a key held with Shift, Control, Alt or Meta is the text box's own", async () => {
    const { host, key, box, done } = await render();
    box.focus();
    for (const init of [{ shiftKey: true }, { ctrlKey: true }, { altKey: true }, { metaKey: true }]) {
      for (const name of ['ArrowUp', 'Home', 'PageDown']) expect((await key(name, init)).defaultPrevented, name).toBe(false);
    }
    expect(host.count()).toBe(12);
    done();
  });

  it('an empty box steps from zero, held to the least', async () => {
    const { host, key, box, set, done } = await render();
    await set((h) => h.count.set(null));
    box.focus();
    await key('ArrowUp');
    expect(host.count()).toBe(1);
    await set((h) => {
      h.count.set(null);
      h.min.set(5);
    });
    await key('ArrowUp');
    expect(host.count()).toBe(5);
    done();
  });

  it('a box that is disabled or read-only takes no step', async () => {
    const { host, key, box, button, set, done } = await render();
    await set((h) => {
      h.stepper.set(true);
      h.readonly.set(true);
    });
    box.focus();
    expect((await key('ArrowUp')).defaultPrevented).toBe(false);
    expect([button('decrease')!.disabled, button('increase')!.disabled]).toEqual([true, true]);
    await set((h) => {
      h.readonly.set(false);
      h.disabled.set(true);
    });
    expect([box.disabled, button('decrease')!.disabled, button('increase')!.disabled]).toEqual([true, true, true]);
    expect(host.count()).toBe(12);
    done();
  });

  it('the buttons are drawn with stepper alone: named, out of the tab order, and off at the bound each would pass', async () => {
    const { el, button, set, box, done } = await render();
    expect([button('decrease'), button('increase')]).toEqual([null, null]);
    expect(box.classList.contains('join-item')).toBe(false);
    await set((h) => {
      h.stepper.set(true);
      h.max.set(12);
    });
    const [less, more] = [button('decrease')!, button('increase')!];
    expect([less.getAttribute('aria-label'), more.getAttribute('aria-label')]).toEqual(['Decrease', 'Increase']);
    expect([less.tabIndex, more.tabIndex, less.type, more.type]).toEqual([-1, -1, 'button', 'button']);
    expect([less.disabled, more.disabled], 'at the most').toEqual([false, true]);
    expect(el.querySelector('[data-part="number-box-group"]')!.classList.contains('join')).toBe(true);
    await set((h) => h.count.set(0));
    expect([less.disabled, more.disabled], 'at the least').toEqual([true, false]);
    await set((h) => h.count.set(null));
    expect([less.disabled, more.disabled], 'empty').toEqual([false, false]);
    done();
  });

  it('a press on a button with focus elsewhere keeps focus there, and is a change made whole: committed and touched at once', async () => {
    const { host, press, box, set, done } = await render();
    await set((h) => h.stepper.set(true));
    const down = await press('increase');
    expect(down.defaultPrevented, 'the press takes no focus').toBe(true);
    expect([box.value, host.count()]).toEqual(['13', 13]);
    expect(host.told).toEqual(['committed', 'touch']);
    await press('decrease');
    await press('decrease');
    expect(host.count()).toBe(11);
    expect(host.told).toEqual(['committed', 'touch', 'committed', 'touch', 'committed', 'touch']);
    done();
  });

  it('a press on a button while a person is in the box is typing, committed once as they leave', async () => {
    const { host, press, box, leave, set, done } = await render();
    await set((h) => h.stepper.set(true));
    box.focus();
    await press('increase');
    await press('increase');
    expect([box.value, host.count()]).toEqual(['14', 14]);
    expect(host.told).toEqual(['typing', 'typing']);
    await leave();
    expect(host.told).toEqual(['typing', 'typing', 'committed', 'touch']);
    done();
  });

  it('to a screen reader it is a spin button with its number and bounds; a phone shows a number keypad where no minus is taken', async () => {
    const { box, set, done } = await render();
    const said = () => ['role', 'aria-valuenow', 'aria-valuemin', 'aria-valuemax', 'inputmode'].map((name) => box.getAttribute(name));
    expect(said()).toEqual(['spinbutton', '12', '0', null, 'numeric']);
    await set((h) => {
      h.max.set(40);
      h.decimals.set(2);
      h.count.set(null);
    });
    expect(said()).toEqual(['spinbutton', null, '0', '40', 'decimal']);
    await set((h) => h.min.set(undefined));
    expect(said(), 'a minus is taken: the keypads have no minus key').toEqual(['spinbutton', null, null, '40', null]);
    expect([box.getAttribute('aria-label'), box.type, box.getAttribute('data-part')]).toEqual(['Count', 'text', 'number-box']);
    done();
  });

  it("a locale's own point, typed and stepped", async () => {
    const { host, box, type, key, set, done } = await render('de-DE');
    await set((h) => {
      h.decimals.set(1);
      h.step.set(0.5);
    });
    box.focus();
    await type('1,5');
    expect(host.count()).toBe(1.5);
    await type('2.5');
    expect(host.count(), 'a dot is a point as well').toBe(2.5);
    await key('ArrowUp');
    expect([box.value, host.count()]).toEqual(['3', 3]);
    await key('ArrowUp');
    expect(box.value).toBe('3,5');
    done();
  });

  it("the buttons' names are the host's words where it gives them", async () => {
    const { button, set, done } = await render('en-US', [provideUiKit({ words: { numberBox: { decrease: 'Fewer', increase: 'More' } } })]);
    await set((h) => h.stepper.set(true));
    expect([button('decrease')!.getAttribute('aria-label'), button('increase')!.getAttribute('aria-label')]).toEqual(['Fewer', 'More']);
    done();
  });
});
