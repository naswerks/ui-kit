import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasSplitter } from './splitter';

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
});
