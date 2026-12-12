/**
 * Owner rule (month close, Codex 05): a cost the company paid for an owner operator in
 * January and took back in a February settlement stays a January cost; the take-back counts
 * in February. A closed January never changes because of the later recovery.
 */
import { describe, expect, it } from 'vitest';
import { calculatePeriodFinancials, periodCompanyExpenseRows } from '../businessLogic';
import { buildUnitOperatingRows } from '../unitOperating';

const oo = { id: 'O1', firstName: 'Olivia', lastName: 'Owner', employeeType: 'owner_operator', type: 'OwnerOperator', status: 'active', truckId: 'T9' } as any;
const fuel = { id: 'F1', type: 'fuel', category: 'fuel', amount: 350, date: '2026-01-28', driverId: 'O1', truckId: 'T9', paidBy: 'company', status: 'approved', description: 'O1 fuel' } as any;
const febSettlement = { id: 'S2', settlementNumber: 'ST-2026-1009', type: 'driver', driverId: 'O1', status: 'pending', periodStart: '2026-02-02', periodEnd: '2026-02-08', recoveredExpenses: [{ expenseId: 'F1', amount: 350, description: 'O1 fuel' }] } as any;
const jan = { periodStart: new Date(2026, 0, 1), periodEnd: new Date(2026, 0, 31, 23, 59, 59, 999) };
const feb = { periodStart: new Date(2026, 1, 1), periodEnd: new Date(2026, 1, 28, 23, 59, 59, 999) };
const pnl = (expenses: any[], settlements: any[], p: typeof jan) =>
  calculatePeriodFinancials({ loads: [], expenses, settlements, invoices: [], drivers: [oo], ...p, trucks: [] });
const units = (expenses: any[], settlements: any[], p: typeof jan) =>
  buildUnitOperatingRows({ loads: [], trucks: [{ id: 'T9', number: '901', ownership: 'owned' } as any], expenses, drivers: [oo], employees: [oo], settlements, invoices: [], factoringCompanies: [], ...p });

describe('R3-05 a later recovery counts in its own month', () => {
  it('January: before and after the February settlement, net is -350 (January does not change)', () => {
    expect(pnl([fuel], [], jan).netProfit).toBe(-350);
    expect(pnl([{ ...fuel, settlementId: 'S2' }], [febSettlement], jan).netProfit).toBe(-350);
  });
  it('February: the take-back counts there, +350', () => {
    expect(pnl([{ ...fuel, settlementId: 'S2' }], [febSettlement], feb).netProfit).toBe(350);
    const rows = periodCompanyExpenseRows([{ ...fuel, settlementId: 'S2' }], [oo], [febSettlement], feb.periodStart, feb.periodEnd);
    expect(rows).toEqual([expect.objectContaining({ id: 'F1#taken-back', amount: -350, date: '2026-02-08', description: expect.stringContaining('ST-2026-1009') })]);
  });
  it('same month (settlement also in January): cost and take-back cancel out, net 0 as before', () => {
    const janSettlement = { ...febSettlement, periodStart: '2026-01-26', periodEnd: '2026-01-31' };
    expect(pnl([{ ...fuel, settlementId: 'S2' }], [janSettlement], jan).netProfit).toBe(0);
  });
  it('Unit Operating agrees with the P&L in both months, on truck 901', () => {
    const exps = [{ ...fuel, settlementId: 'S2' }];
    for (const [p, net] of [[jan, -350], [feb, 350]] as const) {
      const r = units(exps, [febSettlement], p);
      expect(r.totals.net).toBe(net);
      expect(r.rows.find(x => x.id === 'T9')?.net).toBe(net);
    }
  });
  it('a recovery whose settlement is not loaded keeps the old treatment (left out)', () => {
    expect(pnl([{ ...fuel, settlementId: 'GONE' }], [], jan).netProfit).toBe(0);
  });
});
