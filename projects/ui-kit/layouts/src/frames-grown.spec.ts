import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasDashboardFrame } from './dashboard-frame';
import { NasEditorFrame, type NasFrameSection, type NasSaveState } from './editor-frame';
import { NasReportFrame } from './report-frame';
import { NasWizardFrame } from './wizard-frame';

@Component({
  imports: [NasReportFrame, NasEditorFrame, NasDashboardFrame, NasWizardFrame],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-report-frame heading="Sales" testId="report">
      <button frame-actions type="button" class="btn">Export</button>
      <input frame-filters class="input" aria-label="Region" />
      <table data-report-table></table>
      <div frame-side data-totals>Totals</div>
    </nas-report-frame>
    <nas-editor-frame heading="Invoice 1042" testId="editor" [saveState]="save()" [sections]="[{ id: 'lines', label: 'Lines' }]">
      <section id="lines" tabindex="-1">Lines</section>
    </nas-editor-frame>
    <nas-dashboard-frame heading="Today" testId="dash" cardWidth="20rem"><div class="card" data-card>One</div></nas-dashboard-frame>
    <nas-wizard-frame
      heading="New project"
      testId="wizard"
      [steps]="steps"
      [(step)]="step"
      [canNext]="canNext()"
      nextReason="Name it first"
      (finished)="finished = finished + 1"
    >
      <p data-step-body>{{ step() }}</p>
    </nas-wizard-frame>
    <nas-wizard-frame #own heading="Import" testId="own" [steps]="steps" [(step)]="ownStep" (finished)="ownFinished = ownFinished + 1">
      <p>{{ ownStep() }}</p>
      <div frame-moves class="flex justify-center" data-own-moves>
        <button type="button" class="btn btn-primary" data-testid="own-continue" (click)="own.next()">Continue</button>
        <button type="button" class="btn btn-ghost" data-testid="own-undo" (click)="own.back()">Undo</button>
      </div>
    </nas-wizard-frame>
  `,
})
class Host {
  readonly save = signal<NasSaveState | null>('saving');
  readonly steps = [
    { id: 'name', label: 'Name' },
    { id: 'people', label: 'People' },
    { id: 'review', label: 'Review' },
  ];
  readonly step = signal(0);
  readonly canNext = signal(true);
  finished = 0;
  readonly ownStep = signal(0);
  ownFinished = 0;
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 2; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

describe('the report, editor, dashboard and wizard frames', () => {
  const render = async () => {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const by = (id: string) => el.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    return { fixture, host: fixture.componentInstance, el, by, done: () => fixture.nativeElement.remove() };
  };

  it("the report frame places its filters, its body and its side column; Export is among the header's acts", async () => {
    const { el, done } = await render();
    const frame = el.querySelector('nas-report-frame')!;
    expect(frame.querySelector('[data-part="frame-filters"] input')).not.toBeNull();
    expect(frame.querySelector('[data-part="frame-body"] [data-report-table]')).not.toBeNull();
    expect(frame.querySelector('[data-part="frame-side"] [data-totals]')).not.toBeNull();
    expect(frame.querySelector('nas-page-header')?.textContent).toContain('Export');
    done();
  });

  it("the editor frame says its save state in a status line, and a section's link brings it into focus", async () => {
    const { fixture, host, el, by, done } = await render();
    const save = by('editor-save')!;
    expect([save.getAttribute('role'), save.textContent?.trim()]).toEqual(['status', 'Saving']);
    host.save.set('failed');
    await settle(fixture);
    expect([save.textContent?.trim(), save.classList.contains('nas-text-error')]).toEqual(['Could not save', true]);
    by('editor-section-lines')!.click();
    expect(document.activeElement).toBe(el.querySelector('#lines'));
    done();
  });

  it("the dashboard frame's cards wrap in a grid, each column at least its card width", async () => {
    const { el, done } = await render();
    const grid = el.querySelector<HTMLElement>('nas-dashboard-frame [data-part="frame-cards"]')!;
    expect(grid.style.gridTemplateColumns).toContain('minmax(min(100%, 20rem), 1fr)');
    // The default width is a class, so a server render writes no style attribute for it.
    const plain = TestBed.createComponent(NasDashboardFrame);
    plain.componentRef.setInput('heading', 'Today');
    await settle(plain);
    const cards = (plain.nativeElement as HTMLElement).querySelector('[data-part="frame-cards"]')!;
    expect(cards.hasAttribute('style')).toBe(false);
    expect(cards.className).toContain('grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))]');
    expect(grid.querySelector('[data-card]')).not.toBeNull();
    done();
  });

  it('the wizard frame: steps done up to the current one; Next and Back move; focus goes to the body, named by its step', async () => {
    const { fixture, host, el, by, done } = await render();
    const states = () =>
      [...el.querySelector('nas-wizard-frame')!.querySelectorAll('[data-part="step"]')].map((s) => s.getAttribute('data-state'));
    expect(states()).toEqual(['current', 'upcoming', 'upcoming']);
    expect((by('wizard-back') as HTMLButtonElement).disabled).toBe(true);
    by('wizard-next')!.click();
    await settle(fixture);
    expect(host.step()).toBe(1);
    expect(states()).toEqual(['done', 'current', 'upcoming']);
    expect(document.activeElement).toBe(by('wizard-body'));
    expect(by('wizard-body')!.getAttribute('aria-label')).toBe('People');
    by('wizard-back')!.click();
    await settle(fixture);
    expect(host.step()).toBe(0);
    done();
  });

  it("a page's own footer takes the place of Back and Next, and moves the steps through next() and back()", async () => {
    const { fixture, host, el, by, done } = await render();
    const own = el.querySelectorAll('nas-wizard-frame')[1]!;
    expect([!!own.querySelector('[data-own-moves]'), !!own.querySelector('[data-part="frame-moves"]'), !!by('own-next')]).toEqual([
      true,
      false,
      false,
    ]);
    by('own-continue')!.click();
    await settle(fixture);
    expect(host.ownStep()).toBe(1);
    expect(document.activeElement, "focus goes to the body, as with the frame's own Next").toBe(by('own-body'));
    by('own-undo')!.click();
    await settle(fixture);
    expect(host.ownStep()).toBe(0);
    host.ownStep.set(2);
    await settle(fixture);
    by('own-continue')!.click();
    expect(host.ownFinished).toBe(1);
    done();
  });

  it('Next waits while the step cannot go on, its reason on its tooltip; the last step reads Finish and finishes', async () => {
    const { fixture, host, by, done } = await render();
    host.canNext.set(false);
    await settle(fixture);
    const next = by('wizard-next')!;
    expect(next.getAttribute('aria-disabled')).toBe('true');
    next.click();
    await settle(fixture);
    expect(host.step()).toBe(0);
    host.canNext.set(true);
    host.step.set(2);
    await settle(fixture);
    expect(next.textContent?.trim()).toBe('Finish');
    next.click();
    expect(host.finished).toBe(1);
    done();
  });
});

@Component({
  imports: [NasEditorFrame],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-editor-frame heading="Invoice 1042" testId="doc" [sections]="sections()">
      @for (id of drawn(); track id) {
        <section [id]="id" tabindex="-1">{{ id }}</section>
      }
    </nas-editor-frame>
    <section id="doc-elsewhere">Outside the frame</section>
  `,
})
class EditorHost {
  readonly sections = signal<readonly NasFrameSection[]>([
    { id: 'doc-customer', label: 'Customer' },
    { id: 'doc-lines', label: 'Lines' },
    { id: 'doc-notes', label: 'Notes' },
  ]);
  readonly drawn = signal<readonly string[]>(['doc-customer', 'doc-lines', 'doc-notes']);
}

