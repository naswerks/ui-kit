import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { confirmLeave, injectLeaveGuard, type NasLeavePage } from './leave-guard';

@Component({ changeDetection: ChangeDetectionStrategy.Eager, template: `<p>An editor</p>` })
class Editor implements NasLeavePage {
  readonly dirty = signal(false);
  readonly leaveGuard = injectLeaveGuard(() => this.dirty());
}

/** A reactive form's editor: `dirty` is a control's property, which no signal carries. `ngModel` keeps the same control. */
@Component({ changeDetection: ChangeDetectionStrategy.Eager, template: `<p>A reactive editor</p>` })
class ReactiveEditor implements NasLeavePage {
  readonly name = new FormControl('');
  readonly leaveGuard = injectLeaveGuard(() => this.name.dirty);
}

/** An editor that keeps its state in a plain field. */
@Component({ changeDetection: ChangeDetectionStrategy.Eager, template: `<p>A plain editor</p>` })
class PlainEditor implements NasLeavePage {
  edited = false;
  readonly leaveGuard = injectLeaveGuard(() => this.edited);
}

/** An editor whose question has a test id of its own, and one whose has none. */
@Component({ changeDetection: ChangeDetectionStrategy.Eager, template: `<p>Two guards</p>` })
class NamedEditor implements NasLeavePage {
  readonly leaveGuard = injectLeaveGuard(() => true, { testId: 'invoice-leave' });
  readonly unnamed = injectLeaveGuard(() => true, { testId: null });
}

async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise((done) => setTimeout(done, 0));
}

/** The browser's unload: a cancellable event, as the browser sends it. */
function unload(): Event {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event;
}

const ask = (page: NasLeavePage) =>
  TestBed.runInInjectionContext(() =>
    confirmLeave(page, new ActivatedRouteSnapshot(), {} as RouterStateSnapshot, {} as RouterStateSnapshot),
  );

/** THE LEAVE GUARD: one `unsaved`, read by the browser's unload and by the route's move, through the kit's dialog. */
describe('injectLeaveGuard and confirmLeave', () => {
  const by = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

  it("the browser's unload is held while the page holds what it has not saved, and only then", async () => {
    const fixture = TestBed.createComponent(Editor);
    await settle(fixture);
    expect(unload().defaultPrevented, 'saved: the page goes').toBe(false);
    fixture.componentInstance.dirty.set(true);
    expect(unload().defaultPrevented, 'unsaved: the browser asks in its own words').toBe(true);
    fixture.destroy();
    expect(unload().defaultPrevented, 'the page gone: its guard is let go').toBe(false);
  });

  it("the route's move asks in the kit's dialog while unsaved: Leave goes, Cancel stays", async () => {
    const fixture = TestBed.createComponent(Editor);
    await settle(fixture);
    expect(await ask(fixture.componentInstance), 'saved: no question').toBe(true);
    expect(by('leave'), 'and no dialog').toBeNull();
    fixture.componentInstance.dirty.set(true);
    const leaving = ask(fixture.componentInstance) as Promise<boolean>;
    await settle(fixture);
    expect(by('leave-title')?.textContent?.trim(), "the kit's dialog asks").toBe('Leave without saving?');
    by('leave-cancel')!.click();
    expect(await leaving).toBe(false);
    const again = ask(fixture.componentInstance) as Promise<boolean>;
    await settle(fixture);
    by('leave-confirm')!.click();
    expect(await again).toBe(true);
    fixture.destroy();
  });

  it("a reactive form's dirty, which no signal carries, holds the browser's unload and asks on a move once the person edits", async () => {
    const fixture = TestBed.createComponent(ReactiveEditor);
    await settle(fixture);
    expect(unload().defaultPrevented, 'untouched: the page goes').toBe(false);
    expect(await ask(fixture.componentInstance), 'untouched: no question').toBe(true);
    fixture.componentInstance.name.setValue('Quarterly report');
    fixture.componentInstance.name.markAsDirty();
    expect(unload().defaultPrevented, 'edited: the browser asks in its own words').toBe(true);
    const leaving = ask(fixture.componentInstance) as Promise<boolean>;
    await settle(fixture);
    expect(by('leave-title')?.textContent?.trim(), "edited: the kit's dialog asks").toBe('Leave without saving?');
    by('leave-cancel')!.click();
    expect(await leaving).toBe(false);
    fixture.destroy();
  });

  it('a plain field is read at the moment the guard asks, before and after an edit', async () => {
    const fixture = TestBed.createComponent(PlainEditor);
    await settle(fixture);
    expect(unload().defaultPrevented, 'untouched: the page goes').toBe(false);
    fixture.componentInstance.edited = true;
    expect(unload().defaultPrevented, 'edited: the browser asks').toBe(true);
    const leaving = ask(fixture.componentInstance) as Promise<boolean>;
    await settle(fixture);
    by('leave-confirm')!.click();
    expect(await leaving).toBe(true);
    fixture.componentInstance.edited = false;
    expect(unload().defaultPrevented, 'saved again: the page goes').toBe(false);
    fixture.destroy();
  });

  it('a page with no guard is let go', () => {
    expect(
      TestBed.runInInjectionContext(() =>
        confirmLeave({} as NasLeavePage, new ActivatedRouteSnapshot(), {} as RouterStateSnapshot, {} as RouterStateSnapshot),
      ),
    ).toBe(true);
  });

  it("the question's pieces carry the guard's own test id, or none for a null", async () => {
    const fixture = TestBed.createComponent(NamedEditor);
    await settle(fixture);
    const asked = ask(fixture.componentInstance);
    await settle(fixture);
    expect(by('leave-title')).toBeNull();
    by('invoice-leave-cancel')!.click();
    expect(await asked).toBe(false);
    const again = fixture.componentInstance.unnamed.ask();
    await settle(fixture);
    const dialog = document.querySelector('dialog')!;
    expect(dialog.textContent).toContain('Leave without saving?');
    expect(dialog.parentElement!.querySelectorAll('[data-testid]').length).toBe(0);
    dialog.querySelector<HTMLElement>('[data-part="confirm-cancel"]')!.click();
    expect(await again).toBe(false);
  });
});
