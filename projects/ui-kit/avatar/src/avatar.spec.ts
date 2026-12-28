import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasAvatar, initialsOf } from './avatar';

async function render(inputs: Record<string, unknown>): Promise<ComponentFixture<NasAvatar>> {
  const fixture = TestBed.createComponent(NasAvatar);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

describe('nas-avatar', () => {
  it('initials are the first and last words, upper-cased; one word gives one letter', () => {
    expect(initialsOf('ada brook')).toBe('AB');
    expect(initialsOf('  Grace   Ann  Lindqvist ')).toBe('GL');
    expect(initialsOf('Élodie')).toBe('É');
    expect(initialsOf('')).toBe('');
  });

  it('a picture is an image whose alternative text is the name', async () => {
    const el = (await render({ name: 'Ada Brook', src: 'ada.png', testId: 'owner' })).nativeElement as HTMLElement;
    const img = el.querySelector('img')!;
    expect(img.getAttribute('alt')).toBe('Ada Brook');
    expect(img.getAttribute('data-testid')).toBe('owner');
  });

  it('no picture, or one that fails to load: the initials, named by the name', async () => {
    const fixture = await render({ name: 'Ada Brook', src: 'missing.png' });
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    await fixture.whenStable();
    const initials = el.querySelector('[data-part="avatar-initials"]')!;
    expect(el.querySelector('img'), 'the failed picture is gone').toBeNull();
    expect(initials.getAttribute('role')).toBe('img');
    expect(initials.getAttribute('aria-label')).toBe('Ada Brook');
    expect(initials.textContent?.trim()).toBe('AB');
  });

  /** A picture as a server-rendered page may hold it when its script starts: loading is over, and any `error` is past. */
  const settledPicture = (width: number, decode: () => Promise<void>) => {
    const own = Object.getOwnPropertyDescriptors(HTMLImageElement.prototype);
    Object.defineProperties(HTMLImageElement.prototype, {
      complete: { configurable: true, get: () => true },
      naturalWidth: { configurable: true, get: () => width },
      decode: { configurable: true, value: decode },
    });
    return () => {
      delete (HTMLImageElement.prototype as Partial<HTMLImageElement>).decode;
      Object.defineProperties(HTMLImageElement.prototype, { complete: own['complete']!, naturalWidth: own['naturalWidth']! });
    };
  };
  const drawn = async () => {
    const fixture = await render({ name: 'Ada Brook', src: 'ada.png' });
    await new Promise((done) => setTimeout(done, 0));
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('img') ? 'picture' : 'initials';
  };

  it('a picture that failed before the part could hear it: the initials', async () => {
    const restore = settledPicture(0, () => Promise.reject(new Error('EncodingError')));
    try {
      expect(await drawn()).toBe('initials');
    } finally {
      restore();
    }
  });

  it('CONTROL — a picture that loaded stays, a drawing with no size of its own too', async () => {
    for (const width of [64, 0]) {
      const restore = settledPicture(width, () => Promise.resolve());
      try {
        expect(await drawn(), `${width} wide`).toBe('picture');
      } finally {
        restore();
        TestBed.resetTestingModule();
      }
    }
  });

  it('a new picture gets its own chance', async () => {
    const fixture = await render({ name: 'Ada Brook', src: 'missing.png' });
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    fixture.componentRef.setInput('src', 'ada.png');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(el.querySelector('img')?.getAttribute('src')).toBe('ada.png');
  });
});
