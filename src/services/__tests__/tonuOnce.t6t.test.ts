import { describe, it, expect } from 'vitest';
import { LoadStatus } from '../../types';
import { buildSettlementTotals, driverLoadPay } from '../settlementRulesT2';
import { computeStoredDriverPayFields, resolveDispatcherCommission, isTonuLoad, calculateDriverPay } from '../businessLogic';

const entries = { insurance: 0, fuel: 0, dispatch: 0, cashAdvance: 0, other: 0, tonu: 0, layover: 0, detention: 0 };
const perMile = { id: 'd1', type: 'Company', payment: { type: 'per_mile', perMileRate: 0.6, fuelSurcharge: false } } as never;
const pct = { id: 'd2', type: 'Company', payment: { type: 'percentage', percentage: 25, fuelSurcharge: false } } as never;
const tonu = (patch: Record<string, unknown> = {}) => ({ id: 't1', loadNumber: 'T1', status: LoadStatus.TONU, rate: 0, tonuFee: 250, miles: 500, deliveryDate: '2026-12-04', pickupDate: '2026-12-04', ...patch } as never);
const gross = (load: never, driver: never) => buildSettlementTotals({ type: 'driver', driver, loads: [load], manualEntries: entries } as never).grossPay;

describe('T6t TONU with stored driver pay is paid once', () => {
  it('stored total on a TONU load is not topped up with the TONU fee again', () => {
    expect(gross(tonu({ driverTotalGross: 250 }), perMile)).toBe(250);
    expect(gross(tonu({ driverBasePay: 250 }), perMile)).toBe(250);
  });
  it('a TONU load stores the fee, not linehaul pay', () => {
    const f = computeStoredDriverPayFields(tonu({ detentionAmount: 40 }), perMile);
    expect(f.driverTotalGross).toBe(290);
    expect(computeStoredDriverPayFields(tonu({ rate: 2000 }), pct).driverTotalGross).toBe(250);
  });
  it('settlement, preview parts and P&L agree on a stored TONU load', () => {
    const load = tonu({ driverTotalGross: 250 });
    const p = driverLoadPay(load, perMile);
    expect(p.basePay + p.detention + p.layover + p.tonu).toBe(250);
    expect(calculateDriverPay(load, perMile)).toBe(250);
  });
  it('an invoiced TONU load is still TONU: fee once, no dispatcher pay', () => {
    const history = [{ status: 'dispatched' }, { status: 'tonu' }, { status: 'invoiced' }];
    const invoiced = tonu({ status: LoadStatus.Invoiced, statusHistory: history });
    expect(isTonuLoad(invoiced)).toBe(true);
    expect(gross(invoiced, perMile)).toBe(250);
    expect(gross(tonu({ status: LoadStatus.Invoiced, statusHistory: history, driverTotalGross: 250 }), perMile)).toBe(250);
    expect(resolveDispatcherCommission(tonu({ status: LoadStatus.Invoiced, statusHistory: history, dispatcherCommissionAmount: 60 }), null).amount).toBe(0);
    expect(isTonuLoad(tonu({ status: LoadStatus.Invoiced, statusHistory: [{ status: 'delivered' }, { status: 'invoiced' }] }))).toBe(false);
  });
  it('a normal delivered load with stored pay keeps its pay', () => {
    expect(gross(tonu({ status: LoadStatus.Delivered, tonuFee: 0, driverTotalGross: 300 }), perMile)).toBe(300);
  });
});
