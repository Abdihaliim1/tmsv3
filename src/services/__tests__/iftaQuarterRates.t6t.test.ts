import { describe, it, expect } from 'vitest';
import { getIFTARatesForQuarter } from '../iftaRates';

const t = (quarter: any, year: number, tx: number) => ({ quarter, year, rates: { TX: tx }, source: 's', effectiveDate: '' });

describe('T6t IFTA rate table per quarter (owner rule)', () => {
  it('uses the saved table for that quarter', () => {
    const profile = { iftaRateTables: { '2026-Q3': t('Q3', 2026, 0.2), '2026-Q4': t('Q4', 2026, 0.25) } };
    expect(getIFTARatesForQuarter(profile, 'Q3', 2026).rates.TX).toBe(0.2);
    expect(getIFTARatesForQuarter(profile, 'Q4', 2026).rates.TX).toBe(0.25);
  });
  it("does not use another quarter's rates", () => {
    const profile = { iftaRates: t('Q4', 2026, 0.25) };
    expect(getIFTARatesForQuarter(profile, 'Q4', 2026).rates.TX).toBe(0.25);
    const q1 = getIFTARatesForQuarter(profile, 'Q1', 2027);
    expect(q1.rates.TX).toBe(0);
    expect(q1.quarter).toBe('Q1');
    expect(q1.year).toBe(2027);
  });
  it('an old table with no quarter is still used', () => {
    expect(getIFTARatesForQuarter({ iftaRates: { rates: { TX: 0.2 } } as any }, 'Q2', 2026).rates.TX).toBe(0.2);
  });
});
