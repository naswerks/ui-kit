import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasFileDrop, acceptsFile, type NasFileProgress, type NasFileRefusal } from './file-drop';

@Component({
  imports: [NasFileDrop],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-file-drop
      testId="import"
      accept=".csv,text/plain,image/*"
      [maxSize]="10"
      [maxFiles]="2"
      hint="CSV or text, up to 10 bytes"
      [progress]="progress()"
      [disabled]="disabled()"
      (added)="added.push($event)"
      (refused)="refused.push($event)"
    />
  `,
})
class Host {
  readonly progress = signal<readonly NasFileProgress[]>([]);
  readonly disabled = signal(false);
  readonly added: (readonly File[])[] = [];
  readonly refused: (readonly NasFileRefusal[])[] = [];
}

async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

const file = (name: string, bytes: number, type = '') => new File(['x'.repeat(bytes)], name, { type });

/** A drag's event as the browser hands it: its files on the event's `dataTransfer`. */
function drag(type: 'dragover' | 'drop', target: Element, files: File[]) {
  const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
  Object.defineProperty(event, 'dataTransfer', { value: { files, dropEffect: 'move' } });
  target.dispatchEvent(event);
  return event;
}
const drop = (target: Element, files: File[]) => drag('drop', target, files);

describe('nas-file-drop', () => {
  it('accept reads extensions, families and types, any case; empty takes every type', () => {
    expect(acceptsFile('.csv', { name: 'Rows.CSV', type: '' })).toBe(true);
    expect(acceptsFile('image/*', { name: 'logo.png', type: 'image/png' })).toBe(true);
    expect(acceptsFile('text/plain', { name: 'notes', type: 'text/plain' })).toBe(true);
    expect(acceptsFile('.csv, image/*', { name: 'report.pdf', type: 'application/pdf' })).toBe(false);
    expect(acceptsFile('', { name: 'anything.bin', type: '' })).toBe(true);
    expect(acceptsFile('*/*', { name: 'anything.bin', type: '' })).toBe(true);
    expect(acceptsFile('image/*, */*', { name: 'report.pdf', type: 'application/pdf' })).toBe(true);
  });

  it('one area with a button in it; the button is described by the hint and opens the file picker', async () => {
    const fixture = TestBed.createComponent(Host);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const button = el.querySelector<HTMLButtonElement>('[data-testid="import"]')!;
    const picker = el.querySelector<HTMLInputElement>('input[type="file"]')!;
    expect(el.querySelector('[data-part="file-drop"]')!.contains(button)).toBe(true);
    expect(button.getAttribute('aria-describedby')).toBe(el.querySelector('[data-part="file-drop-hint"]')!.id);
    expect([picker.accept, picker.multiple]).toEqual(['.csv,text/plain,image/*', true]);
    const opened = vi.spyOn(picker, 'click');
    button.click();
    expect(opened).toHaveBeenCalled();
  });

  it('each file is checked before anything is sent: its type, its size, the most at once; an error per refused file', async () => {
    const fixture = TestBed.createComponent(Host);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const files = [file('a.csv', 4), file('b.pdf', 4, 'application/pdf'), file('c.csv', 40), file('d.csv', 2), file('e.csv', 3)];
    expect(drop(el.querySelector('[data-part="file-drop"]')!, files).defaultPrevented, 'the browser opens nothing').toBe(true);
    await settle(fixture);
    const host = fixture.componentInstance;
    expect(host.added.map((batch) => batch.map((f) => f.name))).toEqual([['a.csv', 'd.csv']]);
    expect(host.refused[0]!.map((r) => [r.file.name, r.reason])).toEqual([
      ['b.pdf', 'type'],
      ['c.csv', 'size'],
      ['e.csv', 'count'],
    ]);
    const lines = [...el.querySelectorAll('[data-testid="import-refused"] p')].map((p) => p.textContent?.trim());
    expect(lines).toEqual(['b.pdf: file type not allowed', 'c.csv: larger than 10 B', 'e.csv: more than 2 files at once']);
    expect(el.querySelector('[data-testid="import-refused"]')!.getAttribute('role'), 'said aloud as they appear').toBe('alert');
  });

  it('each file the host is sending has a bar of its own, named by it', async () => {
    const fixture = TestBed.createComponent(Host);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-part="file-drop-progress"]')).toBeNull();
    fixture.componentInstance.progress.set([
      { file: file('a.csv', 4), value: 30 },
      { file: file('b.csv', 4), value: null },
    ]);
    await settle(fixture);
    expect(el.querySelector('[data-part="file-drop-progress"]')!.getAttribute('aria-label')).toBe('Uploading');
    const uploads = [...el.querySelectorAll('[data-part="file-drop-upload"]')].map((upload) => {
      const bar = upload.querySelector('progress')!;
      return [upload.querySelector('span')!.textContent, bar.getAttribute('aria-label'), bar.getAttribute('value')];
    });
    expect(uploads).toEqual([
      ['a.csv', 'a.csv', '30'],
      ['b.csv', 'b.csv', null],
    ]);
  });

  it('disabled, it answers a drag with no effect and takes nothing, so the browser opens no file over the page', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.disabled.set(true);
    await settle(fixture);
    const area = (fixture.nativeElement as HTMLElement).querySelector('[data-part="file-drop"]')!;
    const over = drag('dragover', area, [file('a.csv', 4)]);
    expect([over.defaultPrevented, over.dataTransfer!.dropEffect]).toEqual([true, 'none']);
    await settle(fixture);
    expect(area.hasAttribute('data-over')).toBe(false);
    expect(drop(area, [file('a.csv', 4)]).defaultPrevented).toBe(true);
    expect(fixture.componentInstance.added).toEqual([]);
  });
});
