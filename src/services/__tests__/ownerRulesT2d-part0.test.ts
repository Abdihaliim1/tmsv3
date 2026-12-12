import { describe, it, expect } from 'vitest';
import { buildSettlementTotals, buildAddLoadsPlan, deriveManualEntries } from '../settlementRulesT2';
import { LoadStatus } from '../../types';
import type { Driver, Expense, Load, Settlement } from '../../types';

const load = (id: string, date: string): Load => ({
  id, loadNumber: id, status: LoadStatus.Delivered, rate: 1000, miles: 100,
  deliveryDate: date, pickupDate: date, detentionAmount: 0, layoverAmount: 0,
} as unknown as Load);
const exp = (id: string, type: Expense['type'], date: string, patch: Partial<Expense> = {}): Expense => ({
  id, type, amount: 80, description: id, date, status: 'approved', paidBy: 'company', driverId: 'd2', ...patch,
} as Expense);
const oo = {
  id: 'd2', type: 'OwnerOperator', payment: { type: 'flat_rate', flatRate: 1000 },
  deductionPreferences: { fuel: true, insurance: false, maintenance: true, other: true },
} as unknown as Driver;
const entries = { insurance: 0, fuel: 0, dispatch: 0, cashAdvance: 0, other: 0, tonu: 0, layover: 0, detention: 0 };

describe('Part 0 add-loads uses the full week', () => {
  it('recovers a Sunday expense outside the load dates', () => {
    const all = buildSettlementTotals({
      type: 'driver', driver: oo, loads: [load('l1', '2026-01-06'), load('l2', '2026-01-08')],
      expenses: [exp('e1', 'fuel', '2026-01-10')], manualEntries: entries,
      periodStart: '2026-01-05', periodEnd: '2026-01-11',
    });
    const plan = buildAddLoadsPlan({
      settlement: {
        id: 's1', type: 'driver', driverId: 'd2', status: 'pending', loadIds: ['l1'],
        manualEntries: entries, recoveredExpenses: [], periodStart: '2026-01-05', periodEnd: '2026-01-11', grossPay: 0,
      } as Settlement,
      allLoads: [load('l1', '2026-01-06'), load('l2', '2026-01-08')],
      addedLoadIds: ['l2'], driver: oo,
      expenses: [exp('e1', 'fuel', '2026-01-10')],
    });
    expect(all.deductions?.fuel).toBe(80);
    expect(plan.updatedSettlement?.deductions?.fuel).toBe(80);
  });
});

describe('Part 0 legacy maintenance mapping', () => {
  it('keeps manual other and recovered repairs separate', () => {
    const settlement = {
      id: 's1', type: 'driver', driverId: 'd2', status: 'pending', loadIds: ['l1'],
      deductions: { other: 30, repairs: 200, fuel: 0, insurance: 0, dispatch: 0, cashAdvance: 0 },
      recoveredExpenses: [{ expenseId: 'm1', description: 'repair', amount: 200, date: '2026-01-06' }],
      periodStart: '2026-01-05', periodEnd: '2026-01-11', grossPay: 0,
    } as Settlement;
    expect(deriveManualEntries(settlement, [exp('m1', 'maintenance', '2026-01-06', { amount: 200 })]).other).toBe(30);
    const plan = buildAddLoadsPlan({
      settlement, allLoads: [load('l1', '2026-01-06'), load('l2', '2026-01-08')],
      addedLoadIds: ['l2'], driver: oo,
      expenses: [exp('m1', 'maintenance', '2026-01-06', { amount: 200, settlementId: 's1' })],
    });
    expect(plan.updatedSettlement?.deductions?.other).toBe(30);
    expect(plan.updatedSettlement?.deductions?.repairs).toBe(200);
  });
});

describe('Part 0 already recovered', () => {
  it('never recovers an expense that already has a settlementId', () => {
    const result = buildSettlementTotals({
      type: 'driver', driver: oo, loads: [load('l1', '2026-01-06')],
      expenses: [exp('e1', 'fuel', '2026-01-06', { settlementId: 's0' })], manualEntries: entries,
      periodStart: '2026-01-05', periodEnd: '2026-01-11',
    });
    expect(result.recoveredExpenses).toEqual([]);
    expect(result.deductions?.fuel).toBe(0);
  });
});
