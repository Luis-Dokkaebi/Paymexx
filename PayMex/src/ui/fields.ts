import { h } from './h';

export interface FieldOptions {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly placeholder?: string;
  readonly hint?: string;
  readonly error?: string;
  readonly inputMode?: string;
  readonly autocomplete?: string;
  readonly maxLength?: number;
  readonly onInput: (value: string) => void;
}

export function textField(o: FieldOptions): HTMLElement {
  const input = h('input', {
    id: o.id,
    value: o.value,
    placeholder: o.placeholder,
    inputmode: o.inputMode,
    autocomplete: o.autocomplete ?? 'off',
    maxlength: o.maxLength,
    'aria-invalid': o.error ? 'true' : undefined,
    'aria-describedby': o.error ? `${o.id}-err` : undefined,
    onInput: (e: Event) => o.onInput((e.target as HTMLInputElement).value),
  });
  return h(
    'label',
    { class: 'field', for: o.id },
    h('span', { class: 'lbl' }, o.label),
    input,
    o.error ? h('span', { class: 'err', id: `${o.id}-err` }, o.error) : o.hint ? h('span', { class: 'hint' }, o.hint) : null,
  );
}

export function selectField<T extends string>(
  id: string,
  label: string,
  value: T,
  options: readonly (readonly [T, string])[],
  onChange: (value: T) => void,
): HTMLElement {
  const select = h(
    'select',
    { id, onChange: (e: Event) => onChange((e.target as HTMLSelectElement).value as T) },
    ...options.map(([v, text]) => h('option', { value: v, selected: v === value }, text)),
  );
  return h('label', { class: 'field', for: id }, h('span', { class: 'lbl' }, label), select);
}

export function checkField(
  id: string,
  label: string,
  checked: boolean,
  error: string | undefined,
  onChange: (checked: boolean) => void,
): HTMLElement {
  return h(
    'label',
    { class: 'check', for: id },
    h('input', {
      id,
      type: 'checkbox',
      checked,
      onChange: (e: Event) => onChange((e.target as HTMLInputElement).checked),
    }),
    h('span', {}, label),
    error ? h('span', { class: 'err' }, error) : null,
  );
}
