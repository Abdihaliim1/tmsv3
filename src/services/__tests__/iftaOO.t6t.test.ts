import { describe, it, expect } from 'vitest';
import { calculateIFTAReturn } from '../iftaService';
import { defaultIFTARates } from '../iftaRates';

describe('T6t O/O loads are not company IFTA, whoever owns the truck', () => {
  it('O/O driver in a company truck is left out; company driver counts', () => {
    const r = calculateIFTAReturn({
      quarter: 'Q4', year: 2026, rates: defaultIFTARates(),
      stateMiles: [
        { date: '2026-11-10', state: 'TX', miles: 500, status: 'delivered', isCompanyTruck: true },
        { date: '2026-11-11', state: 'OK', miles: 300, status: 'delivered', isOwnerOperator: true, isCompanyTruck: true },
      ],
      fuelPurchases: [
        { date: '2026-11-10', state: 'TX', gallons: 80, paidBy: 'company' },
        { date: '2026-11-11', state: 'OK', gallons: 50, paidBy: 'company', isOwnerOperator: true },
      ],
    } as never);
    expect(r.states.map(s => s.state)).toEqual(['TX']);
    expect(r.states[0].taxableMiles).toBe(500);
    expect(r.states[0].taxPaidGallons).toBe(80);
  });
});
