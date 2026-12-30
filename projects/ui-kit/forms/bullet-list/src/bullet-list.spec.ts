import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField, form, maxLength } from '@angular/forms/signals';
import { NasBulletList, NasBulletSlot } from './bullet-list';

@Component({
  imports: [NasBulletList, NasBulletSlot],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-bullet-list
      label="Steps to reproduce"
      testId="steps"
      [maxLength]="most()"
      [itemMaxLength]="longest()"
      [(value)]="items"
      [bullets]="marks()"
      [handles]="grips()"
      (committed)="told.push('committed')"
      (typing)="told.push('typing')"
    >
      <ng-template nasBulletSlot let-text let-index="index"
        ><span data-tool>{{ index }}: {{ text }}</span></ng-template
      >
    </nas-bullet-list>
  `,
})
class Host {
  readonly items = signal<readonly string[]>(['Open the report', 'Press Export']);
  readonly most = signal<number | undefined>(undefined);
  readonly longest = signal<number | undefined>(undefined);
  readonly marks = signal(false);
  readonly grips = signal(true);
  readonly told: string[] = [];
}

/** A list under a signal form whose rule gives it a most of two items. */
@Component({
  imports: [NasBulletList, FormField],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<nas-bullet-list label="Steps" testId="ruled" [formField]="f.steps" />`,
})
class Ruled {
  readonly model = signal<{ steps: readonly string[] }>({ steps: ['One'] });
  readonly f = form(this.model, (p) => maxLength(p.steps, 2));
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

const key = (target: EventTarget, name: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));
const by = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

/** A paste as the browser hands it: the clipboard's HTML and plain text on the event. */
function paste(target: HTMLTextAreaElement, html: string, text: string) {
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: { getData: (type: string) => (type === 'text/html' ? html : text) } });
  target.dispatchEvent(event);
  return event;
}

