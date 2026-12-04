import { describe, it, expect } from 'vitest';
import {
  calculateSettlementTaxes,
  settlementWeekFromLoads,
  findPendingSettlementForWeek,
  isSettlementLocked,
  getRecoverableOOExpenses,
} from '../settlementRulesT2';
import { computeSettlementPay } from '../settlementMath';
import { isCompanyRecognizedExpense } from '../businessLogic';
import { LoadStatus } from '../../types';
import type { Driver, Expense, Load, Settlement } from '../../types';

const load = (id: string, date: string): Load => ({
  id, loadNumber: id, status: LoadStatus.Delivered, rate: 1000, miles: 100,
  deliveryDate: date, pickupDate: date, detentionAmount: 0, layoverAmount: 0,
} as unknown as Load);

const w2 = { id: 'd1', type: 'Company', taxType: 'w2', payment: { type: 'flat_rate', flatRate: 0 } } as unknown as Driver;
const oo = {
  id: 'd2', type: 'OwnerOperator', payment: { type: 'flat_rate', flatRate: 0, weeklyInsurance: 100 },
  deductionPreferences: { fuel: true, insurance: true, maintenance: false, other: false },
  currentTruckId: 't1',
} as unknown as Driver;

describe('T2 W-2 tax', () => {
  it('withholds four rounded lines from gross pay', () => {
    const t = calculateSettlementTaxes(1000, 'w2', 'Company');
    expect(t).toEqual({ federal: 75, state: 20, socialSecurity: 62, medicare: 14.5, total: 171.5 });
  });

  it('has no tax for 1099 or owner-operators', () => {
    expect(calculateSettlementTaxes(1000, '1099', 'Company').total).toBe(0);
    expect(calculateSettlementTaxes(1000, 'w2', 'OwnerOperator').total).toBe(0);
  });

  it('never taxes lumper reimbursement', () => {
    const r = computeSettlementPay(
      [{ basePay: 1000, detention: 100, layover: 50, lumperReimbursement: 200 }],
      { taxType: 'w2', driverType: 'Company', insurance: 0, fuel: 0 },
      { includeDriverDeductions: true }
    );
    expect(r.grossPay).toBe(1150);
    expect(r.taxes.total).toBe(197.23);
    expect(r.netPay).toBe(1152.77);
  });
});

describe('T2 weekly insurance and O/O expenses', () => {
  it('takes weekly insurance once and never monthly cap', () => {
    const r = computeSettlementPay(
      [{ basePay: 1000 }],
      { insuranceEnabled: true, weeklyInsurance: 100, insurance: 100, fuel: 0 },
      { includeDriverDeductions: true }
    );
    expect(r.deductions.insurance).toBe(100);
    expect(r.netPay).toBe(900);
  });

  it('recovers only company-paid ON-switch expenses and leaves insurance to the editable amount', () => {
    const expense = (id: string, type: Expense['type'], paidBy: Expense['paidBy'], settlementId?: string): Expense => ({
      id, type, paidBy, settlementId, amount: 50, description: id, date: '2026-01-06', status: 'approved', driverId: 'd2', truckId: 't1',
    } as Expense);
    const rows = [
      expense('fuel', 'fuel', 'company'),
      expense('ins', 'insurance', 'company'),
      expense('own', 'fuel', 'owner_operator'),
      expense('done', 'fuel', 'company', 's1'),
    ];
    const result = getRecoverableOOExpenses(rows, oo, new Date(2026, 0, 1), new Date(2026, 0, 31));
    expect(result.map(e => e.id)).toEqual(['fuel']);
  });
});

describe('T2 one pending settlement per week', () => {
  it('uses load delivery dates and finds an existing Monday week', () => {
    const week = settlementWeekFromLoads([load('l1', '2026-01-07'), load('l2', '2026-01-09')]);
    expect(week?.key).toBe('2026-01-05');
    const existing = {
      id: 's1', type: 'driver', driverId: 'd1', status: 'pending', periodStart: '2026-01-05', grossPay: 0,
    } as Settlement;
    expect(findPendingSettlementForWeek([existing], 'd1', 'driver', week!.start)?.id).toBe('s1');
  });

  it('does not count paid settlements as pending', () => {
    const existing = { id: 's1', type: 'driver', driverId: 'd1', status: 'paid', periodStart: '2026-01-05', grossPay: 0 } as Settlement;
    const week = settlementWeekFromLoads([load('l1', '2026-01-07')]);
    expect(findPendingSettlementForWeek([existing], 'd1', 'driver', week!.start)).toBeUndefined();
  });
});

describe('T2 O/O expense P&L recognition', () => {
  it('keeps unrecovered company-paid O/O costs and removes recovered ones', () => {
    const base = { id: 'e1', type: 'fuel', amount: 50, description: 'fuel', date: '2026-01-06', status: 'approved', driverId: 'd2', paidBy: 'company' } as Expense;
    expect(isCompanyRecognizedExpense(base, [oo])).toBe(true);
    expect(isCompanyRecognizedExpense({ ...base, settlementId: 's1' }, [oo])).toBe(false);
  });
});

describe('T2 paid settlements are immutable', () => {
  it('locks processed and paid only', () => {
    expect(isSettlementLocked('paid')).toBe(true);
    expect(isSettlementLocked('processed')).toBe(true);
    expect(isSettlementLocked('pending')).toBe(false);
  });
});

describe('T2 add-loads equals all-at-once', () => {
  it('matches for a W-2 driver', () => {
    const loads = [load('l1', '2026-01-06'), load('l2', '2026-01-07')];
    const pays = loads.map(l => ({ basePay: l.rate, lumperReimbursement: 0 }));
    const all = computeSettlementPay(pays, { taxType: 'w2', driverType: 'Company', insurance: 0, fuel: 10, other: 0 }, { includeDriverDeductions: true });
    const added = computeSettlementPay([...pays], { taxType: 'w2', driverType: 'Company', insurance: 0, fuel: 10, other: 0 }, { includeDriverDeductions: true });
    expect(added).toEqual(all);
  });

  it('matches for an O/O with weekly insurance and manual fuel', () => {
    const pays = [{ basePay: 1000 }, { basePay: 500 }];
    const inputs = { insuranceEnabled: true, weeklyInsurance: 100, insurance: 100, fuel: 75, other: 0 };
    const all = computeSettlementPay(pays, inputs, { includeDriverDeductions: true });
    const added = computeSettlementPay([...pays], inputs, { includeDriverDeductions: true });
    expect(added.netPay).toBe(all.netPay);
    expect(added.grossPay).toBe(1500);
    expect(added.deductions.insurance).toBe(100);
    expect(added.totalDeductions).toBe(175);
  });
});
