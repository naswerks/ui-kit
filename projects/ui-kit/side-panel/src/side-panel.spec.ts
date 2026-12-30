import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasSidePanel, type NasSidePanelPreset } from './side-panel';

@Component({
  imports: [NasSidePanel],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-side-panel
      heading="Invoice 1042"
      testId="invoice"
      storageKey="spec.invoice"
      [style.direction]="dir()"
      [resizable]="resizable()"
      [side]="side()"
      [minWidth]="300"
      [maxWidth]="max()"
      [resizeStep]="40"
      [presets]="presets()"
      (resized)="told.push($event)"
    >
      <p>Lines</p>
    </nas-side-panel>
  `,
})
class Host {
  readonly panel = viewChild.required(NasSidePanel);
  readonly resizable = signal(true);
  readonly side = signal<'start' | 'end'>('end');
  readonly dir = signal<'ltr' | 'rtl'>('ltr');
  readonly max = signal<number | null>(null);
  readonly presets = signal<readonly NasSidePanelPreset[]>([]);
  readonly told: number[] = [];
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

const key = (target: EventTarget, name: string) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
const by = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const labels = () =>
  [...(by('invoice-resize-moves-panel')?.querySelectorAll('[role^="menuitem"]') ?? [])].map((item) => item.textContent?.trim());

/**
 * The screen is 1,200 px wide, so the widest panel is 1,152 px: the screen less the 48 px it keeps beside the panel. The panel is
 * drawn 384 px wide, its `md` width, until it has a width of its own, which the box then says in `--nas-side-panel-width`.
 */
describe('nas-side-panel, resized', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.tagName === 'DIALOG' ? 1200 : 0;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const own = (this as HTMLElement).style?.getPropertyValue('--nas-side-panel-width');
      const width = this.getAttribute('data-part') === 'side-panel' ? parseFloat(own || '384') : 0;
      return { width, height: 0, top: 0, left: 0, right: width, bottom: 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
    });
  });
  afterEach(() => vi.restoreAllMocks());

  const render = async (before?: (host: Host) => void) => {
    const fixture = TestBed.createComponent(Host);
    before?.(fixture.componentInstance);
    await settle(fixture);
    fixture.componentInstance.panel().show();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const box = el.querySelector<HTMLElement>('[data-part="side-panel"]')!;
    const separator = el.querySelector<HTMLElement>('[role="separator"]')!;
    const own = () => box.style.getPropertyValue('--nas-side-panel-width');
    return { fixture, host: fixture.componentInstance, box, separator, own };
  };

  it('without `resizable` the panel is as it always was: no separator, no id and no width of its own on its box', async () => {
    localStorage.setItem('spec.invoice', '500');
    const { box, separator, own } = await render((host) => host.resizable.set(false));
    expect(separator).toBeNull();
    expect([box.id, own(), box.classList.contains('relative')]).toEqual(['', '', false]);
  });

  it('a focusable separator at the inner edge names the panel, with its width and its bounds in pixels', async () => {
    const { box, separator, own } = await render();
    expect(separator.getAttribute('tabindex')).toBe('0');
    expect(separator.getAttribute('aria-orientation')).toBe('vertical');
    expect([box.id.length > 0, separator.getAttribute('aria-controls')]).toEqual([true, box.id]);
    expect([
      separator.getAttribute('aria-valuenow'),
      separator.getAttribute('aria-valuemin'),
      separator.getAttribute('aria-valuemax'),
    ]).toEqual(['384', '300', '1152']);
    expect(separator.getAttribute('aria-label')).toBe('Resize the panel');
    expect(separator.getAttribute('data-testid')).toBe('invoice-resize');
    expect(separator.classList.contains('start-0'), 'a panel at the end edge has its inner edge at its start').toBe(true);
    expect(box.lastElementChild, 'after the content, so it is the last Tab stop').toBe(separator);
    expect(own(), 'nobody resized it: the width is still the host’s').toBe('');
  });

  it('the arrows move the edge the way they point, by the step; Home and End go to the least and the most; each settles, is kept and told', async () => {
    const { fixture, host, separator, own } = await render();
    key(separator, 'ArrowLeft');
    await settle(fixture);
    expect([own(), separator.getAttribute('aria-valuenow')], 'at the end edge, toward the left is wider').toEqual(['424px', '424']);
    key(separator, 'ArrowRight');
    key(separator, 'ArrowRight');
    await settle(fixture);
    expect(own(), 'two steps before the page draws again are two steps').toBe('344px');
    key(separator, 'ArrowRight');
    key(separator, 'ArrowRight');
    await settle(fixture);
    expect(own(), 'never under the least width').toBe('300px');
    key(separator, 'End');
    await settle(fixture);
    expect(own()).toBe('1152px');
    key(separator, 'Home');
    await settle(fixture);
    expect(host.told).toEqual([424, 384, 344, 304, 300, 1152, 300]);
    expect(localStorage.getItem('spec.invoice')).toBe('300');
  });

  it('at the start edge, and right to left, the panel is on the other side and the arrows trade', async () => {
    const start = await render((host) => host.side.set('start'));
    expect(start.separator.classList.contains('end-0')).toBe(true);
    key(start.separator, 'ArrowRight');
    await settle(start.fixture);
    expect(start.own(), 'at the start edge, toward the right is wider').toBe('424px');
    localStorage.clear();
    const mirrored = await render((host) => host.dir.set('rtl'));
    key(mirrored.separator, 'ArrowRight');
    await settle(mirrored.fixture);
    expect(mirrored.own(), 'right to left, the end edge is at the left').toBe('424px');
  });

  it('a kept width is read back when the panel opens, within the least and the most; one that is no width is ignored', async () => {
    localStorage.setItem('spec.invoice', '640');
    expect((await render()).own()).toBe('640px');
    localStorage.setItem('spec.invoice', '120');
    expect((await render()).own(), 'under the least width').toBe('300px');
    localStorage.setItem('spec.invoice', '640');
    expect((await render((host) => host.max.set(500))).own(), "over the host's most width").toBe('500px');
    for (const kept of ['wide', '0', '-40']) {
      localStorage.setItem('spec.invoice', kept);
      expect((await render()).own(), kept).toBe('');
    }
  });

  it('the most width is the host’s, and never more than the screen has room for', async () => {
    const capped = await render((host) => host.max.set(700));
    expect(capped.separator.getAttribute('aria-valuemax')).toBe('700');
    const past = await render((host) => host.max.set(5000));
    expect(past.separator.getAttribute('aria-valuemax')).toBe('1152');
  });

  it('a drag moves the edge by the pointer, within the least and the most, and settles on release', async () => {
    const { fixture, host, separator, own } = await render();
    const pointer = (type: string, x: number) =>
      separator.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, button: 0 }), { pointerId: 1 }));
    pointer('pointerdown', 800);
    pointer('pointermove', 700);
    await settle(fixture);
    expect([own(), separator.getAttribute('aria-valuenow')], '100 px toward the page').toEqual(['484px', '484']);
    expect(host.told, 'nothing is told while the pointer is down').toEqual([]);
    pointer('pointermove', 1100);
    await settle(fixture);
    expect(own(), 'never under the least width').toBe('300px');
    pointer('pointerup', 1100);
    await settle(fixture);
    expect([host.told, localStorage.getItem('spec.invoice')]).toEqual([[300], '300']);
  });

  it('a click on the separator, with no drag, opens a menu of one step each way; a step settles, and the menu stays open for the next', async () => {
    const { fixture, host, separator, own } = await render();
    separator.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 800, clientY: 40 }));
    await settle(fixture);
    const menu = by('invoice-resize-moves-panel')!;
    expect([menu.getAttribute('role'), menu.getAttribute('aria-label')]).toEqual(['menu', 'Resize the panel']);
    expect(labels()).toEqual(['Narrower', 'Wider']);
    by('invoice-resize-moves-option-wider')!.click();
    await settle(fixture);
    by('invoice-resize-moves-option-wider')!.click();
    await settle(fixture);
    expect([own(), host.told]).toEqual(['464px', [424, 464]]);
    expect(by('invoice-resize-moves-panel'), 'still open').not.toBeNull();
    key(document.activeElement!, 'Escape');
    await settle(fixture);
    expect(by('invoice-resize-moves-panel')).toBeNull();
    expect(document.activeElement).toBe(separator);
  });

  it("the host's presets come first by name, the one that is the width ticked; a pick settles on it and closes the menu", async () => {
    const { fixture, host, separator, own } = await render((each) =>
      each.presets.set([
        { label: 'Narrow', width: 320 },
        { label: 'Standard', width: 384 },
        { label: 'Wide', width: 720 },
      ]),
    );
    separator.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 800, clientY: 40 }));
    await settle(fixture);
    expect(labels()).toEqual(['Narrow', 'Standard', 'Wide', 'Narrower', 'Wider']);
    expect([0, 1, 2].map((index) => by(`invoice-resize-moves-option-preset-${index}`)?.getAttribute('aria-checked'))).toEqual([
      'false',
      'true',
      'false',
    ]);
    by('invoice-resize-moves-option-preset-2')!.click();
    await settle(fixture);
    expect([own(), host.told]).toEqual(['720px', [720]]);
    expect(by('invoice-resize-moves-panel')).toBeNull();
    expect(document.activeElement).toBe(separator);
  });

  it('Enter and Space open the menu at the separator, so a width by name is picked from the keyboard too', async () => {
    const { fixture, host, separator, own } = await render((each) => each.presets.set([{ label: 'Wide', width: 720 }]));
    for (const name of ['Enter', ' ']) {
      const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
      separator.dispatchEvent(event);
      await settle(fixture);
      expect([event.defaultPrevented, labels()], JSON.stringify(name)).toEqual([true, ['Wide', 'Narrower', 'Wider']]);
      key(document.activeElement!, 'Escape');
      await settle(fixture);
    }
    key(separator, 'Enter');
    await settle(fixture);
    by('invoice-resize-moves-option-preset-0')!.click();
    await settle(fixture);
    expect([own(), host.told]).toEqual(['720px', [720]]);
  });

  it('at the least width the step under it is off', async () => {
    const { fixture, separator } = await render();
    key(separator, 'Home');
    await settle(fixture);
    separator.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 800, clientY: 40 }));
    await settle(fixture);
    expect(['narrower', 'wider'].map((id) => by(`invoice-resize-moves-option-${id}`)?.getAttribute('aria-disabled') === 'true')).toEqual([
      true,
      false,
    ]);
  });

  it('the click that ends a drag opens no menu, and a press let go where it went down settles nothing', async () => {
    const { fixture, host, separator } = await render();
    const pointer = (type: string, x: number) =>
      separator.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, button: 0 }), { pointerId: 1 }));
    pointer('pointerdown', 800);
    pointer('pointermove', 700);
    pointer('pointerup', 700);
    separator.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 700, clientY: 40 }));
    await settle(fixture);
    expect(by('invoice-resize-moves-panel'), 'after a drag').toBeNull();
    host.told.length = 0;
    pointer('pointerdown', 700);
    pointer('pointermove', 701);
    pointer('pointerup', 701);
    await settle(fixture);
    expect(host.told, 'a press with no drag').toEqual([]);
  });

  it('closing the panel takes its menu away', async () => {
    const { fixture, host, separator } = await render();
    separator.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 800, clientY: 40 }));
    await settle(fixture);
    expect(by('invoice-resize-moves-panel')).not.toBeNull();
    host.panel().close();
    await settle(fixture);
    expect(by('invoice-resize-moves-panel')).toBeNull();
  });
});