describe('nas-bullet-list', () => {
  const render = async () => {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const boxes = () => [...el.querySelectorAll<HTMLTextAreaElement>('textarea[data-part="bullet-text"]')];
    const type = async (box: HTMLTextAreaElement, text: string) => {
      box.focus();
      box.value = text;
      box.dispatchEvent(new Event('input', { bubbles: true }));
      await settle(fixture);
    };
    return { fixture, host: fixture.componentInstance, el, boxes, type, done: () => fixture.nativeElement.remove() };
  };

  it('an item has no bullet before it until `bullets` is set; then each has one, which a screen reader never reads', async () => {
    const { fixture, host, el, done } = await render();
    const marks = () =>
      [...el.querySelectorAll<HTMLElement>('[data-part="bullet-item"] > span')].filter((span) => span.textContent?.trim() === '•');
    expect(marks().length).toBe(0);
    host.marks.set(true);
    await settle(fixture);
    expect(marks().map((mark) => mark.getAttribute('aria-hidden'))).toEqual(['true', 'true']);
    done();
  });

  it('each item has a drag handle until `handles` is off; then none, and no item can be dragged', async () => {
    const { fixture, host, el, done } = await render();
    const handles = () => el.querySelectorAll('[data-part="bullet-handle"]').length;
    const dragOff = () => [...el.querySelectorAll('[data-part="bullet-item"]')].map((item) => item.classList.contains('cdk-drag-disabled'));
    expect(handles()).toBe(2);
    expect(dragOff()).toEqual([false, false]);
    host.grips.set(false);
    await settle(fixture);
    expect(handles()).toBe(0);
    expect(dragOff()).toEqual([true, true]);
    done();
  });

  it('one box per item, each named by its place; the value is the texts', async () => {
    const { boxes, done } = await render();
    expect(boxes().map((b) => [b.value, b.getAttribute('aria-label')])).toEqual([
      ['Open the report', 'Item 1 of 2'],
      ['Press Export', 'Item 2 of 2'],
    ]);
    done();
  });

  it('the words come back exactly as typed: spaces leading, trailing and repeated, never trimmed or replaced', async () => {
    const { host, boxes, type, done } = await render();
    await type(boxes()[1]!, '  Press   Export  ');
    expect(host.items()).toEqual(['Open the report', '  Press   Export  ']);
    expect(host.items()[1]).not.toMatch(/\u00a0/);
    done();
  });

  it('Enter splits the item at the caret into a new one below; Backspace in an empty item removes it', async () => {
    const { fixture, host, boxes, done } = await render();
    const first = boxes()[0]!;
    first.focus();
    first.setSelectionRange(8, 8);
    key(first, 'Enter');
    await settle(fixture);
    expect(host.items()).toEqual(['Open the', ' report', 'Press Export']);
    expect(document.activeElement).toBe(boxes()[1]);
    const middle = boxes()[1]!;
    middle.value = '';
    middle.dispatchEvent(new Event('input', { bubbles: true }));
    await settle(fixture);
    middle.setSelectionRange(0, 0);
    key(middle, 'Backspace');
    await settle(fixture);
    expect(host.items()).toEqual(['Open the', 'Press Export']);
    expect(document.activeElement, 'to the item before').toBe(boxes()[0]);
    expect(host.told.filter((t) => t === 'committed').length, 'a split and a removal are final').toBe(2);
    done();
  });

  it('after Enter the new item has focus at once, so the very next key lands in it', async () => {
    const { boxes, done } = await render();
    const first = boxes()[0]!;
    first.focus();
    first.setSelectionRange(first.value.length, first.value.length);
    key(first, 'Enter');
    expect(document.activeElement, 'in the same turn as the key').toBe(boxes()[1]);
    done();
  });

  it('Alt with an arrow moves the item, its new place said aloud', async () => {
    const { fixture, host, el, boxes, done } = await render();
    boxes()[0]!.focus();
    key(boxes()[0]!, 'ArrowDown', { altKey: true });
    await settle(fixture);
    expect(host.items()).toEqual(['Press Export', 'Open the report']);
    expect(el.querySelector('[data-part="bullet-said"]')?.textContent?.trim()).toBe('Moved to 2 of 2');
    expect(el.querySelector('[data-part="bullet-said"]')?.getAttribute('role')).toBe('status');
    done();
  });

  it('a paste of HTML with list items becomes those items, text only; a paste of lines becomes an item a line', async () => {
    const { fixture, host, boxes, done } = await render();
    const second = boxes()[1]!;
    second.focus();
    second.setSelectionRange(0, 0);
    expect(paste(second, '<ul><li><b>Bold</b> step</li><li>Next <img src=x onerror="x()">step</li></ul>', 'ignored').defaultPrevented).toBe(
      true,
    );
    await settle(fixture);
    expect(host.items()).toEqual(['Open the report', 'Bold step', 'Next stepPress Export']);
    const last = boxes()[2]!;
    last.focus();
    last.setSelectionRange(last.value.length, last.value.length);
    paste(last, '', ' one\ntwo\r\nthree');
    await settle(fixture);
    expect(host.items()).toEqual(['Open the report', 'Bold step', 'Next stepPress Export one', 'two', 'three']);
    done();
  });

  it('one empty box is no items; the Add button adds an item at the end', async () => {
    const { fixture, host, el, boxes, done } = await render();
    host.items.set([]);
    await settle(fixture);
    expect(
      boxes().map((b) => b.value),
      'an empty list shows one empty box',
    ).toEqual(['']);
    await settle(fixture);
    el.querySelector<HTMLButtonElement>('[data-testid="steps-add"]')!.click();
    await settle(fixture);
    expect(boxes()).toHaveLength(1);
    done();
  });

  it('the slot is drawn beside the item a person is in, and only there', async () => {
    const { fixture, el, boxes, done } = await render();
    expect(el.querySelector('[data-tool]')).toBeNull();
    boxes()[1]!.focus();
    await settle(fixture);
    const tools = [...el.querySelectorAll('[data-tool]')];
    expect(tools.map((t) => t.textContent?.trim())).toEqual(['1: Press Export']);
    expect(tools[0]!.closest('[data-part="bullet-item"]')).toBe(boxes()[1]!.closest('[data-part="bullet-item"]'));
    done();
  });

  it('a value the program set fires nothing', async () => {
    const { fixture, host, boxes, done } = await render();
    host.items.set(['A', 'B', 'C']);
    await settle(fixture);
    expect(boxes().map((b) => b.value)).toEqual(['A', 'B', 'C']);
    expect(host.told).toEqual([]);
    done();
  });

  it('at the most items the form takes, Add is disabled and Enter adds none; a paste of more is kept whole', async () => {
    const { fixture, host, el, boxes, done } = await render();
    host.most.set(2);
    await settle(fixture);
    expect(el.querySelector<HTMLButtonElement>('[data-testid="steps-add"]')!.disabled).toBe(true);
    boxes()[0]!.focus();
    key(boxes()[0]!, 'Enter');
    await settle(fixture);
    expect(host.items()).toEqual(['Open the report', 'Press Export']);
    boxes()[1]!.focus();
    boxes()[1]!.setSelectionRange(12, 12);
    paste(boxes()[1]!, '', '\nWait\nSave');
    await settle(fixture);
    expect(host.items()).toEqual(['Open the report', 'Press Export', 'Wait', 'Save']);
    done();
  });

  it("a signal form's length rule on the list is its most items: the form hands it over by the name maxLength", async () => {
    const fixture = TestBed.createComponent(Ruled);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const add = by('ruled-add') as HTMLButtonElement;
    expect(add.disabled, 'one item of two').toBe(false);
    add.click();
    await settle(fixture);
    const boxes = [...document.querySelectorAll<HTMLTextAreaElement>('[data-testid^="ruled-item-"]')];
    boxes[1]!.value = 'Two';
    boxes[1]!.dispatchEvent(new Event('input', { bubbles: true }));
    await settle(fixture);
    expect(fixture.componentInstance.model().steps).toEqual(['One', 'Two']);
    expect(add.disabled, 'at the most the rule gives').toBe(true);
    fixture.nativeElement.remove();
  });

  it('with a most for one item, each box stops typing there, and a paste of lines is cut to the room each item has', async () => {
    const { fixture, host, boxes, done } = await render();
    expect(
      boxes().map((box) => box.hasAttribute('maxlength')),
      'no limit until one is set',
    ).toEqual([false, false]);
    host.longest.set(12);
    await settle(fixture);
    expect(boxes().map((box) => box.getAttribute('maxlength'))).toEqual(['12', '12']);

    const second = boxes()[1]!;
    second.focus();
    second.setSelectionRange(6, 6);
    paste(second, '', 'the big green button\nWait for the file to arrive\nSave');
    await settle(fixture);
    expect(host.items(), 'the text there is kept, and what is pasted is cut to fit beside it').toEqual([
      'Open the report',
      'Press the bi',
      'Wait for the',
      'SaveExport',
    ]);
    expect(
      host
        .items()
        .slice(1)
        .every((item) => item.length <= 12),
    ).toBe(true);
    expect(document.activeElement, 'the caret is after what was pasted last').toBe(boxes()[3]);
    expect(boxes()[3]!.selectionStart).toBe(4);
    done();
  });

  it('a value the program set is never cut: a paste beside it adds what has room, and nothing where there is none', async () => {
    const { fixture, host, boxes, done } = await render();
    host.longest.set(5);
    await settle(fixture);
    expect(host.items(), 'longer than the most, and whole').toEqual(['Open the report', 'Press Export']);
    const first = boxes()[0]!;
    first.focus();
    first.setSelectionRange(4, 4);
    paste(first, '<ul><li>One</li><li>Twenty</li></ul>', '');
    await settle(fixture);
    expect(host.items(), 'one letter fits after "Open"; the text after the caret is whole, and takes no more').toEqual([
      'OpenO',
      ' the report',
      'Press Export',
    ]);
    done();
  });

  it('a change the program made while a person was in the list is not committed as theirs', async () => {
    const { fixture, host, boxes, done } = await render();
    boxes()[0]!.focus();
    host.items.set(['A', 'B']);
    await settle(fixture);
    boxes()[0]!.focus();
    boxes()[0]!.blur();
    await settle(fixture);
    expect(host.told).toEqual([]);
    done();
  });

  it("texts the program sets after a person typed are the program's: leaving commits nothing, and a change typed after them is held against them", async () => {
    const { fixture, host, boxes, type, done } = await render();
    const leave = async (): Promise<void> => {
      boxes()[0]!.focus();
      boxes()[0]!.blur();
      await settle(fixture);
    };
    await type(boxes()[0]!, 'Open the file');
    host.items.set(['A', 'B']);
    await settle(fixture);
    await leave();
    expect(host.told, 'the texts as they leave are the ones the program set').toEqual(['typing']);

    host.told.length = 0;
    await type(boxes()[0]!, 'A1');
    host.items.set(['C', 'D']);
    await settle(fixture);
    await type(boxes()[0]!, 'C1');
    await type(boxes()[0]!, 'C');
    await leave();
    expect(host.told, 'typed back to the texts the program set').toEqual(['typing', 'typing', 'typing']);

    host.told.length = 0;
    await type(boxes()[0]!, 'C2');
    await leave();
    expect([host.items(), host.told]).toEqual([
      ['C2', 'D'],
      ['typing', 'committed'],
    ]);
    done();
  });

  it("an item keeps its id as it moves and as others go; a test id is its place's", async () => {
    const { fixture, host, boxes, done } = await render();
    host.items.set(['A', 'B', 'C']);
    await settle(fixture);
    const idOf = () => Object.fromEntries(boxes().map((box) => [box.value, box.id]));
    const before = idOf();
    expect(new Set(Object.values(before)).size).toBe(3);
    boxes()[0]!.focus();
    key(boxes()[0]!, 'ArrowDown', { altKey: true });
    await settle(fixture);
    expect(boxes().map((box) => box.value)).toEqual(['B', 'A', 'C']);
    expect(idOf(), 'moved').toEqual(before);
    boxes()[0]!.value = '';
    boxes()[0]!.dispatchEvent(new Event('input', { bubbles: true }));
    boxes()[0]!.focus();
    key(boxes()[0]!, 'Backspace');
    await settle(fixture);
    expect(idOf(), 'the one before them removed').toEqual({ A: before['A'], C: before['C'] });
    expect(boxes().map((box) => box.getAttribute('data-testid'))).toEqual(['steps-item-1', 'steps-item-2']);
    done();
  });

  it('a handle is a button named for its item and no tab stop; a click opens a menu of moves, and a pick moves the item and goes into its box', async () => {
    const { fixture, host, el, boxes, done } = await render();
    host.items.set(['One', 'Two', 'Three']);
    await settle(fixture);
    const handles = () => [...el.querySelectorAll<HTMLButtonElement>('[data-part="bullet-handle"]')];
    expect(handles().map((h) => [h.tagName, h.getAttribute('aria-label'), h.tabIndex])).toEqual([
      ['BUTTON', 'Move item 1', -1],
      ['BUTTON', 'Move item 2', -1],
      ['BUTTON', 'Move item 3', -1],
    ]);
    handles()[0]!.click();
    await settle(fixture);
    const menu = by('steps-moves-panel')!;
    expect([menu.getAttribute('role'), menu.getAttribute('aria-label')]).toEqual(['menu', 'Move item 1']);
    const off = (move: string) => by(`steps-moves-option-${move}`)?.getAttribute('aria-disabled') === 'true';
    expect(['up', 'down', 'top', 'bottom'].map(off)).toEqual([true, false, true, false]);
    host.told.length = 0;
    by('steps-moves-option-bottom')!.click();
    await settle(fixture);
    expect(host.items()).toEqual(['Two', 'Three', 'One']);
    expect(host.told, 'a move is committed').toEqual(['committed']);
    expect(el.querySelector('[data-part="bullet-said"]')?.textContent?.trim()).toBe('Moved to 3 of 3');
    expect(by('steps-moves-panel')).toBeNull();
    expect(document.activeElement).toBe(boxes()[2]);
    done();
  });

  it('Escape closes the menu of moves and puts focus on the handle', async () => {
    const { fixture, el, done } = await render();
    const handle = () => el.querySelector<HTMLButtonElement>('[data-part="bullet-handle"]')!;
    handle().click();
    await settle(fixture);
    key(document.activeElement!, 'Escape');
    await settle(fixture);
    expect(by('steps-moves-panel')).toBeNull();
    expect(document.activeElement).toBe(handle());
    done();
  });
});
