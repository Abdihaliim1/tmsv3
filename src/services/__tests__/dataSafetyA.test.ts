import { describe, it, expect } from 'vitest';
import {
  csvCell, rowsToCsv, stripCsvGuard, sanitizeDriverSsn, ssnLast4, maskSsn,
  isDuplicateCustomer, validateLoadRate, assertCurrentVersion, STALE_RECORD_MESSAGE,
  truckDeleteBlockReason, customerDeleteBlockReason, personDeleteBlockReason,
} from '../dataSafety';
import { exportDriversToCSV } from '../exportService';
import { LoadStatus } from '../../types';
import type { CustomerEntity, Driver, Load, Settlement } from '../../types';

const load = (patch: Partial<Load> = {}) => ({ id: 'l1', loadNumber: 'L1', status: LoadStatus.Delivered, rate: 100, ...patch } as unknown as Load);

describe('A1 CSV formula protection', () => {
  it('guards formulas, keeps negative numbers, and round-trips', () => {
    const csv = rowsToCsv([['=SUM(A1)', -125.5]]);
    expect(csv).toBe(`"'=SUM(A1)",-125.5`);
    expect(stripCsvGuard("'=SUM(A1)")).toBe('=SUM(A1)');
    expect(csvCell('+1')).toBe(`"'+1"`);
    expect(csvCell('@x')).toBe(`"'@x"`);
    expect(csvCell('-125.50')).toBe(`"'-125.50"`);
    expect(csvCell(-125.5)).toBe('-125.5');
  });
});

describe('A2 SSN last four', () => {
  it('stores only the last four and never exports the full number', () => {
    const driver = sanitizeDriverSsn({ id: 'd1', firstName: 'A', lastName: 'B', ssn: '123-45-6789' } as Driver);
    expect(driver.ssnLast4).toBe('6789');
    expect(driver.ssn).toBeUndefined();
    expect(ssnLast4('123-45-6789')).toBe('6789');
    expect(maskSsn('6789')).toBe('***-**-6789');
    const csv = exportDriversToCSV([driver]);
    expect(csv).not.toContain('123-45');
    expect(csv).not.toContain('6789');
  });
});

describe('A3 duplicate customers', () => {
  const customers = [{ id: 'c1', name: 'ABC Logistics, Inc.', mcNumber: 'MC-123' } as CustomerEntity];
  it('ignores case, spaces and punctuation', () => {
    expect(isDuplicateCustomer({ name: 'abc logistics' }, customers)).toBe(true);
    expect(isDuplicateCustomer({ name: 'Other', mcNumber: 'MC-123' }, customers)).toBe(true);
    expect(isDuplicateCustomer({ name: 'Other', mcNumber: 'MC-999' }, customers)).toBe(false);
  });
});

describe('A4 bad numbers', () => {
  it('rejects negative rate and allows TONU zero only', () => {
    expect(validateLoadRate(-1, LoadStatus.Delivered).ok).toBe(false);
    expect(validateLoadRate(0, LoadStatus.TONU).ok).toBe(true);
    expect(validateLoadRate(0, LoadStatus.Delivered).ok).toBe(false);
    expect(validateLoadRate('abc', LoadStatus.Delivered).ok).toBe(false);
  });
});

describe('A5 stale edit', () => {
  it('refuses a mismatched version', () => {
    expect(() => assertCurrentVersion('v2', 'v1')).toThrow(STALE_RECORD_MESSAGE);
    expect(() => assertCurrentVersion('v1', 'v1')).not.toThrow();
  });
});

describe('A6 safe deletes', () => {
  it('blocks truck, customer and person while in use', () => {
    expect(truckDeleteBlockReason({ id: 't1', number: '101' }, [load({ truckId: 't1' })], [])).toContain('1 load');
    expect(truckDeleteBlockReason({ id: 't1', number: '101' }, [], [])).toBeNull();
    const customer = { id: 'c1', name: 'ABC' };
    expect(customerDeleteBlockReason(customer, [load({ customerId: 'c1' })], [])).not.toBeNull();
    expect(customerDeleteBlockReason(customer, [], [])).toBeNull();
    const person = { id: 'd1', firstName: 'Pat', lastName: 'Driver' };
    expect(personDeleteBlockReason(person, [load({ driverId: 'd1' })], [])).not.toBeNull();
    expect(personDeleteBlockReason(person, [], [{ id: 's1', type: 'driver', driverId: 'd1', grossPay: 0 } as Settlement])).not.toBeNull();
    expect(personDeleteBlockReason(person, [], [])).toBeNull();
  });
});
