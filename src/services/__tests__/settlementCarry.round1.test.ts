import { describe, expect, it } from 'vitest';
import type { Driver, Load, Settlement } from '../../types';
import { getOpenCarry } from '../settlementCarry';
import { buildAddLoadsPlan } from '../settlementRulesT2';

const driver = {
  id: 'oo', type: 'OwnerOperator', payment: { type: 'percentage', percentage: 0.88, weeklyInsurance: 276.92 },
  deductionPreferences: { insurance: true },
} as Driver;
const week: Settlement = {
  type: 'driver', driverId: 'oo', id: 'current', status: 'pending',
  periodStart: '2026-10-05', periodEnd: '2026-10-06', loadIds: ['a'],
  grossPay: 250, deductions: { insurance: 276.92 }, netPay: 0, carryForwardAmount: 26.92,
};
const earlier: Settlement = {
  ...week, id: 'earlier', status: 'paid', periodStart: '2026-09-28', periodEnd: '2026-10-01',
};
const next: Settlement = {
  ...week, id: 'next', periodStart: '2026-10-12', periodEnd: '2026-10-13',
};
const load = (id: string, gross: number) => ({
  id, driverId: 'oo', status: 'delivered', deliveryDate: '2026-10-06', driverTotalGross: gross,
} as Load);
const append = (settlement: Settlement, gross: number, settlements: Settlement[] = []) =>
  buildAddLoadsPlan({ driver, settlement, settlements, allLoads: [load('a', settlement.grossPay), load('b', gross)], addedLoadIds: ['b'] });

describe('07. Recalculate pending balances when adding a load', () => {
  it('preserves the original deduction and source exactly once', () => {
    const incoming: Settlement = {
      ...week, grossPay: 1760, netPay: 1456.16, deductions: { insurance: 276.92, carryForward: 26.92 },
      carriedFromSettlementIds: ['earlier'], carryForwardAmount: 0,
    };
    const before = structuredClone(earlier);
    const updated = append(incoming, 100, [earlier, incoming]).updatedSettlement!;
    expect(updated).toMatchObject({
      grossPay: 1860, netPay: 1556.16, totalDeductions: 303.84,
      deductions: { insurance: 276.92, carryForward: 26.92 }, carriedFromSettlementIds: ['earlier'],
    });
    expect(getOpenCarry([earlier, updated], driver.id).amount).toBe(0);
    expect(earlier).toEqual(before);
  });

  it('replaces a deficit with the smaller remaining balance and requests confirmation', () => {
    const plan = append(week, 10);
    expect(plan.updatedSettlement).toMatchObject({ netPay: 0, carryForwardAmount: 16.92 });
    expect(plan.confirmation).toContain('$16.92');
    expect(getOpenCarry([plan.updatedSettlement!], driver.id).amount).toBe(16.92);
  });

  it('explicitly clears an old deficit on merge when extra pay covers it', () => {
    const plan = append(week, 100);
    expect(plan.updatedSettlement).toMatchObject({ netPay: 73.08, carryForwardAmount: 0 });
    expect(plan.confirmation).toBeUndefined();
    expect(week.carryForwardAmount).toBe(26.92);
  });

  it('refuses to change a balance that has already been taken by another week', () => {
    const consumer: Settlement = { ...next, status: 'paid', carriedFromSettlementIds: [week.id] };
    expect(append(week, 100, [week, consumer]).ok).toBe(false);
    expect(append(week, 100, [week, { ...consumer, status: 'void' }]).ok).toBe(true);
  });

  it('only takes earlier unconsumed weeks for this driver, even when backdating', () => {
    const voided: Settlement = { ...next, status: 'void', carriedFromSettlementIds: [earlier.id] };
    expect(getOpenCarry([earlier, week, next, voided], driver.id, '2026-10-05'))
      .toEqual({ ids: ['earlier'], amount: 26.92 });
  });
});

describe('07. Preserve legacy loads and reject incomplete balances', () => {
  const legacy: Settlement = {
    ...week, loadIds: [], loads: [{ loadId: 'a' }], grossPay: 1760, netPay: 1456.16,
    deductions: { insurance: 276.92, carryForward: 26.92 }, carriedFromSettlementIds: ['earlier'],
    carryForwardAmount: 0,
  };
  it('recovers the existing ID from a saved load snapshot before appending', () => {
    expect(append(legacy, 100).updatedSettlement).toMatchObject({
      loadIds: ['a', 'b'], netPay: 1556.16, deductions: { carryForward: 26.92 },
    });
  });
  it('does not recalculate from a partial list of loads', () => {
    const plan = buildAddLoadsPlan({ driver, settlement: legacy, allLoads: [load('b', 100)], addedLoadIds: ['b'] });
    expect(plan).toMatchObject({ ok: false, reason: expect.stringMatching(/load/i) });
    expect(plan.updatedSettlement).toBeUndefined();
  });
  it('does not silently erase a carry with no stored amount', () => {
    const incomplete = { ...legacy, deductions: { insurance: 276.92 } };
    expect(append(incomplete, 100).ok).toBe(false);
  });
});
