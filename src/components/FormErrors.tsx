import React, { useCallback, useState } from 'react';

export interface FieldError { id: string; message: string }

/** Short field name from its linked label (drops the "*" and "($)" marks). */
function fieldName(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): string {
  const label = el.labels?.[0]?.textContent || el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.name || 'This field';
  return label.replace(/\*|Required/gi, '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim() || 'This field';
}

/** Plain message for one field that fails the form's own rules (required, min, max, ...). */
export function fieldErrorMessage(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): string | null {
  const v = el.validity;
  if (!v || v.valid) return null;
  const name = fieldName(el);
  if (v.valueMissing) return `${name} is required.`;
  if (v.rangeUnderflow) return `${name} must be at least ${(el as HTMLInputElement).min}.`;
  if (v.rangeOverflow) return `${name} must be at most ${(el as HTMLInputElement).max}.`;
  if (v.tooLong) return `${name} is too long.`;
  if (v.typeMismatch || v.badInput || v.patternMismatch || v.stepMismatch) return `${name} is not valid.`;
  return `${name} is not valid.`;
}

/** Every failing field in the form, in page order. */
export function collectFieldErrors(form: HTMLFormElement): FieldError[] {
  const out: FieldError[] = [];
  Array.from(form.elements).forEach((node, i) => {
    const el = node as HTMLInputElement;
    if (!('validity' in el) || el.disabled || el.type === 'hidden') return;
    const message = fieldErrorMessage(el);
    if (el.id || el.name) {
      if (message) el.setAttribute('aria-invalid', 'true');
      else el.removeAttribute('aria-invalid');
    }
    if (message) out.push({ id: el.id || el.name || `field-${i}`, message });
  });
  return out;
}

/**
 * Field errors shown in the dialog instead of the browser's own pop-up.
 * Put noValidate on the form and call validate(form) first in onSubmit.
 */
export function useFormErrors() {
  const [errors, setErrors] = useState<FieldError[]>([]);
  const validate = useCallback((form: HTMLFormElement): boolean => {
    const found = collectFieldErrors(form);
    setErrors(found);
    if (found.length > 0) {
      const first = form.querySelector<HTMLElement>('[aria-invalid="true"]');
      first?.focus();
    }
    return found.length === 0;
  }, []);
  const clear = useCallback(() => setErrors([]), []);
  return { errors, validate, clear };
}

export const FormErrorSummary: React.FC<{ errors: FieldError[] }> = ({ errors }) => {
  if (errors.length === 0) return null;
  return (
    <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700">
      <p className="font-medium">Please fix {errors.length === 1 ? 'this field' : 'these fields'}:</p>
      <ul className="mt-1 list-disc pl-5">
        {errors.map(e => <li key={e.id}>{e.message}</li>)}
      </ul>
    </div>
  );
};
