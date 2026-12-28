import { TestBed } from '@angular/core/testing';
import { NasShellIcon } from './icon';

describe('nas-shell-icon', () => {
  it("draws the icon's image, filling its box, with no words of its own: its link carries the name", () => {
    const fixture = TestBed.createComponent(NasShellIcon);
    fixture.componentRef.setInput('icon', 'mark.svg');
    fixture.detectChanges();
    const img = (fixture.nativeElement as HTMLElement).querySelector('img')!;
    expect([img.getAttribute('src'), img.getAttribute('alt'), img.getAttribute('data-part')]).toEqual(['mark.svg', '', 'shell-icon']);
    expect((fixture.nativeElement as HTMLElement).classList.contains('size-full')).toBe(true);
  });
});
