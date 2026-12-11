import { describe, expect, it } from 'vitest';
import type { Driver, Load } from '../../types';
import { computeStoredDriverPayFields, calculateDriverPay, formatDriverPayRate } from '../businessLogic';
import { buildNormalizedPaymentSave } from '../driverPaymentNormalize';
import { tripDriverPay } from '../tripStatus';
import { buildSettlementTotals } from '../settlementRulesT2';

const load = {
  id: 'l', status: 'delivered', rate: 2000, miles: 500, driverId: 'd',
  deliveryDate: '2026-10-05', dispatcherCommissionAmount: 200,
} as Load;

describe('Owner driver pay (15)', () => {
  it.each(['per_mile', 'flat_rate', 'percentage'] as const)('overrides a prior %s rate on save and at delivery', type => {
    const payment = { type, ownerDriver: true, deductDispatchFee: true, perMileRate: 0.65, flatRate: 300, percentage: 0.35 };
    const driver = { id: 'd', type: 'Company', payment } as Driver;
    expect(computeStoredDriverPayFields(load, driver).driverTotalGross).toBe(2000);
    expect(formatDriverPayRate(driver)).toBe('100%');
    expect(buildNormalizedPaymentSave(type, payment, 35)).toMatchObject({
      payment: { type: 'percentage', percentage: 1, perMileRate: 0, flatRate: 0, ownerDriver: true, deductDispatchFee: true },
      payType: 'percentage', payPercentage: 1, payRate: 100, rateOrSplit: 100,
    });
  });

  it('corrects stale mileage on unsettled loads, preserves settled pay and takes dispatch once', () => {
    const driver = { id: 'd', type: 'Company', payment: {
      type: 'per_mile', perMileRate: 0.65, ownerDriver: true, deductDispatchFee: true,
    } } as Driver;
    const old = { ...load, driverBasePay: 325, driverTotalGross: 325 };
    const built = buildSettlementTotals({ type: 'driver', driver, loads: [old], taxType: 'w2',
      expenses: [], periodStart: '2026-10-05', periodEnd: '2026-10-11' });
    expect(built).toMatchObject({ grossPay: 2000, taxes: { total: 0 }, deductions: { ownerDispatchFee: 200 }, netPay: 1800 });
    expect(built.loads[0].payBase).toBe(2000);
    expect(calculateDriverPay(old, driver)).toBe(2000);
    expect(calculateDriverPay({ ...old, settlementId: 'settled' }, driver)).toBe(325);
  });
});


it('shows the owner rate on a trip with stale mileage pay, including a mix of settled and open loads', () => {
  const owner = { id: 'd', type: 'Company', payment: { ownerDriver: true, type: 'per_mile', perMileRate: 0.65 } } as Driver;
  const open = { ...load, driverTotalGross: 325 };
  const settled = { ...open, id: 'old', settlementId: 'paid' };
  expect(tripDriverPay({}, [open], [owner])).toBe(2000);
  expect(tripDriverPay({ driverPay: 650 }, [open, settled], [owner])).toBe(2325);
  expect(tripDriverPay({ driverPay: 400 }, [settled], [owner])).toBe(400);
  expect(tripDriverPay({ driverPay: 400 }, [open], [])).toBe(400);
  expect(open.driverTotalGross).toBe(325);
});
