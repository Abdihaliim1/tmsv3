import { describe, it, expect } from 'vitest';
import { buildSettlementTotals, buildAddLoadsPlan, isSettlementLocked } from '../settlementRulesT2';
import { LoadStatus } from '../../types';
import type { Driver, Load } from '../../types';

const load = (id: string, date = '2026-01-06', rate = 1000): Load => ({
  id, loadNumber: id, status: LoadStatus.Delivered, rate, miles: 100,
  deliveryDate: date, pickupDate: date, detentionAmount: 0, layoverAmount: 0,
} as unknown as Load);

const w2 = { id: 'd1', type: 'Company', taxType: 'w2', payment: { type: 'flat_rate', flatRate: 500 } } as unknown as Driver;
const oo = {
  id: 'd2', type: 'OwnerOperator', payment: { type: 'flat_rate', flatRate: 1000, weeklyInsurance: 100 },
  deductionPreferences: { fuel: true, insurance: true, maintenance: false, other: false },
} as unknown as Driver;
const dispatcher = {
  id: 'e1', firstName: 'Dis', lastName: 'Patcher', dispatcherCommissionType: 'percentage',
  dispatcherCommissionRate: 10, commissionBase: 'linehaul',
} as const;

describe('T2b buildSettlementTotals', () => {
  it('matches all-at-once for a W-2 driver', () => {
    const all = buildSettlementTotals({
      type: 'driver', driver: w2, loads: [load('l1'), load('l2')], taxType: 'w2',
      manualDeductions: { fuel: 25, insurance: 0, other: 0 },
    });
    const existing = buildSettlementTotals({
      type: 'driver', driver: w2, loads: [load('l1')], taxType: 'w2',
      manualDeductions: { fuel: 25, insurance: 0, other: 0 },
    });
    const added = buildSettlementTotals({
      type: 'driver', driver: w2, loads: [load('l1'), load('l2')], taxType: 'w2',
      manualDeductions: { fuel: 25, insurance: 0, other: 0 },
      recoveredExpenses: existing.recoveredExpenses,
      recoveryLoadIds: ['l2'],
    });
    expect(added.netPay).toBe(all.netPay);
    expect(added.grossPay).toBe(all.grossPay);
    expect(added.taxes.total).toBe(all.taxes.total);
  });

  it('keeps saved manual fuel and weekly insurance on add for an O/O', () => {
    const savedManual = { fuel: 50, insurance: 100, other: 0 };
    const all = buildSettlementTotals({
      type: 'driver', driver: oo, loads: [load('l1'), load('l2')], taxType: '1099',
      manualDeductions: savedManual, insuranceEnabled: true, weeklyInsurance: 100,
    });
    const added = buildSettlementTotals({
      type: 'driver', driver: oo, loads: [load('l1'), load('l2')], taxType: '1099',
      manualDeductions: savedManual, insuranceEnabled: true, weeklyInsurance: 100,
      recoveredExpenses: [], recoveryLoadIds: ['l2'],
    });
    expect(added.netPay).toBe(all.netPay);
    expect(added.deductions.fuel).toBe(50);
    expect(added.deductions.insurance).toBe(100);
  });

  it('recomputes dispatcher commission instead of driver pay', () => {
    const result = buildSettlementTotals({
      type: 'dispatcher', dispatcher: dispatcher as never, loads: [load('l1', '2026-01-06', 1000)],
      manualDeductions: { fuel: 50, insurance: 0, other: 0 },
    });
    expect(result.grossPay).toBe(100);
    expect(result.deductions.fuel).toBe(0);
    expect(result.taxes.total).toBe(0);
    expect(result.netPay).toBe(100);
  });

  it('updates period dates and per-load snapshots', () => {
    const result = buildSettlementTotals({
      type: 'driver', driver: w2, loads: [load('l1', '2026-01-05'), load('l2', '2026-01-11')], taxType: 'w2',
    });
    expect(result.periodStart).toBe('2026-01-05');
    expect(result.periodEnd).toBe('2026-01-11');
    expect(result.loads.map(l => l.loadId)).toEqual(['l1', 'l2']);
  });
});

describe('T2b add-loads plan', () => {
  const settlement = {
    id: 's1', type: 'driver', driverId: 'd1', status: 'pending', loadIds: ['l1'], grossPay: 500,
    taxType: 'w2', deductions: { fuel: 50 }, periodStart: '2026-01-05', periodEnd: '2026-01-11',
  } as never;

  it('links added loads and rebuilds totals with saved deductions', () => {
    const plan = buildAddLoadsPlan({
      settlement, allLoads: [load('l1'), load('l2')], addedLoadIds: ['l2'], driver: w2,
    });
    expect(plan.ok).toBe(true);
    expect(plan.linkFields).toEqual([{ loadId: 'l2', fields: { settlementId: 's1', settlementNumber: undefined } }]);
    expect(plan.updatedSettlement?.deductions?.fuel).toBe(50);
    expect(plan.updatedSettlement?.grossPay).toBe(1000);
  });

  it('refuses a load already on another settlement', () => {
    const plan = buildAddLoadsPlan({
      settlement, allLoads: [load('l1'), { ...load('l2'), settlementId: 'other' } as Load],
      addedLoadIds: ['l2'], driver: w2,
    });
    expect(plan.ok).toBe(false);
    expect(plan.reason).toContain('another settlement');
  });

  it('refuses a paid settlement', () => {
    const plan = buildAddLoadsPlan({
      settlement: { ...settlement, status: 'paid' } as never,
      allLoads: [load('l1'), load('l2')], addedLoadIds: ['l2'], driver: w2,
    });
    expect(plan.ok).toBe(false);
  });
});

describe('T2b locks', () => {
  it('refuses paid settlements in the same guard used by update/delete', () => {
    expect(isSettlementLocked('paid')).toBe(true);
    expect(isSettlementLocked('processed')).toBe(true);
  });
});
