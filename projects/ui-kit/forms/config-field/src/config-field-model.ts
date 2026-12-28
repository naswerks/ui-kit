import type { NasOption } from '@naswerks/ui-kit/forms/common';

/** An option, with its own label and note. */
export interface NasConfigChoice {
  readonly value: string;
  readonly label: string;
  readonly note?: string | null;
}

/** A setting, with its label, type and limits. */
export interface NasConfigFieldModel {
  /** The name of the setting, such as `billing.seats`. */
  readonly name: string;
  readonly label: string;
  readonly kind: 'text' | 'number' | 'integer' | 'flag' | 'choice';
  readonly value: string | number | boolean | null;
  /** The options of a choice. */
  readonly choices?: readonly (string | NasConfigChoice)[];
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  /** The unit of a number, shown after the label. */
  readonly unit?: string;
  /** A short hint below the control. */
  readonly hint?: string;
  /** Whether a choice is required. Without it, there's a "(none)" option. */
  readonly required?: boolean;
  /** Shows the value without letting the user change it. */
  readonly readonly?: boolean;
}

/** The value of a setting. */
export type NasConfigValue = string | number | boolean | null;

/** A choice field's options: "(none)" first unless the field is required (picking it clears the field), then its choices. */
export function configChoices(field: NasConfigFieldModel, none = '(none)'): NasOption<string>[] {
  const choices = (field.choices ?? []).map((choice): NasOption<string> =>
    typeof choice === 'string' ? { value: choice, label: choice } : { value: choice.value, label: choice.label, note: choice.note ?? null },
  );
  return field.required ? choices : [{ value: '', label: none }, ...choices];
}

/**
 * An input's raw value as its field's type: a flag is the box's check; a number field's empty box is null, never 0; an integer
 * field takes whole numbers only; a text field's blank is null. `undefined` when the box holds no value of the field's type (the
 * edit is not taken).
 */
export function configValue(field: NasConfigFieldModel, raw: string | boolean): NasConfigValue | undefined {
  if (field.kind === 'flag') return raw === true;
  if (field.kind === 'number' || field.kind === 'integer') {
    if (raw === '' || raw === null) return null;
    const value = Number(raw);
    if (Number.isNaN(value) || (field.kind === 'integer' && !Number.isInteger(value))) return undefined;
    return value;
  }
  return typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : null;
}
