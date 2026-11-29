import { describe, it, expect } from 'vitest';
import { parseIFTARatesCsv, isPickerActive, validateInvoiceAmount, validateTripMiles, validateSettlementManualEntries } from '../part2T3d';
import { defaultIFTARates } from '../iftaRates';

describe('T3d Part 2 helpers', () => {
  it('parses IFTA rates CSV', () => {
    const next = parseIFTARatesCsv('TX,20\nOK,10\nbad,x\n', defaultIFTARates());
    expect(next.rates.TX).toBe(20);
    expect(next.rates.OK).toBe(10);
  });
  it('filters inactive pick-list items', () => {
    expect(isPickerActive({ status: 'inactive' })).toBe(false);
    expect(isPickerActive({ isActive: false })).toBe(false);
    expect(isPickerActive({ status: 'active' })).toBe(true);
  });
  it('rejects bad invoice, trip and manual numbers', () => {
    expect(validateInvoiceAmount(-1).ok).toBe(false);
    expect(validateInvoiceAmount(0).ok).toBe(false);
    expect(validateTripMiles(-1).ok).toBe(false);
    expect(validateSettlementManualEntries({ fuel: -5 }).ok).toBe(false);
    expect(validateSettlementManualEntries({ fuel: 5, other: 'x' }).ok).toBe(false);
  });
});
