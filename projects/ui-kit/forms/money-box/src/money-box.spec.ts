import { ChangeDetectionStrategy, Component, LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasMoneyBox } from './money-box';

@Component({
  imports: [NasMoneyBox],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-money-box
      testId="price"
      label="Price"
      [digits]="6"
      [decimals]="decimals()"
      [min]="min()"
      [format]="format()"
      [(value)]="price"
      (typing)="told.push('typing')"
      (committed)="told.push('committed')"
      (refused)="refusals.push($event)"
    />
    <button type="button" data-testid="away">Away</button>
  `,
})
class Host {
  readonly price = signal<number | null>(1234.5);
  readonly decimals = signal(2);
  readonly min = signal<number | undefined>(0);
  readonly format = signal<((value: number, decimals: number) => string) | null>(null);
  readonly told: string[] = [];
  readonly refusals: string[] = [];
}

async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('nas-money-box', () => {
  const render = async (locale = 'en-US') => {
    TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: locale }] });
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const box = el.querySelector<HTMLInputElement>('[data-testid="price"]')!;
    const input = async (text: string, inputType: string) => {
      box.value = text;
      box.dispatchEvent(new InputEvent('input', { bubbles: true, inputType }));
      await settle(fixture);
    };
    const type = (text: string) => input(text, 'insertText');
    const paste = (text: string) => input(text, 'insertFromPaste');
    const erase = (text: string) => input(text, 'deleteContentBackward');
    const leave = async () => {
      el.querySelector<HTMLButtonElement>('[data-testid="away"]')!.focus();
      await settle(fixture);
    };
    return { fixture, host: fixture.componentInstance, el, box, type, paste, erase, leave, done: () => fixture.nativeElement.remove() };
  };

  it("left, the amount reads in the provider's money format; focused, as a plain number to edit", async () => {
    const { fixture, box, done } = await render();
    expect([box.value, box.getAttribute('inputmode')]).toEqual(['1,234.50', 'decimal']);
    box.focus();
    await settle(fixture);
    expect(box.value).toBe('1234.5');
    done();
  });

  it('entered, the box holds the text to edit before the next draw, so the text a browser selects on Tab stays selected', async () => {
    const { fixture, box, done } = await render();
    // A browser that selects after the box has focus: the selection is of the text to edit, and the draw that follows keeps it.
    box.focus();
    expect(box.value).toBe('1234.5');
    box.select();
    await settle(fixture);
    expect([box.value, box.selectionStart, box.selectionEnd]).toEqual(['1234.5', 0, 6]);
    done();
  });

  it('a text selected whole before the box has focus is selected whole once it has', async () => {
    const { fixture, box, done } = await render();
    box.select();
    expect([box.selectionStart, box.selectionEnd]).toEqual([0, 8]);
    box.focus();
    expect([box.value, box.selectionStart, box.selectionEnd]).toEqual(['1234.5', 0, 6]);
    await settle(fixture);
    expect([box.value, box.selectionStart, box.selectionEnd]).toEqual(['1234.5', 0, 6]);
    done();
  });

  it('a caret a person placed is not turned into a selection', async () => {
    const { fixture, box, done } = await render();
    box.setSelectionRange(3, 3);
    box.focus();
    await settle(fixture);
    expect(box.value).toBe('1234.5');
    expect(box.selectionStart).toBe(box.selectionEnd);
    done();
  });

  it("the host's format, where it gives one", async () => {
    const { fixture, host, box, done } = await render();
    host.format.set((value, decimals) => `EUR ${value.toFixed(decimals)}`);
    await settle(fixture);
    expect(box.value).toBe('EUR 1234.50');
    done();
  });

  it('typing keeps a half-typed amount and sets the number; leaving commits it once and formats it', async () => {
    const { host, box, type, leave, done } = await render();
    box.focus();
    await type('99.');
    expect([box.value, host.price()]).toEqual(['99.', 99]);
    await type('99.9');
    expect(host.price()).toBe(99.9);
    await leave();
    expect(box.value).toBe('99.90');
    expect(host.told).toEqual(['typing', 'typing', 'committed']);
    done();
  });

  it('a keystroke past the digits or the places, a second point or a letter changes nothing; an empty box is null', async () => {
    const { host, box, type, done } = await render();
    box.focus();
    await type('123456');
    await type('1234567');
    expect([box.value, host.price()], 'six digits before the point').toEqual(['123456', 123456]);
    await type('12.345');
    expect(host.price(), 'two places').toBe(123456);
    await type('1.2.3');
    await type('12a');
    expect(box.value).toBe('123456');
    await type('');
    expect(host.price()).toBeNull();
    done();
  });

  it('a refused keystroke tells the host why: digits, places, no number, a minus', async () => {
    const { host, box, type, done } = await render();
    box.focus();
    await type('123456');
    expect(host.refusals, 'an amount within the limits').toEqual([]);
    await type('1234567');
    await type('12.345');
    await type('12a');
    await type('-5');
    expect(host.refusals).toEqual(['digits', 'decimals', 'not-a-number', 'minus']);
    done();
  });

  it('a minus only where min allows a number under zero', async () => {
    const { fixture, host, box, type, done } = await render();
    box.focus();
    await type('-5');
    expect(host.price(), 'min 0: no minus').toBe(1234.5);
    host.min.set(undefined);
    await settle(fixture);
    await type('-5');
    expect(host.price()).toBe(-5);
    done();
  });

  it('a value the program set fires nothing', async () => {
    const { fixture, host, box, done } = await render();
    host.price.set(10);
    await settle(fixture);
    expect(box.value).toBe('10.00');
    expect(host.told).toEqual([]);
    done();
  });

  it('an amount stored past the limits can be shortened and changed, a digit at a time, and never lengthened', async () => {
    const { fixture, host, box, type, erase, done } = await render();
    host.price.set(3.14159);
    await settle(fixture);
    box.focus();
    await settle(fixture);
    expect(box.value, 'whole while it is edited').toBe('3.14159');
    await type('3.141592');
    expect(box.value).toBe('3.14159');
    await erase('3.1415');
    expect([box.value, host.price()]).toEqual(['3.1415', 3.1415]);
    await erase('3.14');
    await type('3.145');
    expect(box.value, 'within the places again, and held to them').toBe('3.14');
    host.price.set(12345678);
    await settle(fixture);
    await erase('1234567');
    expect(host.price(), 'past the digits').toBe(1234567);
    host.price.set(-5);
    await settle(fixture);
    await type('-52');
    expect(host.price(), 'a stored amount under the least').toBe(-52);
    done();
  });

  it('a fraction in a box of whole amounts can be edited down to one', async () => {
    const { fixture, host, box, erase, type, done } = await render();
    host.decimals.set(0);
    host.price.set(2.5);
    await settle(fixture);
    box.focus();
    await settle(fixture);
    await erase('2.');
    expect(box.value).toBe('2.');
    await erase('2');
    expect([box.value, host.price()]).toEqual(['2', 2]);
    await type('2.');
    expect(box.value, 'no point where the box takes no places').toBe('2');
    done();
  });

  it('a very small or very large amount is edited in plain digits', async () => {
    const { fixture, host, box, done } = await render();
    box.focus();
    for (const [value, text] of [
      [1e-7, '0.0000001'],
      [-1.25e-8, '-0.0000000125'],
      [1.5e21, '1500000000000000000000'],
    ] as const) {
      host.price.set(value);
      await settle(fixture);
      expect(box.value).toBe(text);
    }
    done();
  });

  it('a paste may be grouped and carry a currency sign and spaces', async () => {
    const { fixture, host, box, paste, done } = await render();
    box.focus();
    for (const [text, value] of [
      ['1,234.50', 1234.5],
      [' $1,234 ', 1234],
      ['1.234,50', 1234.5],
      ['1 234.50', 1234.5],
      ['1,23,456.5', 123456.5],
    ] as const) {
      host.price.set(null);
      await settle(fixture);
      await paste(text);
      expect(host.price(), text).toBe(value);
    }
    expect(box.value, 'as a person would have typed it').toBe('123456.5');
    done();
  });

  it('a paste that is no amount changes nothing', async () => {
    const { host, box, paste, done } = await render();
    box.focus();
    for (const text of ['12 apples', '1,5', '1,234.50.1', '1a234.50', '1.234.567', '12,34,5']) {
      await paste(text);
      expect([box.value, host.price()], text).toEqual(['1234.5', 1234.5]);
    }
    done();
  });

  it("a locale's own point and grouping, typed and pasted", async () => {
    const { host, box, type, paste, leave, done } = await render('de-DE');
    expect(box.value).toBe('1.234,50');
    box.focus();
    await type('12,5');
    expect(host.price()).toBe(12.5);
    await type('12.5');
    expect(host.price(), 'a dot is a point as well').toBe(12.5);
    await type('1.23');
    await type('1.234');
    expect(host.price(), 'a typed dot never becomes grouping').toBe(1.23);
    await paste('1.234');
    expect([box.value, host.price()], 'a pasted one parts the thousands').toEqual(['1234', 1234]);
    await paste('1.234,56');
    expect([box.value, host.price()]).toEqual(['1234,56', 1234.56]);
    await leave();
    expect(box.value).toBe('1.234,56');
    done();
  });

  it('its own printed form pastes back, whatever the locale', async () => {
    for (const locale of ['fr-FR', 'de-CH', 'sv-SE', 'en-IN', 'pt-BR']) {
      TestBed.resetTestingModule();
      const { fixture, host, box, paste, done } = await render(locale);
      host.min.set(undefined);
      host.price.set(-123456.78);
      await settle(fixture);
      const printed = box.value;
      box.focus();
      host.price.set(null);
      await settle(fixture);
      await paste(printed);
      expect(host.price(), `${locale}: ${printed}`).toBe(-123456.78);
      done();
    }
  });

  it("an amount the program sets after a person typed is the program's: leaving commits nothing, and a change typed after it is held against it", async () => {
    const { fixture, host, box, type, leave, done } = await render();
    box.focus();
    await type('12');
    host.price.set(50);
    await settle(fixture);
    await leave();
    expect(host.told, 'the amount as they leave is the one the program set').toEqual(['typing']);

    host.told.length = 0;
    box.focus();
    await type('51');
    host.price.set(60);
    await settle(fixture);
    await type('607');
    await type('60');
    await leave();
    expect(host.told, 'typed back to the amount the program set').toEqual(['typing', 'typing', 'typing']);

    host.told.length = 0;
    box.focus();
    await type('61');
    host.price.set(70);
    await settle(fixture);
    await type('71');
    await leave();
    expect([host.price(), host.told]).toEqual([71, ['typing', 'typing', 'committed']]);
    done();
  });

  it('a value the program sets shows at once while a person is in the box, and is not theirs to commit', async () => {
    const { fixture, host, box, type, leave, done } = await render();
    box.focus();
    await type('12');
    host.price.set(null);
    await settle(fixture);
    expect(box.value).toBe('');
    host.price.set(50);
    await settle(fixture);
    expect(box.value).toBe('50');
    await leave();
    host.told.length = 0;
    box.focus();
    host.price.set(60);
    await settle(fixture);
    await leave();
    expect(host.told).toEqual([]);
    done();
  });

  it('text that names the same amount stays as it is typed', async () => {
    const { host, box, type, done } = await render();
    box.focus();
    for (const text of ['12', '12.', '12.0', '12.05']) {
      await type(text);
      expect(box.value).toBe(text);
    }
    expect(host.price()).toBe(12.05);
    done();
  });
});
