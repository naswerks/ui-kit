import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasReorderItem, NasReorderList, type NasReordered } from './reorder-list';

@Component({
  imports: [NasReorderList, NasReorderItem],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-reorder-list label="Columns" testId="columns" [disabled]="off()" [(items)]="columns" (moved)="moved.push($event)">
      <ng-template nasReorderItem let-column let-index="index"
        ><span data-row>{{ index + 1 }}. {{ column }}</span></ng-template
      >
    </nas-reorder-list>
  `,
})
class Host {
  readonly columns = signal<readonly string[]>(['Name', 'Team', 'Start', 'Pay', 'Notes']);
  readonly moved: NasReordered<string>[] = [];
  readonly off = signal(false);
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 2; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

const key = (target: EventTarget, name: string) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
const by = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

describe('nas-reorder-list', () => {
  const render = async () => {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const handle = (k: string) => el.querySelector<HTMLButtonElement>(`[data-testid="columns-handle-${k}"]`)!;
    const said = () => el.querySelector('[data-part="reorder-said"]')?.textContent?.trim();
    return { fixture, host: fixture.componentInstance, el, handle, said, done: () => fixture.nativeElement.remove() };
  };

  it("a named list; each item's handle is a button named for its item and described by how to move it; the host's template draws it", async () => {
    const { el, handle, done } = await render();
    expect(el.querySelector('ul')!.getAttribute('aria-label')).toBe('Columns');
    const team = handle('Team');
    expect(team.getAttribute('aria-label')).toBe('Move Team');
    expect(el.querySelector(`#${team.getAttribute('aria-describedby')}`)?.textContent).toContain('Space or Enter picks the item up');
    expect([...el.querySelectorAll('[data-row]')].map((r) => r.textContent?.trim())[1]).toBe('2. Team');
    done();
  });

  it('by keyboard: Space picks up, the arrows move with each place said, Space drops; moved says what went where', async () => {
    const { fixture, host, handle, said, done } = await render();
    handle('Team').focus();
    key(handle('Team'), ' ');
    await settle(fixture);
    expect(said()).toBe('Team picked up, position 2 of 5');
    expect(handle('Team').getAttribute('aria-pressed')).toBe('true');
    key(handle('Team'), 'ArrowDown');
    await settle(fixture);
    expect(said()).toBe('Position 3 of 5');
    key(handle('Team'), 'ArrowDown');
    await settle(fixture);
    expect(host.columns()).toEqual(['Name', 'Start', 'Pay', 'Team', 'Notes']);
    expect(document.activeElement, 'focus stays on the moving item').toBe(handle('Team'));
    key(handle('Team'), ' ');
    await settle(fixture);
    expect(said()).toBe('Team dropped, position 4 of 5');
    expect(host.moved).toEqual([{ item: 'Team', from: 1, to: 3 }]);
    done();
  });

  it('a click on a handle opens a menu of the moves the item can make; a pick moves it, says so, and focus goes with the item', async () => {
    const { fixture, host, handle, said, done } = await render();
    handle('Team').click();
    await vi.dynamicImportSettled();
    await settle(fixture);
    const menu = by('columns-moves-panel')!;
    expect([menu.getAttribute('role'), menu.getAttribute('aria-label')]).toEqual(['menu', 'Move Team']);
    expect(['up', 'down', 'top', 'bottom'].map((move) => by(`columns-moves-option-${move}`)?.textContent?.trim())).toEqual([
      'Move up',
      'Move down',
      'Move to top',
      'Move to bottom',
    ]);
    by('columns-moves-option-bottom')!.click();
    await settle(fixture);
    expect(host.columns()).toEqual(['Name', 'Start', 'Pay', 'Notes', 'Team']);
    expect(said()).toBe('Team dropped, position 5 of 5');
    expect(host.moved).toEqual([{ item: 'Team', from: 1, to: 4 }]);
    expect(by('columns-moves-panel'), 'the menu closed').toBeNull();
    expect(document.activeElement, 'focus is on the moved item').toBe(handle('Team'));
    done();
  });

  it('the first item cannot move up and the last cannot move down; Escape closes the menu and focus stays on the handle', async () => {
    const { fixture, host, handle, done } = await render();
    const off = (move: string) => by(`columns-moves-option-${move}`)?.getAttribute('aria-disabled') === 'true';
    handle('Name').click();
    await vi.dynamicImportSettled();
    await settle(fixture);
    expect(['up', 'down', 'top', 'bottom'].map(off), 'the first item').toEqual([true, false, true, false]);
    key(document.activeElement!, 'Escape');
    await settle(fixture);
    expect(by('columns-moves-panel')).toBeNull();
    expect(document.activeElement).toBe(handle('Name'));
    handle('Notes').click();
    await settle(fixture);
    expect(['up', 'down', 'top', 'bottom'].map(off), 'the last item').toEqual([false, true, false, true]);
    key(document.activeElement!, 'Escape');
    await settle(fixture);
    expect(host.moved, 'nothing moved').toEqual([]);
    done();
  });

  it("Space is the keyboard's: let go, it clicks nothing, so a pick-up opens no menu", async () => {
    const { fixture, handle, done } = await render();
    handle('Team').focus();
    key(handle('Team'), ' ');
    const up = new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true });
    handle('Team').dispatchEvent(up);
    await settle(fixture);
    expect(up.defaultPrevented).toBe(true);
    expect(handle('Team').getAttribute('aria-pressed')).toBe('true');
    expect(by('columns-moves-panel')).toBeNull();
    done();
  });

  it('a list that is off opens no menu', async () => {
    const { fixture, host, handle, done } = await render();
    host.off.set(true);
    await settle(fixture);
    handle('Team').click();
    await vi.dynamicImportSettled();
    await settle(fixture);
    expect(by('columns-moves-panel')).toBeNull();
    done();
  });

  it('Escape puts a picked-up item back where it was, and says so', async () => {
    const { fixture, host, handle, said, done } = await render();
    handle('Name').focus();
    key(handle('Name'), 'Enter');
    key(handle('Name'), 'ArrowDown');
    await settle(fixture);
    key(handle('Name'), 'Escape');
    await settle(fixture);
    expect(host.columns()[0]).toBe('Name');
    expect(said()).toBe('Name put back, position 1 of 5');
    expect(host.moved).toEqual([]);
    done();
  });

  it('the arrows move nothing until an item is picked up', async () => {
    const { fixture, host, handle, done } = await render();
    handle('Pay').focus();
    key(handle('Pay'), 'ArrowUp');
    await settle(fixture);
    expect(host.columns()).toEqual(['Name', 'Team', 'Start', 'Pay', 'Notes']);
    done();
  });
});
