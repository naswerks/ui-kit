import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { Component, provideZonelessChangeDetection, signal, ChangeDetectionStrategy } from '@angular/core';
import { fakeScreen, NAS_DESKTOP, NAS_PHONE, type NasFakeScreen } from '@naswerks/ui-kit/testing';
import { NasEditableTitle, type NasTitleSize } from './editable-title';

/** A page around the name: it writes the name its own way and says busy while it does. */
@Component({
  imports: [NasEditableTitle],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<h1>
    <nas-editable-title
      [value]="name()"
      [canEdit]="canEdit()"
      [busy]="busy()"
      [refusal]="refusal()"
      [size]="size()"
      label="Report name"
      testId="report-title"
      (save)="onSave($event)"
    />
  </h1>`,
})
class PageHost {
  readonly name = signal('Quarterly report — draft');
  readonly canEdit = signal(true);
  readonly busy = signal(false);
  readonly refusal = signal<string | null>(null);
  readonly size = signal<NasTitleSize>('md');
  readonly saved: (string | null)[] = [];
  /** What the door answers: null is a write that landed, a string a refusal. */
  answer: string | null = null;
  onSave(name: string | null): void {
    this.saved.push(name);
    this.busy.set(true);
    this.refusal.set(null);
    queueMicrotask(() => {
      if (this.answer === null) this.name.set(name ?? 'the topic');
      this.refusal.set(this.answer);
      this.busy.set(false);
    });
  }
}

/**
 * The name is its own rename control. Each behavior has its test: Enter, Escape, blur, an unchanged name, a blank one, the busy write, a refusal, the touch screen's cancel, no
 * API.
 */
describe('nas-editable-title', () => {
  let fixture: ComponentFixture<PageHost>;
  let host: PageHost;
  let screen: NasFakeScreen;

  const el = () => fixture.nativeElement as HTMLElement;
  const button = () => el().querySelector('[data-part="title-button"]') as HTMLButtonElement | null;
  const field = () => el().querySelector('[data-part="title-field"]') as HTMLInputElement | null;
  const settle = async () => {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
    fixture.detectChanges();
  };
  const render = async (shape = NAS_DESKTOP) => {
    screen = fakeScreen(shape);
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(PageHost);
    host = fixture.componentInstance;
    await settle();
  };
  const open = async () => {
    button()!.click();
    await settle();
  };
  const type = (text: string) => {
    field()!.value = text;
    field()!.dispatchEvent(new Event('input'));
  };
  const key = async (name: string) => {
    field()!.dispatchEvent(new KeyboardEvent('keydown', { key: name, cancelable: true }));
    await settle();
  };

  afterEach(() => screen.restore());

  it("at rest the name is a button that says what it does, the whole name on its tooltip, and the field's id named", async () => {
    await render();
    expect(button()?.textContent?.trim()).toBe('Quarterly report — draft');
    expect(button()?.getAttribute('aria-label')).toBe('Rename Quarterly report — draft');
    expect(button()?.getAttribute('data-testid')).toBe('report-title');
    expect(button()?.hasAttribute('title'), 'no title: a cut name shows whole in the bubble of its tooltip').toBe(false);
    expect(button()?.querySelector('nas-glyph[data-glyph="pencil"]'), 'the edit symbol at its end').not.toBeNull();
    expect(field(), 'no field at rest').toBeNull();
  });

  it('pressed: the field in place, its text selected, named for a reader; Enter saves the trimmed name and closes', async () => {
    await render();
    await open();
    expect(field()?.value).toBe('Quarterly report — draft');
    expect(field()?.getAttribute('aria-label')).toBe('Report name');
    expect(field()?.getAttribute('data-testid')).toBe('report-title-input');
    expect(document.activeElement, 'focused').toBe(field());
    expect([field()!.selectionStart, field()!.selectionEnd], 'its text selected').toEqual([0, 'Quarterly report — draft'.length]);
    expect(el().querySelectorAll('button').length, 'no Save and no Cancel under a mouse').toBe(0);

    type('  Board summary  ');
    await key('Enter');
    expect(host.saved).toEqual(['Board summary']);
    expect(field(), 'the write landed: closed').toBeNull();
    expect(button()?.textContent?.trim()).toBe('Board summary');
    expect(document.activeElement, 'the name takes the focus back').toBe(button());
  });

  it('Escape cancels: nothing is written and the name is unchanged', async () => {
    await render();
    await open();
    type('Something else');
    await key('Escape');
    expect(host.saved).toEqual([]);
    expect(field()).toBeNull();
    expect(button()?.textContent?.trim()).toBe('Quarterly report — draft');
  });

  it('clicking away saves', async () => {
    await render();
    await open();
    type('Renamed by leaving');
    field()!.dispatchEvent(new FocusEvent('blur', { relatedTarget: null }));
    await settle();
    expect(host.saved).toEqual(['Renamed by leaving']);
  });

  it('an unchanged name writes nothing; a blank one sends null (the door clears it back to the default)', async () => {
    await render();
    await open();
    type('  Quarterly report — draft ');
    await key('Enter');
    expect(host.saved, 'unchanged: nothing').toEqual([]);
    expect(field(), 'and the field closes').toBeNull();

    await open();
    type('   ');
    await key('Enter');
    expect(host.saved).toEqual([null]);
  });

  it('busy while the write is out: the field waits, and a second Enter or a blur sends nothing more', async () => {
    await render();
    await open();
    host.onSave = function (this: PageHost, name: string | null) {
      this.saved.push(name);
      this.busy.set(true);
    };
    type('Slow');
    await key('Enter');
    expect(field()?.readOnly, 'the field waits').toBe(true);
    expect(field()?.getAttribute('aria-busy')).toBe('true');
    await key('Enter');
    field()!.dispatchEvent(new FocusEvent('blur'));
    await settle();
    expect(host.saved).toEqual(['Slow']);
    host.busy.set(false);
    await settle();
    expect(field(), 'the answer came with no refusal: closed').toBeNull();
  });

  it('a refusal keeps the field open with its words under it: a lead, then the reason in <code>', async () => {
    await render();
    host.answer = 'title-too-long';
    await open();
    type('x'.repeat(10));
    await key('Enter');
    expect(field(), 'refused: the field stays').not.toBeNull();
    const refusal = el().querySelector('[data-part="title-refusal"]');
    expect(refusal?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Could not rename: title-too-long');
    expect(refusal?.querySelector('code')?.textContent).toBe('title-too-long');
  });

  it('CONTROL — a refusal from before this opening is not shown (it belongs to the last attempt)', async () => {
    await render();
    host.refusal.set('an old refusal');
    await open();
    expect(el().querySelector('[data-part="title-refusal"]')).toBeNull();
  });

  it('a touch screen: the edit symbol always shows, and the field carries a small cancel that writes nothing', async () => {
    await render(NAS_PHONE);
    expect(button()?.querySelector('nas-glyph[data-glyph="pencil"]')?.className).toContain('pointer-coarse:opacity-100');
    await open();
    const cancel = el().querySelector('[data-part="title-cancel"]') as HTMLButtonElement;
    expect(cancel?.getAttribute('aria-label')).toBe('Cancel rename');
    expect(cancel.classList.contains('btn-ghost') && cancel.classList.contains('btn-square'), 'icon-only, a ghost').toBe(true);
    type('Not this');
    field()!.dispatchEvent(new FocusEvent('blur', { relatedTarget: cancel }));
    cancel.click();
    await settle();
    expect(host.saved, "the cancel's own press is not a leave that saves").toEqual([]);
    expect(field()).toBeNull();
  });

  it('CONTROL — a mouse has no cancel (Escape is its cancel; the pair disagrees with the touch screen)', async () => {
    await render(NAS_DESKTOP);
    await open();
    expect(el().querySelector('[data-part="title-cancel"]')).toBeNull();
  });

  it('the name moves under an open field (another record opened): the field closes on the new name and writes nothing', async () => {
    await render();
    await open();
    type('A draft for the last record');
    host.name.set('Annual report — another draft');
    await settle();
    expect(field(), 'the field closed').toBeNull();
    expect(button()?.textContent?.trim(), 'on the new name').toBe('Annual report — another draft');
    expect(host.saved, 'the draft was never written').toEqual([]);
  });

  it('the name moves while a save is out and the save is then refused: the field closes, and the draft reaches no other record', async () => {
    await render();
    host.onSave = function (this: PageHost, name: string | null) {
      this.saved.push(name);
      this.busy.set(true);
    };
    await open();
    type('Renamed');
    await key('Enter');
    host.name.set('Annual report');
    await settle();
    host.refusal.set('title-taken');
    host.busy.set(false);
    await settle();
    expect(field(), 'the field was the last record’s').toBeNull();
    expect(button()?.textContent?.trim()).toBe('Annual report');
    expect(host.saved, 'one save, for the record it was typed on').toEqual(['Renamed']);
  });

  it('a key an input method is composing with is not the field’s: Enter takes its words and saves nothing, Escape drops none', async () => {
    await render();
    await open();
    type('かいぎ');
    const composed = (init: KeyboardEventInit) => {
      const event = new KeyboardEvent('keydown', { cancelable: true, ...init });
      field()!.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const prevented = [
      composed({ key: 'Enter', isComposing: true }),
      composed({ key: 'Escape', isComposing: true }),
      composed({ key: 'Enter', keyCode: 229 }), // Safari's Enter, once the composition has ended
    ];
    await settle();
    expect(prevented, 'each left to the input method').toEqual([false, false, false]);
    expect(host.saved).toEqual([]);
    expect(field()?.value, 'the field is open, its draft kept').toBe('かいぎ');
    await key('Enter');
    expect(host.saved, 'an Enter of its own saves').toEqual(['かいぎ']);
  });

  it("CONTROL — the name its own save moved keeps the save's close, and an unmoved name keeps the field open", async () => {
    await render();
    await open();
    host.busy.set(false);
    await settle();
    expect(field(), 'a re-render with the same name leaves the field open').not.toBeNull();
    type('Board summary');
    field()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    await settle();
    expect(host.saved).toEqual(['Board summary']);
    expect(button()?.textContent?.trim()).toBe('Board summary');
  });

  it("the name's button carries no negative margin: in the title's intrinsically sized row it would cancel its own padding and cut the name", async () => {
    await render();
    const classes = [...button()!.classList];
    expect(classes, 'its padding').toContain('px-1');
    expect(
      classes.filter((c) => /^-m[xl r]?-/.test(c) || /^-m[xytrbl]-/.test(c)),
      'no negative margin (the walk measured an 8px cut)',
    ).toEqual([]);
  });

  it('no API (canEdit false): the name is plain text, no button and no symbol', async () => {
    await render();
    host.canEdit.set(false);
    await settle();
    expect(button()).toBeNull();
    expect(el().querySelector('[data-part="title-text"]')?.textContent?.trim()).toBe('Quarterly report — draft');
    expect(el().querySelector('nas-glyph[data-glyph="pencil"]')).toBeNull();
  });

  it("each size wears its title's type: lg, md, sm and the band's", async () => {
    await render();
    const host$ = () => el().querySelector('nas-editable-title') as HTMLElement;
    const sizes: [NasTitleSize, string[]][] = [
      ['lg', ['text-2xl', 'font-bold']],
      ['md', ['text-lg', 'font-bold']],
      ['sm', ['text-base', 'font-semibold']],
      ['band', ['text-sm', 'font-semibold']],
    ];
    for (const [size, classes] of sizes) {
      host.size.set(size);
      await settle();
      expect([...host$().classList], size).toEqual(expect.arrayContaining(classes));
    }
  });
});
