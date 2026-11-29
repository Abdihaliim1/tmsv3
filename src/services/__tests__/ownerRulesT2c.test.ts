import { describe, it, expect } from 'vitest';
import {
  buildSettlementTotals, buildAddLoadsPlan, deriveManualEntries, assertSettlementMutable,
} from '../settlementRulesT2';
import { LoadStatus } from '../../types';
import type { Driver, Expense, Load, Settlement } from '../../types';

const load = (id: string, patch: Partial<Load> = {}): Load => ({
  id, loadNumber: id, status: LoadStatus.Delivered, rate: 1000, miles: 100,
  deliveryDate: '2026-01-06', pickupDate: '2026-01-06', detentionAmount: 0, layoverAmount: 0,
  ...patch,
} as unknown as Load);
const exp = (id: string, amount: number, patch: Partial<Expense> = {}): Expense => ({
  id, type: 'fuel', amount, description: id, date: '2026-01-06', status: 'approved',
  paidBy: 'company', driverId: 'd2', ...patch,
} as Expense);
const oo = {
  id: 'd2', type: 'OwnerOperator', payment: { type: 'flat_rate', flatRate: 1000, weeklyInsurance: 100 },
  deductionPreferences: { fuel: true, insurance: false, maintenance: false, other: false },
} as unknown as Driver;
const entries = { insurance: 0, fuel: 0, dispatch: 0, cashAdvance: 0, other: 0, tonu: 0, layover: 0, detention: 0 };

describe('T2c recovered fuel is not doubled', () => {
  it('$80 fuel: add-loads equals all-at-once with fuel 80', () => {
    const all = buildSettlementTotals({
      type: 'driver', driver: oo, loads: [load('l1'), load('l2')],
      expenses: [exp('e1', 80, { loadId: 'l1' })], manualEntries: entries,
    });
    const first = buildSettlementTotals({
      type: 'driver', driver: oo, loads: [load('l1')],
      expenses: [exp('e1', 80, { loadId: 'l1' })], manualEntries: entries,
    });
    const plan = buildAddLoadsPlan({
      settlement: {
        id: 's1', type: 'driver', driverId: 'd2', status: 'pending', loadIds: ['l1'],
        grossPay: first.grossPay, deductions: first.deductions, manualEntries: entries,
        recoveredExpenses: first.recoveredExpenses, periodStart: '2026-01-06', periodEnd: '2026-01-06',
      } as Settlement,
      allLoads: [load('l1'), load('l2')], addedLoadIds: ['l2'], driver: oo,
      expenses: [exp('e1', 80, { loadId: 'l1', settlementId: 's1' })],
    });
    expect(all.deductions?.fuel).toBe(80);
    expect(plan.updatedSettlement?.deductions?.fuel).toBe(80);
    expect(plan.updatedSettlement?.netPay).toBe(all.netPay);
  });

  it('recovers an expense with no loadId equally', () => {
    const all = buildSettlementTotals({
      type: 'driver', driver: oo, loads: [load('l1'), load('l2')],
      expenses: [exp('e1', 80)], manualEntries: entries,
    });
    const first = buildSettlementTotals({
      type: 'driver', driver: oo, loads: [load('l1')],
      expenses: [exp('e1', 80)], manualEntries: entries,
    });
    const plan = buildAddLoadsPlan({
      settlement: {
        id: 's1', type: 'driver', driverId: 'd2', status: 'pending', loadIds: ['l1'],
        deductions: first.deductions, manualEntries: entries, recoveredExpenses: first.recoveredExpenses,
        periodStart: '2026-01-06', periodEnd: '2026-01-06', grossPay: 0,
      } as Settlement,
      allLoads: [load('l1'), load('l2')], addedLoadIds: ['l2'], driver: oo,
      expenses: [exp('e1', 80, { settlementId: 's1' })],
    });
    expect(plan.updatedSettlement?.deductions?.fuel).toBe(80);
    expect(plan.updatedSettlement?.netPay).toBe(all.netPay);
  });
});

describe('T2c manual entries and pay rules', () => {
  it('adds manual TONU to gross pay', () => {
    const result = buildSettlementTotals({
      type: 'driver', driver: oo, loads: [load('l1')], manualEntries: { ...entries, tonu: 150 },
    });
    expect(result.grossPay).toBe(1150);
  });

  it('does not double accessorials for percentage drivers', () => {
    const pct = { id: 'd3', type: 'Company', payment: { type: 'percentage', percentage: 50 } } as unknown as Driver;
    const result = buildSettlementTotals({
      type: 'driver', driver: pct, loads: [load('l1', { detentionAmount: 300 })], manualEntries: entries,
    });
    expect(result.grossPay).toBe(650);
    expect(result.loads[0].detention).toBe(0);
  });

  it('uses saved driverTotalGross', () => {
    const result = buildSettlementTotals({
      type: 'driver', driver: oo, loads: [load('l1', { driverTotalGross: 777 })], manualEntries: entries,
    });
    expect(result.grossPay).toBe(777);
  });
});

describe('T2c legacy manual entries', () => {
  it('keeps manual fuel and does not double recovered fuel', () => {
    const settlement = {
      id: 's1', type: 'driver', driverId: 'd2', status: 'pending', loadIds: ['l1'],
      deductions: { fuel: 130, insurance: 0, other: 0, dispatch: 0, cashAdvance: 0 },
      recoveredExpenses: [{ expenseId: 'e1', description: 'fuel', amount: 80, date: '2026-01-06' }],
      periodStart: '2026-01-06', periodEnd: '2026-01-06', grossPay: 0,
    } as Settlement;
    expect(deriveManualEntries(settlement, [exp('e1', 80)]).fuel).toBe(50);
    const plan = buildAddLoadsPlan({
      settlement, allLoads: [load('l1'), load('l2')], addedLoadIds: ['l2'], driver: oo,
      expenses: [exp('e1', 80, { loadId: 'l1', settlementId: 's1' }), exp('e2', 80, { loadId: 'l2' })],
    });
    expect(plan.updatedSettlement?.deductions?.fuel).toBe(130);
  });
});

describe('T2c locks throw', () => {
  it('throws the exact message for paid and processed', () => {
    expect(() => assertSettlementMutable('paid')).toThrow('Processed or paid settlements cannot be changed.');
    expect(() => assertSettlementMutable('processed')).toThrow('Processed or paid settlements cannot be changed.');
  });
});
