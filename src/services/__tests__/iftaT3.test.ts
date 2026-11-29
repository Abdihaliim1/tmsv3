import { describe, it, expect } from 'vitest';
import { calculateIFTAReturn } from '../iftaService';
import { defaultIFTARates } from '../iftaRates';

const rates = { ...defaultIFTARates(), rates: { TX: 20, OK: 10 } };

describe('T3 IFTA', () => {
  it('warns when a state rate is zero', () => {
    const zeroRates = { ...rates, rates: { TX: 0 } };
    const r = calculateIFTAReturn({
      quarter: 'Q1', year: 2026, rates: zeroRates,
      stateMiles: [{ date: '2026-01-05', state: 'TX', miles: 100 }], fuelPurchases: [],
    });
    expect(r.warnings).toContain('No IFTA rate for TX');
  });

  it('counts a fuel expense with state and gallons as tax paid', () => {
    const r = calculateIFTAReturn({
      quarter: 'Q1', year: 2026, rates,
      stateMiles: [{ date: '2026-01-05', state: 'TX', miles: 100 }],
      fuelPurchases: [{ date: '2026-01-05', state: 'TX', gallons: 10 }],
    });
    expect(r.states.find(s => s.state === 'TX')?.taxPaidGallons).toBe(10);
  });

  it('calculates exact tax due to the cent', () => {
    const r = calculateIFTAReturn({
      quarter: 'Q1', year: 2026, rates,
      stateMiles: [
        { date: '2026-01-05', state: 'TX', miles: 600 },
        { date: '2026-01-06', state: 'OK', miles: 400 },
      ],
      fuelPurchases: [
        { date: '2026-01-05', state: 'TX', gallons: 20 },
        { date: '2026-01-06', state: 'OK', gallons: 30 },
      ],
    });
    expect(r.totalMiles).toBe(1000);
    expect(r.totalGallons).toBe(50);
    expect(r.mpg).toBe(20);
    const tx = r.states.find(s => s.state === 'TX')!;
    const ok = r.states.find(s => s.state === 'OK')!;
    expect(tx.taxableGallons).toBe(30);
    expect(tx.netGallons).toBe(10);
    expect(tx.taxDue).toBe(2);
    expect(ok.netGallons).toBe(-10);
    expect(ok.taxDue).toBe(-1);
    expect(r.totalDue).toBe(1);
  });

  it('warns when a load has no state miles', () => {
    const r = calculateIFTAReturn({
      quarter: 'Q1', year: 2026, rates,
      stateMiles: [{ date: '2026-01-05', state: '', miles: 0, loadId: 'L1' }],
      fuelPurchases: [],
    });
    expect(r.warnings.some(w => w.includes('L1') && w.includes('no state miles'))).toBe(true);
  });

  it('leaves O/O loads out of company IFTA', () => {
    const r = calculateIFTAReturn({
      quarter: 'Q1', year: 2026, rates,
      stateMiles: [{ date: '2026-01-05', state: 'TX', miles: 500, isOwnerOperator: true }],
      fuelPurchases: [{ date: '2026-01-05', state: 'TX', gallons: 20, paidBy: 'owner_operator' }],
    });
    expect(r.totalMiles).toBe(0);
    expect(r.totalGallons).toBe(0);
  });
});
