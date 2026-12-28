import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasAutoClose } from './auto-close';

@Component({
  imports: [NasAutoClose],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <details nasAutoClose nasAutoCloseFocus #menu="nasAutoClose">
      <summary>Menu</summary>
      <button type="button" data-item (click)="menu.close()">Item</button>
    </details>
    <button type="button" data-away>Away</button>
  `,
})
class Host {}

describe('details[nasAutoClose]', () => {
  /** Opens the menu. A key that is waiting already comes next, before the browser's `toggle` event. */
  const show = async (details: HTMLDetailsElement) => {
    details.open = true;
    await Promise.resolve();
  };
  const render = async () => {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const details = el.querySelector('details')!;
    await show(details);
    const done = () => {
      fixture.destroy();
      el.remove();
    };
    return { el, details, done };
  };

  it('a click outside closes it; a click inside does not', async () => {
    const { el, details, done } = await render();
    el.querySelector<HTMLElement>('summary')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await show(details);
    el.querySelector<HTMLElement>('[data-away]')!.click();
    expect(details.open).toBe(false);
    done();
  });

  it('Escape closes it and hands focus back to its summary; an item that acts closes it', async () => {
    const { el, details, done } = await render();
    el.querySelector<HTMLElement>('[data-item]')!.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(details.open).toBe(false);
    expect(document.activeElement).toBe(el.querySelector('summary'));
    await show(details);
    el.querySelector<HTMLElement>('[data-item]')!.click();
    expect(details.open).toBe(false);
    done();
  });

  it('focus leaving it closes it', async () => {
    const { el, details, done } = await render();
    const item = el.querySelector<HTMLElement>('[data-item]')!;
    item.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: el.querySelector('[data-away]') }));
    expect(details.open).toBe(false);
    done();
  });

  it("in a dialog: the Escape that closes it is used, so the dialog stays; the next one is the dialog's", async () => {
    const { el, details, done } = await render();
    const dialog = document.body.appendChild(document.createElement('dialog'));
    dialog.append(el);
    dialog.showModal();
    const escape = () => {
      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
      el.querySelector('summary')!.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect([escape(), details.open], 'closed, and the key used').toEqual([true, false]);
    expect(escape(), 'nothing of its own to close').toBe(false);
    dialog.remove();
    done();
  });

  it('an Escape something newer has used closes nothing here', async () => {
    const { details, done } = await render();
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    event.preventDefault();
    document.body.dispatchEvent(event);
    expect(details.open).toBe(true);
    done();
  });
});
