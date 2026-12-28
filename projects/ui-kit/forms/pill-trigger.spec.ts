import { provideZonelessChangeDetection, type Provider, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideUiKit } from '@naswerks/ui-kit/core';
import type { NasPickerSize } from '@naswerks/ui-kit/forms/common';
import { NasMenu } from '@naswerks/ui-kit/forms/menu';
import { NasMultiSelect } from '@naswerks/ui-kit/forms/multi-select';
import { NasSelect } from '@naswerks/ui-kit/forms/select';

/*
 * One pill look for every picker: the select's, the multi-select's and the menu's triggers drawn as a pill all read
 * `looks.pillTrigger`, each adding only its own layout, so a host restyles all three in one place.
 */

const SIZES: readonly NasPickerSize[] = ['xs', 'sm', 'md'];

/** Each picker, the inputs it needs, and the layout it adds to the look, by size. */
const PICKERS: readonly {
  name: string;
  part: Type<unknown>;
  trigger: string;
  inputs: Record<string, unknown>;
  own: Record<NasPickerSize, string>;
}[] = [
  {
    name: 'select',
    part: NasSelect,
    trigger: 'select-trigger',
    inputs: { options: [{ value: 'a', label: 'A' }] },
    own: { xs: 'max-w-full font-normal', sm: 'max-w-full font-normal', md: 'max-w-full font-normal' },
  },
  {
    name: 'multi-select',
    part: NasMultiSelect,
    trigger: 'multi-select-trigger',
    inputs: { options: [{ value: 'a', label: 'A' }] },
    own: {
      xs: 'h-auto min-h-6 max-w-full justify-between py-0.5 font-normal',
      sm: 'h-auto min-h-8 max-w-full justify-between py-1 font-normal',
      md: 'h-auto min-h-10 max-w-full justify-between py-1.5 font-normal',
    },
  },
  { name: 'menu', part: NasMenu, trigger: 'menu-trigger', inputs: { label: 'Act', items: [] }, own: { xs: '', sm: '', md: '' } },
];

/** Each picker's pill trigger as it is drawn with the kit's own look, by size. */
const DRAWN: Record<string, Record<NasPickerSize, string>> = {
  select: {
    xs: 'btn btn-outline btn-primary max-w-full flex-nowrap gap-1 font-normal nas-btn-ink btn-xs',
    sm: 'btn btn-outline btn-primary max-w-full flex-nowrap gap-1 font-normal nas-btn-ink btn-sm',
    md: 'btn btn-outline btn-primary max-w-full flex-nowrap gap-1 font-normal nas-btn-ink',
  },
  'multi-select': {
    xs: 'btn btn-outline btn-primary btn-xs h-auto min-h-6 max-w-full flex-nowrap justify-between gap-1 py-0.5 font-normal nas-btn-ink',
    sm: 'btn btn-outline btn-primary btn-sm h-auto min-h-8 max-w-full flex-nowrap justify-between gap-1 py-1 font-normal nas-btn-ink',
    md: 'btn btn-outline btn-primary h-auto min-h-10 max-w-full flex-nowrap justify-between gap-1 py-1.5 font-normal nas-btn-ink',
  },
  menu: {
    xs: 'btn btn-outline btn-primary btn-xs flex-nowrap gap-1 nas-btn-ink',
    sm: 'btn btn-outline btn-primary btn-sm flex-nowrap gap-1 nas-btn-ink',
    md: 'btn btn-outline btn-primary flex-nowrap gap-1 nas-btn-ink',
  },
};

const LOOK: Record<NasPickerSize, string> = { xs: 'house-pill house-pill-xs', sm: 'house-pill house-pill-sm', md: 'house-pill' };

const classesOf = (text: string) => text.split(/\s+/).filter(Boolean).sort();

function triggerClasses(picker: (typeof PICKERS)[number], size: NasPickerSize, providers: Provider[] = []): string[] {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), ...providers] });
  const fixture = TestBed.createComponent(picker.part);
  for (const [name, value] of Object.entries({ ...picker.inputs, variant: 'pill', size })) fixture.componentRef.setInput(name, value);
  fixture.detectChanges();
  const trigger = (fixture.nativeElement as HTMLElement).querySelector(`[data-part="${picker.trigger}"]`);
  return [...(trigger?.classList ?? [])].sort();
}

describe('the pill trigger', () => {
  for (const picker of PICKERS) {
    it(`the ${picker.name}'s pill is drawn as it always was, at every size`, () => {
      for (const size of SIZES) expect(triggerClasses(picker, size), size).toEqual(classesOf(DRAWN[picker.name][size]));
    });

    it(`the ${picker.name}'s pill reads the kit's pill look: a host's look replaces every class of the default`, () => {
      const providers = [provideUiKit({ looks: { pillTrigger: LOOK } })];
      for (const size of SIZES) {
        expect(triggerClasses(picker, size, providers), size).toEqual(classesOf(`${LOOK[size]} ${picker.own[size]}`));
      }
    });
  }
});
