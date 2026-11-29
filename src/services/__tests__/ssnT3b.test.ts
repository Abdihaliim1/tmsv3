import { describe, it, expect } from 'vitest';
import { sanitizeDriverSsn, employeeSsnSavePayload, maskSsn } from '../dataSafety';
import { exportDriversToCSV } from '../exportService';
import type { Driver } from '../../types';

describe('T3b SSN', () => {
  it('saves only last4 and marks ssn for deletion', () => {
    const payload = employeeSsnSavePayload({ ssn: '123-45-6789' });
    expect(payload.ssnLast4).toBe('6789');
    expect(payload.deleteSsn).toBe(true);
    expect(maskSsn(payload.ssnLast4)).toBe('***-**-6789');
  });

  it('keeps ssnLast4 on a status-only update', () => {
    const updated = sanitizeDriverSsn({ id: 'd1', ssnLast4: '6789', status: 'inactive' } as Driver);
    expect(updated.ssnLast4).toBe('6789');
    expect(updated.ssn).toBeUndefined();
  });

  it('strips full SSN from driver export', () => {
    const driver = sanitizeDriverSsn({ id: 'd1', firstName: 'A', lastName: 'B', ssn: '123-45-6789' } as Driver);
    const csv = exportDriversToCSV([driver]);
    expect(csv).not.toContain('123-45');
    expect(csv).not.toContain('6789');
  });
});
