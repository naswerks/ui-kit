import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasTabs, type NasTab } from '@naswerks/ui-kit/tabs';
import { NasReorderTabs, type NasTabMoved } from './reorder-tabs';

@Component({
  imports: [NasTabs, NasReorderTabs],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<nas-tabs nasReorderTabs label="Open documents" testId="docs" [tabs]="tabs()" [(active)]="open" (moved)="onMoved($event)" />`,
})
class Host {
  readonly tabs = signal<readonly NasTab[]>([
    { id: 'budget', label: 'Budget' },
    { id: 'roadmap', label: 'Roadmap' },
    { id: 'pricing', label: 'Pricing' },
  ]);
  readonly open = signal<string | null>('budget');
  readonly moved: NasTabMoved[] = [];

  onMoved(move: NasTabMoved): void {
    this.moved.push(move);
    const next = [...this.tabs()];
    const [tab] = next.splice(move.from, 1);
    next.splice(move.to, 0, tab!);
    this.tabs.set(next);
  }
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 2; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

const move = (target: EventTarget, name: string) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, altKey: true, shiftKey: true, bubbles: true, cancelable: true }));
const by = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const off = (id: string) => by(`docs-moves-option-${id}`)?.getAttribute('aria-disabled') === 'true';
/** A finger on a tab, as a pointer event says it. */
const finger = (target: HTMLElement, type: string, clientX: number) =>
  target.dispatchEvent(
    Object.assign(new MouseEvent(type, { bubbles: true, clientX, clientY: 10 }), { pointerType: 'touch', pointerId: 1 }),
  );

describe('nas-tabs[nasReorderTabs]', () => {
  const render = async () => {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const tab = (id: string) => el.querySelector<HTMLElement>(`[data-part="tab"][data-tab="${id}"]`)!;
    const said = () => el.querySelector('[data-part="reorder-tabs-said"]');
    return { fixture, host: fixture.componentInstance, el, tab, said, done: () => fixture.nativeElement.remove() };
  };

  it('a status is on the page before anything is said, so its first words are heard', async () => {
    const { said, done } = await render();
    expect(said()?.getAttribute('role')).toBe('status');
    expect(said()?.textContent).toBe('');
    done();
  });

  it('every tab is described by how to move it, and a moved tab still is', async () => {
    const { fixture, el, tab, done } = await render();
    const described = () =>
      [...el.querySelectorAll('[data-part="tab"]')].map((t) => el.querySelector(`#${t.getAttribute('aria-describedby')}`)?.textContent);
    expect(described()).toEqual(Array(3).fill('Alt+Shift+Left or Right moves the tab.'));
    tab('budget').focus();
    move(tab('budget'), 'ArrowRight');
    await settle(fixture);
    expect(described()).toEqual(Array(3).fill('Alt+Shift+Left or Right moves the tab.'));
    expect(el.querySelectorAll('p.sr-only').length, 'one copy of the instructions').toBe(1);
    done();
  });

  it('Alt with Shift and the arrow toward the line end moves the focused tab one place; its new place is said; focus stays on it', async () => {
    const { fixture, host, el, tab, said, done } = await render();
    tab('budget').focus();
    move(tab('budget'), 'ArrowRight');
    await settle(fixture);
    expect(host.moved).toEqual([{ id: 'budget', from: 0, to: 1 }]);
    expect([...el.querySelectorAll('[data-part="tab"]')].map((t) => t.getAttribute('data-tab'))).toEqual(['roadmap', 'budget', 'pricing']);
    expect(said()?.textContent).toBe('Budget moved to 2 of 3');
    expect(document.activeElement).toBe(tab('budget'));
    done();
  });

  it('right to left, the arrow toward the line end is the left one; past the ends nothing moves', async () => {
    const { fixture, host, el, tab, done } = await render();
    el.querySelector<HTMLElement>('nas-tabs')!.style.direction = 'rtl';
    tab('budget').focus();
    move(tab('budget'), 'ArrowRight');
    await settle(fixture);
    expect(host.moved, 'toward the start from the first tab').toEqual([]);
    move(tab('budget'), 'ArrowLeft');
    await settle(fixture);
    expect(host.moved).toEqual([{ id: 'budget', from: 0, to: 1 }]);
    done();
  });

  /** A finger that goes down on a tab, rests, then moves along the row; answers whether the page's own scroll was taken from it. */
  const swipe = (target: HTMLElement, restMs: number): boolean => {
    const at = (type: string, clientX: number) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      const touch = { identifier: 1, target, clientX, clientY: 10, pageX: clientX, pageY: 10, screenX: clientX, screenY: 10, radiusX: 5 };
      const held = type === 'touchend' ? [] : [touch];
      Object.assign(event, { touches: held, targetTouches: held, changedTouches: [touch] });
      target.dispatchEvent(event);
      return event.defaultPrevented;
    };
    at('touchstart', 10);
    vi.advanceTimersByTime(restMs);
    const taken = at('touchmove', 60);
    at('touchend', 60);
    return taken;
  };

  it('a swipe that starts on a tab is the page’s, to scroll with; a finger that rests on it first drags it', async () => {
    const { tab, done } = await render();
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      expect(swipe(tab('budget'), 0), 'a swipe').toBe(false);
      expect(swipe(tab('budget'), 300), 'a rest, then a move').toBe(true);
    } finally {
      vi.useRealTimers();
      done();
    }
  });

  it('a right-click on a tab opens a menu of its moves; a pick moves the tab as the keys do, and focus stays on it', async () => {
    const { fixture, host, tab, said, done } = await render();
    tab('budget').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 30, clientY: 20 }));
    await vi.dynamicImportSettled();
    await settle(fixture);
    const menu = by('docs-moves-panel')!;
    expect([menu.getAttribute('role'), menu.getAttribute('aria-label')]).toEqual(['menu', 'Move Budget']);
    expect(['left', 'right', 'start', 'end'].map(off), 'the first tab goes neither left nor to the start').toEqual([
      true,
      false,
      true,
      false,
    ]);
    by('docs-moves-option-end')!.click();
    await settle(fixture);
    expect(host.moved).toEqual([{ id: 'budget', from: 0, to: 2 }]);
    expect(said()?.textContent).toBe('Budget moved to 3 of 3');
    expect(by('docs-moves-panel'), 'the menu closed').toBeNull();
    expect(document.activeElement).toBe(tab('budget'));
    done();
  });

  it('Shift+F10 opens the menu from the keyboard; right to left, Move left goes toward the line end', async () => {
    const { fixture, host, el, tab, done } = await render();
    el.querySelector<HTMLElement>('nas-tabs')!.style.direction = 'rtl';
    tab('budget').focus();
    tab('budget').dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true }));
    await vi.dynamicImportSettled();
    await settle(fixture);
    expect(['left', 'right', 'start', 'end'].map(off)).toEqual([false, true, true, false]);
    by('docs-moves-option-left')!.click();
    await settle(fixture);
    expect(host.moved).toEqual([{ id: 'budget', from: 0, to: 1 }]);
    done();
  });

  it('a finger that rests on a tab opens the menu; one that moves away first opens none', async () => {
    const { fixture, tab, done } = await render();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      finger(tab('budget'), 'pointerdown', 10);
      finger(tab('budget'), 'pointermove', 40);
      vi.advanceTimersByTime(600);
    } finally {
      vi.useRealTimers();
    }
    await vi.dynamicImportSettled();
    await settle(fixture);
    expect(by('docs-moves-panel'), 'a swipe').toBeNull();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      finger(tab('budget'), 'pointerdown', 10);
      vi.advanceTimersByTime(600);
    } finally {
      vi.useRealTimers();
    }
    await vi.dynamicImportSettled();
    await settle(fixture);
    expect(by('docs-moves-panel'), 'a rest').not.toBeNull();
    done();
  });

  it('a mouse that stays down on a tab opens no menu', async () => {
    const { fixture, tab, done } = await render();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      tab('budget').dispatchEvent(
        Object.assign(new MouseEvent('pointerdown', { bubbles: true, clientX: 10 }), { pointerType: 'mouse', pointerId: 1 }),
      );
      vi.advanceTimersByTime(600);
    } finally {
      vi.useRealTimers();
    }
    await vi.dynamicImportSettled();
    await settle(fixture);
    expect(by('docs-moves-panel')).toBeNull();
    done();
  });

  it('the arrows alone still move focus along the tabs, as the tab pattern does', async () => {
    const { fixture, host, tab, done } = await render();
    tab('budget').focus();
    tab('budget').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    await settle(fixture);
    expect(document.activeElement).toBe(tab('roadmap'));
    expect(host.moved).toEqual([]);
    done();
  });
});
