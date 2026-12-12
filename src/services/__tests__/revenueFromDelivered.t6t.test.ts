import { describe, it, expect } from 'vitest';
import { calculatePeriodFinancials } from '../businessLogic';

const load = (id: string, status: string, rate: number) => ({ id, loadNumber: id, status, rate, grandTotal: rate, miles: 500, pickupDate: '2026-12-07', deliveryDate: '2026-12-08' });

describe('T6t owner decision: revenue counts from Delivered, not In transit', () => {
  it('December P&L: a delivered $2,000 load counts; an in-transit $3,000 load does not', () => {
    const r = calculatePeriodFinancials({
      loads: [load('D', 'delivered', 2000), load('T', 'in_transit', 3000)] as never[],
      expenses: [], settlements: [], invoices: [], drivers: [], employees: [],
      periodStart: new Date(2026, 11, 1), periodEnd: new Date(2026, 11, 31, 23, 59, 59),
    });
    expect(r.revenue).toBe(2000);
  });
});
