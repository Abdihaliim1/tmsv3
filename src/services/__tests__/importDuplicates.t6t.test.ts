import { describe, it, expect } from 'vitest';
import { isDuplicateLoadNumber, duplicateSkipResult } from '../importDuplicates';
import { runImportRows, buildImportHistory } from '../importRunner';

describe('T6t re-importing the same loads with Skip duplicates on', () => {
  const existing = [{ loadNumber: 'C1-01-01' }, { loadNumber: 'C1-01-02' }];

  it('finds a duplicate even when case or spaces differ', () => {
    expect(isDuplicateLoadNumber(existing, ' c1-01-01 ')).toBe(true);
    expect(isDuplicateLoadNumber(existing, 'C1-01-03')).toBe(false);
  });

  it('a number the database refuses as taken counts as skipped, and the import is not Failed', async () => {
    // Row 1 is caught by the list check; row 2 is only refused by the database key.
    const rows = [{ loadNumber: 'C1-01-01' }, { loadNumber: 'C1-01-09' }];
    const r = await runImportRows({
      rows, startRow: 2,
      importRow: async (row) => {
        if (isDuplicateLoadNumber(existing, row.loadNumber)) return `warning:Duplicate load number ${row.loadNumber} (skipped)`;
        const message = `Load number "${row.loadNumber}" already exists. Use a unique load number.`;
        return duplicateSkipResult(message, row.loadNumber, true) ?? message;
      },
    });
    expect(r).toMatchObject({ success: 0, warnings: 2, errors: 0 });
    expect(buildImportHistory({ type: 'Loads', source: 'x.csv', total: 2, ...r }).status).toBe('success');
  });

  it('with Skip duplicates off, a taken number is still an error', () => {
    expect(duplicateSkipResult('Load number "X" already exists.', 'X', false)).toBeNull();
    expect(duplicateSkipResult('Permission denied', 'X', true)).toBeNull();
  });
});
