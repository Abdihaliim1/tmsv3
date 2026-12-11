import { describe, it, expect, vi } from 'vitest';
// The P&L is the reference. Make it one cent away from the sum of the rounded units, as
// happened in July, September and October of the L10 year test, and check the units follow.
const h = vi.hoisted(() => ({ shift: 0 }));
vi.mock('../businessLogic', async (orig) => {
  const m: any = await orig();
  return { ...m, calculatePeriodFinancials: (i: any) => { const r = m.calculatePeriodFinancials(i); return { ...r, netProfit: Math.round((r.netProfit + h.shift) * 100) / 100 }; } };
});
import { buildUnitOperatingRows } from '../unitOperating';
import { calculatePeriodFinancials } from '../businessLogic';

const trucks = ['t1', 't2'].map((id, i) => ({ id, number: `10${i + 1}`, ownership: 'owned' }));
const loads = trucks.map((t, i) => ({ id: `l${i}`, loadNumber: `L${i}`, status: 'delivered', rate: 1000, grandTotal: 1000, miles: 500, pickupDate: '2026-07-10', deliveryDate: '2026-07-11', truckId: t.id }));
const input = { loads, trucks, expenses: [], drivers: [], employees: [], settlements: [], invoices: [], factoringCompanies: [], periodStart: new Date(2026, 6, 1), periodEnd: new Date(2026, 6, 31, 23, 59, 59), accrueUnfactoredFactoring: false } as never;

describe('T6t units add up to the P&L to the cent (tester: 3 months off by $0.01)', () => {
  it('a 1 cent rounding gap goes to Unassigned; units total equals the P&L', () => {
    for (const shift of [0.01, -0.01, 0.02]) {
      h.shift = shift;
      const units = buildUnitOperatingRows(input);
      expect(units.totals.net).toBe(calculatePeriodFinancials(input).netProfit);
      expect(units.rows.find(r => r.id === 'unassigned')?.net).toBe(shift);
    }
  });
  it('a real difference (more than a few cents) is never hidden', () => {
    h.shift = 5;
    const units = buildUnitOperatingRows(input);
    expect(units.totals.net).not.toBe(calculatePeriodFinancials(input).netProfit);
  });
});
