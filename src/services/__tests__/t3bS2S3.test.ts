import { describe, it, expect } from 'vitest';
import { csvCell, rowsToCsv, stripCsvGuard, validateNonNegative, assertCurrentVersion, STALE_RECORD_MESSAGE } from '../dataSafety';
import { calculateIFTAReturn } from '../iftaService';
import { defaultIFTARates } from '../iftaRates';

describe('T3b S2', () => {
  it('guards CSV formula and strips on import', () => {
    expect(rowsToCsv([['=CMD()', -125.5]])).toBe(`"'=CMD()",-125.5`);
    expect(stripCsvGuard("'=SUM(A1)")).toBe('=SUM(A1)');
    expect(csvCell('=CMD()')).toBe(`"'=CMD()"`);
  });
  it('refuses negative miles and stale versions', () => {
    expect(validateNonNegative(-1, 'Miles').ok).toBe(false);
    expect(() => assertCurrentVersion('v2', 'v1')).toThrow(STALE_RECORD_MESSAGE);
  });
});

describe('T3b S3', () => {
  it('warns on zero TX rate', () => {
    const r = calculateIFTAReturn({
      quarter: 'Q1', year: 2026, rates: { ...defaultIFTARates(), rates: { TX: 0 } },
      stateMiles: [{ date: '2026-01-05', state: 'TX', miles: 100 }], fuelPurchases: [],
    });
    expect(r.warnings).toContain('No IFTA rate for TX');
  });
  it('counts state/gallons fuel as tax paid', () => {
    const r = calculateIFTAReturn({
      quarter: 'Q1', year: 2026, rates: { ...defaultIFTARates(), rates: { TX: 20 } },
      stateMiles: [{ date: '2026-01-05', state: 'TX', miles: 100 }],
      fuelPurchases: [{ date: '2026-01-05', state: 'TX', gallons: 10 }],
    });
    expect(r.states.find(s => s.state === 'TX')?.taxPaidGallons).toBe(10);
  });
});
