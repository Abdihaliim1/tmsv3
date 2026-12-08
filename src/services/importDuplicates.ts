import { normalizeUniqueValue } from './uniqueKeyService';

/** Same load number, ignoring case and spaces (the database key rule). */
export function isDuplicateLoadNumber(loads: Array<{ loadNumber?: string }>, loadNumber: string): boolean {
  const key = normalizeUniqueValue(String(loadNumber || ''));
  return !!key && loads.some(l => normalizeUniqueValue(String(l.loadNumber || '')) === key);
}

/**
 * With "Skip duplicates" on, a load the database refuses because the number is
 * already taken is a skipped duplicate (a warning), not a failed row.
 */
export function duplicateSkipResult(errorMessage: string, loadNumber: string, skipDuplicates: boolean): string | null {
  if (!skipDuplicates || !/already exists/i.test(errorMessage)) return null;
  return `warning:Duplicate load number ${loadNumber} (skipped)`;
}
