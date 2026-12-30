import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasSplitter, type NasSplitterPreset } from './splitter';

@Component({
  imports: [NasSplitter],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-splitter
      [style.direction]="dir()"
      testId="panes"
      storageKey="spec.panes"
      [minStart]="100"
      [minEnd]="200"
      [step]="5"
      [presets]="presets()"
      [collapsed]="collapsed()"
      [(size)]="size"
      (resized)="told.push($event)"
    >
      <section split-start>Start</section>
      <section split-end>End</section>
    </nas-splitter>
  `,
})
class Host {
  readonly size = signal(50);
  readonly dir = signal<'ltr' | 'rtl'>('ltr');
  readonly told: number[] = [];
  readonly presets = signal<readonly NasSplitterPreset[]>([]);
  readonly collapsed = signal<'start' | 'end' | null>(null);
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
const labels = () => [...(by('panes-moves-panel')?.querySelectorAll('[role^="menuitem"]') ?? [])].map((item) => item.textContent?.trim());

/**
 * The box is 1,000 px wide inside its border, and each pane gives half the 8 px separator: the start pane's least 100 px is 10.4 %,
 * the end pane's least 200 px leaves at most 79.6 %.
 */
describe('nas-splitter', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.tagName === 'NAS-SPLITTER' ? 1000 : 0;
    });
  });
  afterEach(() => vi.restoreAllMocks());

  const render = async () => {
    const fixture = TestBed.createComponent(Host);
    await settle(fixture);
    const separator = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[role="separator"]')!;
    return { fixture, host: fixture.componentInstance, separator };
  };

  it('a focusable separator naming the start pane, its place and its bounds in percent', async () => {
    const { fixture, separator } = await render();
    const start = (fixture.nativeElement as HTMLElement).querySelector('[data-part="split-start"]')!;
    expect(separator.getAttribute('tabindex')).toBe('0');
    expect(separator.getAttribute('aria-orientation'), 'panes side by side: the separator stands upright').toBe('vertical');
    expect(separator.getAttribute('aria-controls')).toBe(start.id);
    expect([
      separator.getAttribute('aria-valuenow'),
      separator.getAttribute('aria-valuemin'),
      separator.getAttribute('aria-valuemax'),
    ]).toEqual(['50', '10', '80']);
    expect(separator.getAttribute('aria-label')).toBe('Resize the panes');
  });

  it('the arrows move it by the step; Home and End go to the least sizes; each settles, is kept and told', async () => {
    const { fixture, host, separator } = await render();
    key(separator, 'ArrowRight');
    await settle(fixture);
    expect(host.size()).toBe(55);
    key(separator, 'ArrowLeft');
    key(separator, 'ArrowLeft');
    await settle(fixture);
    expect(host.size()).toBe(45);
    key(separator, 'End');
    await settle(fixture);
    expect(separator.getAttribute('aria-valuenow')).toBe('80');
    key(separator, 'Home');
    await settle(fixture);
    expect(separator.getAttribute('aria-valuenow')).toBe('10');
    expect(host.told).toEqual([55, 50, 45, 79.6, 10.4]);
    expect(localStorage.getItem('spec.panes')).toBe('10.4');
  });

  it('right to left, the arrow toward the line end grows the start pane, which sits at the right', async () => {
    const { fixture, host, separator } = await render();
    host.dir.set('rtl');
    await settle(fixture);
    key(separator, 'ArrowLeft');
    await settle(fixture);
    expect(host.size()).toBe(55);
  });

  it('a kept share is read back, clamped to the least sizes; a share that is no number is ignored', async () => {
    localStorage.setItem('spec.panes', '5');
    const { separator } = await render();
    expect(separator.getAttribute('aria-valuenow'), '5 % would leave the start pane under 100 px').toBe('10');
    localStorage.setItem('spec.panes', 'wide');
    const again = await render();
    expect(again.separator.getAttribute('aria-valuenow')).toBe('50');
  });

  it('a drag moves it by the pointer, within the least sizes, and settles on release', async () => {
    const { fixture, host, separator } = await render();
    const pointer = (type: string, x: number) =>
      separator.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, button: 0 }), { pointerId: 1 }));
    pointer('pointerdown', 500);
    pointer('pointermove', 600);
    await settle(fixture);
    expect(separator.getAttribute('aria-valuenow'), '100 px of 1,000').toBe('60');
    pointer('pointermove', 1000);
    await settle(fixture);
    expect(separator.getAttribute('aria-valuenow'), 'never past the end pane least size').toBe('80');
    pointer('pointerup', 1000);
    await settle(fixture);
    expect(host.told).toEqual([79.6]);
  });

  it('a click on the separator, with no drag, opens a menu of one step each way; a step settles, and the menu stays open for the next', async () => {
    const { fixture, host, separator } = await render();
    separator.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 500, clientY: 40 }));
    await settle(fixture);
    const menu = by('panes-moves-panel')!;
    expect([menu.getAttribute('role'), menu.getAttribute('aria-label')]).toEqual(['menu', 'Resize the panes']);
    expect(labels()).toEqual(['Move left', 'Move right']);
    by('panes-moves-option-on')!.click();
    await settle(fixture);
    by('panes-moves-option-on')!.click();
    await settle(fixture);
    expect([separator.getAttribute('aria-valuenow'), host.told]).toEqual(['60', [55, 60]]);
    expect(by('panes-moves-panel'), 'still open').not.toBeNull();
    key(document.activeElement!, 'Escape');
    await settle(fixture);
    expect(by('panes-moves-panel')).toBeNull();
    expect(document.activeElement).toBe(separator);
  });

  it("the host's presets come first by name, the one that is the size ticked; a pick settles on it and closes the menu", async () => {
    const { fixture, host, separator } = await render();
    host.presets.set([
      { label: 'Narrow', size: 25 },
      { label: 'Standard', size: 50 },
      { label: 'Wide', size: 70 },
    ]);
    await settle(fixture);
    separator.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 500, clientY: 40 }));
    await settle(fixture);
    expect(labels()).toEqual(['Narrow', 'Standard', 'Wide', 'Move left', 'Move right']);
    expect([0, 1, 2].map((index) => by(`panes-moves-option-preset-${index}`)?.getAttribute('aria-checked'))).toEqual([
      'false',
      'true',
      'false',
    ]);
    by('panes-moves-option-preset-2')!.click();
    await settle(fixture);
    expect([separator.getAttribute('aria-valuenow'), host.told]).toEqual(['70', [70]]);
    expect(by('panes-moves-panel')).toBeNull();
    expect(document.activeElement).toBe(separator);
  });

  it('Enter and Space open the menu at the separator, so a size by name is picked from the keyboard too', async () => {
    const { fixture, host, separator } = await render();
    host.presets.set([{ label: 'Wide', size: 70 }]);
    await settle(fixture);
    for (const name of ['Enter', ' ']) {
      const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
      separator.dispatchEvent(event);
      await settle(fixture);
      expect([event.defaultPrevented, labels()], JSON.stringify(name)).toEqual([true, ['Wide', 'Move left', 'Move right']]);
      key(document.activeElement!, 'Escape');
      await settle(fixture);
    }
    key(separator, 'Enter');
    await settle(fixture);
    by('panes-moves-option-preset-0')!.click();
    await settle(fixture);
    expect([separator.getAttribute('aria-valuenow'), host.told]).toEqual(['70', [70]]);
  });

  it('at a least size the step past it is off; right to left the two steps trade their words', async () => {
    const { fixture, host, separator } = await render();
    host.dir.set('rtl');
    key(separator, 'Home');
    await settle(fixture);
    separator.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 500, clientY: 40 }));
    await settle(fixture);
    expect(labels()).toEqual(['Move right', 'Move left']);
    expect(['back', 'on'].map((id) => by(`panes-moves-option-${id}`)?.getAttribute('aria-disabled') === 'true')).toEqual([true, false]);
  });

  it('the click that ends a drag opens no menu, and a press let go where it went down settles nothing', async () => {
    const { fixture, host, separator } = await render();
    const pointer = (type: string, x: number) =>
      separator.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, button: 0 }), { pointerId: 1 }));
    pointer('pointerdown', 500);
    pointer('pointermove', 600);
    pointer('pointerup', 600);
    separator.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 600, clientY: 40 }));
    await settle(fixture);
    expect(by('panes-moves-panel'), 'after a drag').toBeNull();
    host.told.length = 0;
    pointer('pointerdown', 600);
    pointer('pointermove', 601);
    pointer('pointerup', 601);
    await settle(fixture);
    expect(host.told, 'a press with no drag').toEqual([]);
  });

  it('collapsed, one pane and the separator are not drawn and the other has the whole box; shown again, the size is as it was', async () => {
    const { fixture, host, separator } = await render();
    const box = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('nas-splitter')!;
    const hidden = (part: string) => box.querySelector(`[data-part="${part}"]`)!.classList.contains('hidden');
    host.size.set(30);
    host.collapsed.set('end');
    await settle(fixture);
    expect([hidden('split-start'), hidden('splitter'), hidden('split-end')]).toEqual([false, true, true]);
    expect(box.style.gridTemplateColumns, 'one track').toMatch(/^minmax\(0(px)?, 1fr\)$/);
    expect(box.querySelector('[split-end]'), 'what the hidden pane holds stays in the page').not.toBeNull();
    host.collapsed.set('start');
    await settle(fixture);
    expect([hidden('split-start'), hidden('splitter'), hidden('split-end')]).toEqual([true, true, false]);
    host.collapsed.set(null);
    await settle(fixture);
    expect([hidden('split-start'), hidden('splitter'), hidden('split-end')]).toEqual([false, false, false]);
    expect(separator.getAttribute('aria-valuenow')).toBe('30');
  });
});