/** Stands in for the browser's watcher of what a scroll area shows: a test says what came into view and what left it. */
class Watcher {
  static all: Watcher[] = [];
  readonly seen: Element[] = [];
  gone = false;

  constructor(
    private readonly tell: (entries: readonly { target: Element; isIntersecting: boolean }[]) => void,
    readonly options?: { readonly root?: Element | null },
  ) {
    Watcher.all.push(this);
  }

  observe(element: Element): void {
    this.seen.push(element);
  }

  disconnect(): void {
    this.gone = true;
  }

  /** Says which sections show now and which no longer do, by id. */
  show(changes: Readonly<Record<string, boolean>>): void {
    this.tell(Object.entries(changes).map(([id, isIntersecting]) => ({ target: document.getElementById(id)!, isIntersecting })));
  }
}

describe('the editor frame marks the section in view', () => {
  const render = async () => {
    const fixture = TestBed.createComponent(EditorHost);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const link = (id: string) => el.querySelector<HTMLElement>(`[data-testid="doc-section-${id}"]`)!;
    const current = () =>
      [...el.querySelectorAll<HTMLElement>('[data-part="frame-sections"] button[aria-current="true"]')].map((b) => b.dataset['section']);
    return { fixture, host: fixture.componentInstance, el, link, current, done: () => fixture.nativeElement.remove() };
  };

  beforeEach(() => {
    Watcher.all = [];
    vi.stubGlobal('IntersectionObserver', Watcher);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('watches its sections inside its own body; the first one the body shows is the current link, with the look of one', async () => {
    const { fixture, el, link, current, done } = await render();
    const watcher = Watcher.all.at(-1)!;
    expect(watcher.options?.root).toBe(el.querySelector('[data-part="frame-body"]'));
    expect(watcher.seen.map((section) => section.id)).toEqual(['doc-customer', 'doc-lines', 'doc-notes']);
    expect(current(), 'nothing is said to show yet').toEqual([]);
    watcher.show({ 'doc-customer': true, 'doc-lines': true });
    await settle(fixture);
    expect(current()).toEqual(['doc-customer']);
    expect(link('doc-customer').classList.contains('bg-primary/10')).toBe(true);
    watcher.show({ 'doc-customer': false, 'doc-notes': true });
    await settle(fixture);
    expect(current()).toEqual(['doc-lines']);
    expect(link('doc-customer').classList.contains('bg-primary/10')).toBe(false);
    watcher.show({ 'doc-lines': false, 'doc-notes': false });
    await settle(fixture);
    expect(current(), 'between two sections the last one stays').toEqual(['doc-lines']);
    done();
  });

  it('a section a link jumped to is the current one while it stays in view, whatever shows above it', async () => {
    const { fixture, link, current, done } = await render();
    const watcher = Watcher.all.at(-1)!;
    watcher.show({ 'doc-customer': true, 'doc-lines': true });
    await settle(fixture);
    link('doc-notes').click();
    await settle(fixture);
    expect(current()).toEqual(['doc-notes']);
    expect(document.activeElement?.id).toBe('doc-notes');
    watcher.show({ 'doc-notes': true });
    await settle(fixture);
    expect(current(), 'the two above it still show').toEqual(['doc-notes']);
    watcher.show({ 'doc-notes': false });
    await settle(fixture);
    expect(current(), 'out of view, the first that shows').toEqual(['doc-customer']);
    done();
  });

  it('the sections on the page are the ones watched: one drawn later, one no longer named, none outside the frame', async () => {
    const { fixture, host, current, done } = await render();
    const first = Watcher.all.at(-1)!;
    first.show({ 'doc-lines': true });
    await settle(fixture);
    expect(current()).toEqual(['doc-lines']);
    host.drawn.set(['doc-customer']);
    await settle(fixture);
    expect(current(), 'Lines is gone from the page').toEqual([]);
    const second = Watcher.all.at(-1)!;
    expect([first.gone, second === first, second.seen.map((section) => section.id)]).toEqual([true, false, ['doc-customer']]);
    host.drawn.set(['doc-customer', 'doc-lines', 'doc-notes']);
    await settle(fixture);
    const third = Watcher.all.at(-1)!;
    expect(
      third.seen.map((section) => section.id),
      'drawn later, watched then',
    ).toEqual(['doc-customer', 'doc-lines', 'doc-notes']);
    third.show({ 'doc-lines': true });
    await settle(fixture);
    host.sections.set([
      { id: 'doc-customer', label: 'Customer' },
      { id: 'doc-elsewhere', label: 'Elsewhere' },
    ]);
    await settle(fixture);
    expect(current(), 'Lines is no longer a section').toEqual([]);
    expect(
      Watcher.all.at(-1)!.seen.map((section) => section.id),
      'a section outside the frame is not its own',
    ).toEqual(['doc-customer']);
    const count = Watcher.all.length;
    fixture.detectChanges();
    await settle(fixture);
    expect(Watcher.all.length, 'a render that changes no section starts no new watch').toBe(count);
    done();
  });

  it('the watch ends with the frame', async () => {
    const { fixture, done } = await render();
    const watcher = Watcher.all.at(-1)!;
    fixture.destroy();
    expect(watcher.gone).toBe(true);
    done();
  });

  it('where the browser cannot watch, no link is marked and a link still jumps', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const { fixture, link, current, done } = await render();
    link('doc-lines').click();
    await settle(fixture);
    expect([Watcher.all.length, current(), document.activeElement?.id]).toEqual([0, [], 'doc-lines']);
    done();
  });
});
