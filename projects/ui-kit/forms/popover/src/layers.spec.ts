import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal, viewChildren, type Signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasAutoClose } from '@naswerks/ui-kit/auto-close';
import { NasConfirm } from '@naswerks/ui-kit/confirm';
import { NasDialog } from '@naswerks/ui-kit/dialog';
import { NasCombobox } from '@naswerks/ui-kit/forms/combobox';
import type { NasMenuItem, NasOption } from '@naswerks/ui-kit/forms/common';
import { NasContextMenu, NasMenu } from '@naswerks/ui-kit/forms/menu';
import { NasMultiSelect } from '@naswerks/ui-kit/forms/multi-select';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { NasRecordView } from '@naswerks/ui-kit/record-view';
import { NasSidePanel } from '@naswerks/ui-kit/side-panel';
import { NAS_KEY, pressKey } from '@naswerks/ui-kit/testing';
import { NasToast, NasToastHost } from '@naswerks/ui-kit/toast';
import { NasTooltip } from '@naswerks/ui-kit/tooltip';
import { NasPopover } from './popover';

/**
 * Every part that opens over another, drawn inside each part that holds one, and inside a dialog opened over that; and a confirmation
 * asked from each.
 */
@Component({
  imports: [
    NasAutoClose,
    NasCombobox,
    NasContextMenu,
    NasDialog,
    NasMenu,
    NasMultiSelect,
    NasPopover,
    NasRecordView,
    NasSelect,
    NasSidePanel,
    NasToastHost,
    NasTooltip,
    NgTemplateOutlet,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (holder of holders(); track holder) {
      @switch (holder) {
        @case ('dialog') {
          <nas-dialog #holder heading="Order" testId="dialog"><ng-container [ngTemplateOutlet]="layers" /></nas-dialog>
        }
        @case ('modal') {
          <nas-side-panel #holder heading="Order" testId="modal"><ng-container [ngTemplateOutlet]="layers" /></nas-side-panel>
        }
        @case ('beside') {
          <nas-side-panel #holder [modal]="false" heading="Order" testId="beside"
            ><ng-container [ngTemplateOutlet]="layers"
          /></nas-side-panel>
        }
        @case ('view') {
          <nas-record-view #holder heading="Order" testId="view"><ng-container [ngTemplateOutlet]="layers" /></nas-record-view>
        }
        @case ('outer') {
          <button type="button" [nasPopover]="outer" #holder="nasPopover">Order</button>
        }
        @case ('upper') {
          <nas-dialog #holder heading="Address" testId="upper" [busy]="busy()"><ng-container [ngTemplateOutlet]="layers" /></nas-dialog>
        }
      }
    }
    <nas-toast-host />
    <ng-template #outer
      ><div data-testid="outer"><ng-container [ngTemplateOutlet]="layers" /></div
    ></ng-template>

    <ng-template #layers>
      <p data-part="words" nasTooltip="More words" #words="nasTooltip" (dblclick)="words.show()">Words</p>
      <button type="button" data-layer="beside-it">A button</button>
      <nas-select label="Plan" [options]="options" data-layer="select" (valueChange)="ask()" />
      <nas-select label="Plan" [options]="options" [search]="true" data-layer="searched select" />
      <nas-multi-select label="Plans" [options]="options" data-layer="multi-select" (committed)="ask()" />
      <nas-combobox label="Plan" [options]="options" data-layer="combobox" />
      <nas-menu label="Actions" [items]="items" data-layer="menu" (picked)="ask()" />
      <div tabindex="0" [nasContextMenu]="items" data-layer="right-click menu">A row</div>
      <button type="button" [nasPopover]="card" data-layer="popover">Storage</button>
      <ng-template #card
        ><div data-part="card">
          <button type="button" data-part="card-ask" (click)="ask()">Remove</button>
        </div></ng-template
      >
      <details nasAutoClose data-layer="details menu">
        <summary>More</summary>
        <button type="button">Copy</button>
        <button type="button" data-part="menu-ask" (click)="ask()">Remove</button>
      </details>
    </ng-template>
  `,
})
class Host {
  /** What holds the parts, each opened over the one before it. */
  readonly holders = signal<readonly Holder[]>([]);
  readonly shown = viewChildren<{ show(): void; readonly open: Signal<boolean> }>('holder');
  readonly busy = signal(false);
  readonly options: NasOption<string>[] = [
    { value: 'standard', label: 'Standard' },
    { value: 'plus', label: 'Plus' },
  ];
  readonly items: NasMenuItem[] = [
    { id: 'wrap', label: 'Wrap lines', mark: 'checkbox' },
    { id: 'remove', label: 'Remove' },
  ];
  private readonly confirm = inject(NasConfirm);

  ask(): void {
    void this.confirm.ask({ heading: 'Are you sure?', act: 'Yes', testId: 'sure' });
  }
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

const by = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

const HOLDERS = ['dialog', 'modal', 'beside', 'view', 'outer'] as const;
type Holder = (typeof HOLDERS)[number] | 'upper';
const LAYERS = ['select', 'searched select', 'multi-select', 'combobox', 'menu', 'right-click menu', 'popover', 'details menu'] as const;
type Layer = (typeof LAYERS)[number];

/**
 * ONE ESCAPE CLOSES ONE LAYER AND ONE PRESS OUTSIDE REACHES ONE, the newest, whatever it is drawn in: a dialog, a panel, a popover, and
 * a dialog opened over any of them.
 */
describe('parts that open over one another', () => {
  /** The modal dialogs, in the order they opened, and what had focus before each: the browser's own top layer. */
  const modals: { dialog: HTMLDialogElement; focus: HTMLElement | null }[] = [];
  const proto = HTMLDialogElement.prototype;
  const { showModal } = proto;
  let done = () => undefined as void;

  beforeEach(() => {
    modals.length = 0;
    proto.showModal = function (this: HTMLDialogElement) {
      modals.push({ dialog: this, focus: document.activeElement as HTMLElement | null });
      showModal.call(this);
    };
  });
  afterEach(() => {
    done();
    proto.showModal = showModal;
  });

  /** Escape where focus is, or at an element. What nothing used is the browser's, which closes the modal dialog on top. */
  const escape = (at: Element = document.activeElement ?? document.body, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', keyCode: NAS_KEY.escape, bubbles: true, cancelable: true, ...init });
    at.dispatchEvent(event);
    const top = modals.findLast(({ dialog }) => dialog.open);
    if (!top || event.defaultPrevented || event.isComposing) return event;
    top.dialog.close();
    top.focus?.focus();
    return event;
  };

  /** A press of the pointer, as a browser sends it: focus moves as it begins, and a dialog's backdrop closes the dialog. */
  const press = (at: Element, upAt: Element = at) => {
    const init = { bubbles: true, cancelable: true, detail: 1 };
    at.dispatchEvent(new PointerEvent('pointerdown', init));
    if (at.matches('button, [tabindex]') && !at.matches('.modal-backdrop *')) (at as HTMLElement).focus();
    else (document.activeElement as HTMLElement | null)?.blur();
    upAt.dispatchEvent(new PointerEvent('pointerup', init));
    let both: Element = at;
    while (!both.contains(upAt)) both = both.parentElement!;
    // The page's last word on the click: jsdom submits no `<form method="dialog">`.
    const byItself = (click: Event) => {
      if (!click.defaultPrevented && both.matches('.modal-backdrop *')) both.closest('dialog')!.close();
      click.preventDefault();
    };
    window.addEventListener('click', byItself, { once: true });
    both.dispatchEvent(new MouseEvent('click', init));
  };

  async function render(...holders: readonly Holder[]) {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    done = () => {
      fixture.destroy();
      fixture.nativeElement.remove();
      document.querySelectorAll('nas-confirm-dialog').forEach((dialog) => dialog.remove());
    };
    const host = fixture.componentInstance;
    host.holders.set(holders);
    await settle(fixture);
    for (const holder of host.shown()) {
      holder.show();
      await settle(fixture);
    }
    const inside = () => by(holders.at(-1)!)!;
    /** Which holders are open, the one underneath first. */
    const holds = () => holders.filter((_, at) => host.shown()[at]!.open());
    const part = (layer: string) => inside().querySelector<HTMLElement>(`[data-layer="${layer}"]`)!;
    const trigger = (layer: Layer) => {
      const at = part(layer);
      return at.matches('button') ? at : at.querySelector<HTMLElement>('[aria-haspopup], summary')!;
    };
    const open = (layer: Layer) => {
      if (layer === 'details menu') return (part(layer) as HTMLDetailsElement).open;
      if (layer === 'right-click menu') return !!document.querySelector('[data-part="context-menu"]');
      return trigger(layer).getAttribute('aria-expanded') === 'true';
    };
    const show = async (layer: Layer) => {
      const at = part(layer);
      if (layer === 'details menu') {
        (at as HTMLDetailsElement).open = true;
        at.querySelector('button')!.focus();
      } else if (layer === 'right-click menu') {
        at.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 9, clientY: 9 }));
      } else {
        trigger(layer).focus();
        trigger(layer).click();
      }
      await settle(fixture);
      expect(open(layer), `${layer} opened`).toBe(true);
    };
    /** Asks for the confirmation, by a press on what asks for it. */
    const askFrom = async (selector: string) => {
      const asks = document.querySelector<HTMLElement>(selector)!;
      asks.focus();
      asks.click();
      await settle(fixture);
      expect(by('sure'), 'the confirmation is open').not.toBeNull();
    };
    const after = async <T>(act: () => T) => {
      const result = act();
      await settle(fixture);
      return result;
    };
    return { fixture, host, inside, holds, part, trigger, open, show, askFrom, after };
  }

  for (const holder of HOLDERS) {
    for (const stack of [[holder], [holder, 'upper']] as const) {
      const where = stack.length > 1 ? `a dialog opened over ${holder}` : holder;
      const under = stack.slice(0, -1);

      it(`Escape in ${where}: each part that opens over it closes alone, then what holds it, then what is under that`, async () => {
        const { holds, open, show, after } = await render(...stack);
        for (const layer of LAYERS) {
          await show(layer);
          const first = await after(escape);
          expect([open(layer), holds(), first.defaultPrevented], `${layer} closed alone, the key used`).toEqual([false, stack, true]);
        }
        await after(escape);
        expect(holds()).toEqual(under);
        await after(escape);
        expect(holds()).toEqual([]);
      });

      it(`a press in ${where}: outside each part that opens over it, there and beyond it, closes the part alone, then what holds it`, async () => {
        const { inside, holds, open, show, after } = await render(...stack);
        const beyond = () => inside().querySelector('.modal-backdrop button') ?? document.body;
        for (const layer of LAYERS) {
          await show(layer);
          await after(() => press(inside().querySelector('[data-part="words"]')!));
          expect([open(layer), holds()], `${layer}, a press beside it`).toEqual([false, stack]);
          await show(layer);
          await after(() => press(beyond()));
          expect([open(layer), holds()], `${layer}, a press beyond what holds it`).toEqual([false, stack]);
        }
        await after(() => press(beyond()));
        // A panel beside the page closes by no press: the page is in use.
        expect(holds()).toEqual(stack.at(-1) === 'beside' ? stack : under);
      });

      it(`a popover in ${where} is the newest layer wherever focus is: Escape on another control closes it alone`, async () => {
        const { holds, open, part, show, after } = await render(...stack);
        await show('popover');
        part('beside-it').focus();
        const first = await after(escape);
        expect([open('popover'), holds(), first.defaultPrevented]).toEqual([false, stack, true]);
      });

      it(`a confirmation asked from a popover in ${where} takes the Escape and the press: the popover and ${where} stay`, async () => {
        const { holds, open, show, askFrom, after } = await render(...stack);
        await show('popover');
        await askFrom('[data-part="card-ask"]');
        expect(document.activeElement?.closest('dialog'), 'focus is in the confirmation').toBe(by('sure'));
        await after(escape);
        expect([by('sure'), open('popover'), holds()], 'Escape').toEqual([null, true, stack]);
        await askFrom('[data-part="card-ask"]');
        await after(() => press(by('sure')!.querySelector('h2, h3, p')!));
        expect([!!by('sure'), open('popover'), holds()], 'a press in it').toEqual([true, true, stack]);
        await after(() => press(by('sure')!.querySelector('.modal-backdrop button')!));
        expect([by('sure'), open('popover'), holds()], 'a press on its backdrop').toEqual([null, true, stack]);
        await after(escape);
        expect([open('popover'), holds()], 'the next Escape').toEqual([false, stack]);
      });

      it(`a confirmation asked from a menu held open in ${where} takes the Escape: the menu and ${where} stay`, async () => {
        const { fixture, holds, open, show, after } = await render(...stack);
        await show('menu');
        pressKey(document.activeElement!, ' ', NAS_KEY.space);
        await settle(fixture);
        expect(document.activeElement?.closest('dialog')).toBe(by('sure'));
        await after(escape);
        expect([by('sure'), open('menu'), holds()]).toEqual([null, true, stack]);
        await after(escape);
        expect([open('menu'), holds()]).toEqual([false, stack]);
      });

      it(`a confirmation asked from a details menu in ${where} takes the Escape and the press: the menu and ${where} stay`, async () => {
        const { inside, holds, open, show, askFrom, after } = await render(...stack);
        await show('details menu');
        const ask = () => askFrom(`[data-testid="${inside().dataset['testid']}"] [data-part="menu-ask"]`);
        await ask();
        await after(escape);
        expect([by('sure'), open('details menu'), holds()], 'Escape').toEqual([null, true, stack]);
        await ask();
        await after(() => press(by('sure')!.querySelector('.modal-backdrop button')!));
        expect([by('sure'), open('details menu'), holds()], 'a press on its backdrop').toEqual([null, true, stack]);
        await after(escape);
        expect([open('details menu'), holds()], 'the next Escape').toEqual([false, stack]);
      });

      it(`a confirmation asked by a tick in ${where} takes the Escape`, async () => {
        const { fixture, holds, show, after } = await render(...stack);
        await show('multi-select');
        pressKey(document.activeElement!, 'Enter', NAS_KEY.enter);
        await settle(fixture);
        expect(document.activeElement?.closest('dialog')).toBe(by('sure'));
        await after(escape);
        expect([by('sure'), holds()]).toEqual([null, stack]);
      });
    }
  }

  it('a dialog that refuses to close keeps the Escape, wherever focus is; what is open in it still closes', async () => {
    const { fixture, host, holds, open, show, after } = await render('dialog', 'upper');
    await show('popover');
    host.busy.set(true);
    await settle(fixture);
    await after(escape);
    expect([open('popover'), holds()]).toEqual([false, ['dialog', 'upper']]);
    for (const at of [document.activeElement!, document.body]) {
      const refused = await after(() => escape(at));
      expect([refused.defaultPrevented, holds()]).toEqual([true, ['dialog', 'upper']]);
    }
    host.busy.set(false);
    await settle(fixture);
    await after(escape);
    expect(holds()).toEqual(['dialog']);
  });

  it('an Escape held down closes one layer', async () => {
    const { holds, open, show, after } = await render('dialog', 'upper');
    await show('popover');
    await after(escape);
    for (let i = 0; i < 3; i++) await after(() => escape(undefined, { repeat: true }));
    expect([open('popover'), holds()]).toEqual([false, ['dialog', 'upper']]);
    await after(escape);
    for (let i = 0; i < 3; i++) await after(() => escape(undefined, { repeat: true }));
    expect(holds()).toEqual(['dialog']);
  });

  it('an Escape that ends a composition closes nothing', async () => {
    const { holds, open, show, after } = await render('beside');
    await show('popover');
    await after(() => escape(undefined, { isComposing: true }));
    await after(() => escape(undefined, { keyCode: 229 }));
    expect([open('popover'), holds()]).toEqual([true, ['beside']]);
  });

  it('an Escape the page has used closes nothing, and one a layer uses is heard unused by nothing on the page', async () => {
    const { holds, open, part, show, after } = await render('beside');
    const unused: string[] = [];
    const stop = new AbortController();
    const onPage = (event: KeyboardEvent) => event.defaultPrevented || unused.push('Escape');
    document.addEventListener('keydown', onPage, { signal: stop.signal });
    window.addEventListener('keydown', onPage, { signal: stop.signal });
    const use = (event: Event) => event.preventDefault();
    for (const layer of ['popover', 'details menu'] as const) {
      await show(layer);
      part('beside-it').focus();
      part('beside-it').addEventListener('keydown', use);
      await after(escape);
      expect([open(layer), holds()], `${layer}: used by the page`).toEqual([true, ['beside']]);
      part('beside-it').removeEventListener('keydown', use);
      await after(escape);
      expect([open(layer), holds()], layer).toEqual([false, ['beside']]);
    }
    await after(escape);
    stop.abort();
    expect([holds(), unused]).toEqual([[], []]);
  });

  it('a press that begins in a layer and ends outside it closes nothing', async () => {
    for (const layer of ['popover', 'details menu'] as const) {
      const { inside, holds, open, part, show, after } = await render('dialog');
      await show(layer);
      const within = layer === 'popover' ? document.querySelector('[data-part="card"]')! : part(layer).querySelector('button')!;
      await after(() => press(within, inside().querySelector('[data-part="words"]')!));
      expect([open(layer), holds()], layer).toEqual([true, ['dialog']]);
      done();
    }
  });

  it('a press on a toast or a tooltip closes nothing', async () => {
    const { inside, fixture, holds, open, show, after } = await render('dialog');
    TestBed.inject(NasToast).info('Saved');
    await settle(fixture);
    for (const layer of ['popover', 'details menu'] as const) {
      await show(layer);
      await after(() => press(document.querySelector('[data-part="toast-message"]')!));
      await after(() =>
        inside()
          .querySelector('[data-part="words"]')!
          .dispatchEvent(new MouseEvent('dblclick', { bubbles: true })),
      );
      await after(() => press(document.querySelector('[role="tooltip"]')!));
      expect([open(layer), holds()], layer).toEqual([true, ['dialog']]);
      await after(() => press(inside().querySelector('[data-part="words"]')!));
      expect(open(layer), `${layer}, a press elsewhere`).toBe(false);
    }
  });

  it('focus a press outside gives to nothing goes back to what opened the layer; focus it gives stays', async () => {
    const { inside, part, trigger, show, after } = await render('dialog');
    for (const layer of ['select', 'multi-select', 'menu', 'popover'] as const) {
      await show(layer);
      await after(() => press(inside().querySelector('[data-part="words"]')!));
      expect(document.activeElement, layer).toBe(trigger(layer));
      await show(layer);
      await after(() => press(part('beside-it')));
      expect(document.activeElement, `${layer}, a press on a button`).toBe(part('beside-it'));
    }
  });

  it('a dialog that closes takes what is open in it along: opened again, nothing is', async () => {
    for (const layer of LAYERS) {
      const { fixture, host, holds, open, show, after } = await render('dialog', 'upper');
      await show(layer);
      by('upper')!.closest('dialog')!.close();
      await settle(fixture);
      expect(holds(), 'closed by the page').toEqual(['dialog']);
      host.shown()[1]!.show();
      await settle(fixture);
      expect(open(layer), layer).toBe(false);
      await after(escape);
      expect(holds(), layer).toEqual(['dialog']);
      done();
    }
  });
});
