import {
  numberMarks,
  parseTyped,
  plainDigits,
  refusalOf,
  showTypedNow,
  takenText,
  takesTyped,
  typedText,
  ungroupedText,
} from './typed-number';

describe('a number as a person types it', () => {
  const en = numberMarks('en-US');
  const de = numberMarks('de-DE');

  it("a locale's marks, and a dot and a comma for a locale the browser does not know", () => {
    expect([en, de]).toEqual([
      { point: '.', group: ',' },
      { point: ',', group: '.' },
    ]);
    expect(numberMarks('not a locale')).toEqual({ point: '.', group: ',' });
  });

  it("a number is edited in plain digits with the locale's point, and no number is an empty text", () => {
    expect([plainDigits(1e-7), plainDigits(-1.25e-8), plainDigits(1.5e21)]).toEqual([
      '0.0000001',
      '-0.0000000125',
      '1500000000000000000000',
    ]);
    expect([typedText(1234.5, en), typedText(1234.5, de), typedText(null, en), typedText(Number.NaN, en)]).toEqual([
      '1234.5',
      '1234,5',
      '',
      '',
    ]);
  });

  it('a text is taken within the limits, or no further past them than the text it replaces', () => {
    const limits = { digits: 3, decimals: 1, min: 0 };
    const takes = (text: string, now = '') => takesTyped(text, now, limits, en);
    expect([takes('123'), takes('1234'), takes('1.5'), takes('1.55'), takes('-1'), takes('1a'), takes('1.2.3'), takes('')]).toEqual([
      true,
      false,
      true,
      false,
      false,
      false,
      false,
      true,
    ]);
    expect([takes('12345', '123456'), takes('1234567', '123456'), takes('1.555', '1.5555'), takes('-12', '-1')], 'past the limits').toEqual(
      [true, false, true, true],
    );
    expect(takesTyped('-1', '', { ...limits, min: undefined }, en), 'no least: a minus').toBe(true);
    expect(takesTyped('1,5', '', limits, de), "the locale's point").toBe(true);
  });

  it('a refused text has its reason: no number, a minus the box takes none of, digits past the most, places past the most', () => {
    const limits = { digits: 3, decimals: 1, min: 0 };
    const why = (text: string, now = '', over: Partial<typeof limits> = {}) => refusalOf(text, now, { ...limits, ...over }, en);
    expect([why('12a'), why('1.2.3'), why('1,5')], "no number, also a point that is not the locale's").toEqual([
      'not-a-number',
      'not-a-number',
      'not-a-number',
    ]);
    expect([why('-1'), why('1234'), why('1.55'), why('1.', '', { decimals: 0 })]).toEqual(['minus', 'digits', 'decimals', 'decimals']);
    expect([why('123'), why('1.5'), why('')], 'a text the box takes has none').toEqual([null, null, null]);
    expect([why('-12', '-1'), why('12345', '123456'), why('1.555', '1.5555')], 'no further past a limit than the text it replaces').toEqual(
      [null, null, null],
    );
    expect(why('-1234'), 'the first reason, in the order minus, digits, places').toBe('minus');
  });

  it('a pasted number loses its grouping, its spaces and its currency sign; text that is no number stays as it came', () => {
    expect(['1,234.50', ' $1,234 ', '1.234,50', '1 234.50', '1,23,456.5'].map((text) => ungroupedText(text, en))).toEqual([
      '1234.50',
      '1234',
      '1234.50',
      '1234.50',
      '123456.5',
    ]);
    expect([ungroupedText('1.234', de), ungroupedText('1.234,56', de), ungroupedText('1,5', en)]).toEqual(['1234', '1234,56', '1,5']);
  });

  it('typed text reads back as its number, and as none while it holds no digit', () => {
    expect([parseTyped('12.5', en), parseTyped('12,5', de), parseTyped('12.', en), parseTyped('-', en), parseTyped('', en)]).toEqual([
      12.5,
      12.5,
      12,
      null,
      null,
    ]);
  });

  it('a keystroke the box does not take is put back, the caret where the keystroke found it', () => {
    const box = document.createElement('input');
    document.body.appendChild(box);
    const typed = (text: string, inputType: string, now: string): string | null => {
      box.value = text;
      box.setSelectionRange(text.length, text.length);
      const taken: { text: string | null } = { text: null };
      const read = (event: Event) => {
        taken.text = takenText(event, now, en, (next) => takesTyped(next, now, { digits: 3, decimals: 0, min: 0 }, en));
      };
      box.addEventListener('input', read, { once: true });
      box.dispatchEvent(new InputEvent('input', { inputType }));
      return taken.text;
    };
    expect(typed('12', 'insertText', '1')).toBe('12');
    expect([typed('12a', 'insertText', '12'), box.value, box.selectionStart]).toEqual([null, '12', 2]);
    expect([typed('1,2', 'insertText', '12'), box.value], 'a typed comma is never grouping').toEqual([null, '12']);
    expect([typed('1,234', 'insertFromPaste', ''), box.value], 'a pasted one is, and a number past the digits is not taken').toEqual([
      null,
      '',
    ]);
    expect([typed('$123', 'insertFromPaste', ''), box.value]).toEqual(['123', '123']);
    box.remove();
  });

  it('the text to edit replaces what the box shows at once, selected whole when that was', () => {
    const box = document.createElement('input');
    document.body.appendChild(box);
    box.value = '1,234.50';
    box.select();
    showTypedNow(box, '1234.5');
    expect([box.value, box.selectionStart, box.selectionEnd]).toEqual(['1234.5', 0, 6]);
    box.value = '1,234.50';
    box.setSelectionRange(3, 3);
    showTypedNow(box, '1234.5');
    expect(box.selectionStart).toBe(box.selectionEnd);
    box.remove();
  });
});
