import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { tearDownFakeClock } from '../../test-support/leave-fake-clock';
import { NasCopyButton } from './copy-button';

const COPIED_MS = 1500;

describe('NasCopyButton (one piece of text, copied)', () => {
  let written: string[];
  let refuse: boolean;

  beforeEach(() => {
    written = [];
    refuse = false;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          if (refuse) throw new Error('NotAllowedError');
          written.push(text);
        },
      },
    });
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  afterEach(tearDownFakeClock);

  async function render(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(NasCopyButton);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await settle(fixture);
    const button = (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;
    return { fixture, button };
  }

  async function settle(fixture: ComponentFixture<unknown>) {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const part = (button: HTMLElement, name: string) => button.querySelector(`[data-part="${name}"]`);

  it('copies its text, then says Copied with the check for a moment, then Copy again', async () => {
    vi.useFakeTimers();
    const { fixture, button } = await render({ text: 'branch: nas/ui-rollout', label: 'Copy all' });
    expect(button.textContent?.trim()).toBe('Copy all');
    expect(part(button, 'copy-glyph')).not.toBeNull();

    button.click();
    await vi.advanceTimersByTimeAsync(0);
    await settle(fixture);
    expect(written).toEqual(['branch: nas/ui-rollout']);
    expect(button.textContent?.trim()).toBe('Copied');
    expect(part(button, 'copied-glyph'), 'the check says it landed').not.toBeNull();

    await vi.advanceTimersByTimeAsync(COPIED_MS);
    await settle(fixture);
    expect(button.textContent?.trim()).toBe('Copy all');
  });

  it('labeled it is an outline button; unlabeled, the symbol alone on a ghost, named by what it copies', async () => {
    const labeled = await render({ text: 'nas/ui-rollout' });
    expect([...labeled.button.classList]).toEqual(expect.arrayContaining(['btn', 'btn-outline', 'btn-primary']));
    expect(labeled.button.classList.contains('btn-ghost'), 'a labeled ghost has no outline or fill').toBe(false);

    const { button } = await render({ text: 'nas/ui-rollout', label: '', name: 'branch' });
    expect(button.textContent?.trim()).toBe('');
    expect(button.getAttribute('aria-label')).toBe('Copy branch');
    expect(button.classList.contains('btn-ghost')).toBe(true);
  });

  it('nothing to copy: disabled, and a click writes nothing', async () => {
    const { button } = await render({ text: null });
    expect(button.disabled).toBe(true);
    button.click();
    expect(written).toEqual([]);
  });

  it('a source (docs-site 02): live with no text, read only at the click, and what it brings is copied', async () => {
    let reads = 0;
    const source = async () => {
      reads++;
      return '# The page\n';
    };
    const { fixture, button } = await render({ text: null, source, label: 'Copy page as markdown' });
    expect(button.disabled, 'a source is something to copy').toBe(false);
    expect(reads, 'nothing is read before the click').toBe(0);
    button.click();
    await fixture.whenStable();
    await settle(fixture);
    expect(reads).toBe(1);
    expect(written).toEqual(['# The page\n']);
    expect(button.textContent?.trim()).toBe('Copied');
  });

  it('a source that brings nothing, or fails, copies nothing and says it could not copy', async () => {
    for (const source of [async () => null, async () => Promise.reject(new Error('offline'))]) {
      const { fixture, button } = await render({ text: null, source, label: 'Copy page as markdown' });
      button.click();
      await fixture.whenStable();
      await settle(fixture);
      expect(written).toEqual([]);
      expect(button.textContent?.trim()).toBe('Could not copy');
    }
  });

  const status = (fixture: ComponentFixture<unknown>) =>
    (fixture.nativeElement as HTMLElement).querySelector('[data-part="copy-status"]') as HTMLElement;

  it('a clipboard the browser refuses: no Copied that did not happen — the cross and "Could not copy", seen and heard, as long as Copied would show', async () => {
    vi.useFakeTimers();
    refuse = true;
    const { fixture, button } = await render({ text: 'x' });
    expect(status(fixture).getAttribute('aria-live'), 'a polite live region beside the button').toBe('polite');
    expect(status(fixture).textContent, 'silent at rest').toBe('');
    button.click();
    await vi.advanceTimersByTimeAsync(0);
    await settle(fixture);
    expect(button.textContent?.trim()).toBe('Could not copy');
    expect(part(button, 'copy-failed-glyph'), 'the cross, in the error ink').not.toBeNull();
    expect(part(button, 'copy-failed-glyph')?.classList.contains('nas-text-error')).toBe(true);
    expect(part(button, 'copied-glyph')).toBeNull();
    expect(status(fixture).textContent, 'a screen reader hears it').toBe('Could not copy');
    await vi.advanceTimersByTimeAsync(COPIED_MS);
    await settle(fixture);
    expect([button.textContent?.trim(), status(fixture).textContent]).toEqual(['Copy', '']);
  });

  it('unlabeled, a refused copy says so in its name; a landed one is heard as Copied', async () => {
    vi.useFakeTimers();
    refuse = true;
    const refused = await render({ text: 'x', label: '', name: 'branch' });
    refused.button.click();
    await vi.advanceTimersByTimeAsync(0);
    await settle(refused.fixture);
    expect(refused.button.getAttribute('aria-label')).toBe('Could not copy');
    refuse = false;
    const landed = await render({ text: 'x', label: '', name: 'branch' });
    landed.button.click();
    await vi.advanceTimersByTimeAsync(0);
    await settle(landed.fixture);
    expect([landed.button.getAttribute('aria-label'), status(landed.fixture).textContent]).toEqual(['Copied', 'Copied']);
  });
});
