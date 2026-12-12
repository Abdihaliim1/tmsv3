import { describe, it, expect } from 'vitest';
import { LoadStatus } from '../../types';
import { buildSettlementTotals } from '../settlementRulesT2';
import { calculateDriverPay, computeStoredDriverPayFields, driverGetsTonu } from '../businessLogic';
import { buildNormalizedPaymentSave } from '../driverPaymentNormalize';

const entries = { insurance: 0, fuel: 0, dispatch: 0, cashAdvance: 0, other: 0, tonu: 0, layover: 0, detention: 0 };
const drv = (type: string, tonuToDriver?: boolean) => ({ id: 'd', type: 'Company', payment: { type, perMileRate: 0.6, percentage: 25, flatRate: 100, fuelSurcharge: false, ...(tonuToDriver === undefined ? {} : { tonuToDriver }) } } as never);
const tonu = (patch: Record<string, unknown> = {}) => ({ id: 't1', loadNumber: 'T1', status: LoadStatus.TONU, rate: 0, tonuFee: 250, detentionAmount: 40, miles: 0, deliveryDate: '2026-12-04', pickupDate: '2026-12-04', ...patch } as never);
const gross = (load: never, driver: never) => buildSettlementTotals({ type: 'driver', driver, loads: [load], manualEntries: entries } as never).grossPay;

describe('T6t TONU option per driver', () => {
  it('default (not set) keeps the owner rule: driver gets the TONU fee', () => {
    expect(driverGetsTonu(drv('per_mile'))).toBe(true);
    expect(gross(tonu(), drv('per_mile'))).toBe(290);
  });
  it('company keeps TONU: driver gets detention only, for every pay type', () => {
    for (const t of ['per_mile', 'percentage', 'flat_rate']) {
      expect(gross(tonu(), drv(t, false))).toBe(40);
      expect(calculateDriverPay(tonu(), drv(t, false))).toBe(40);
      expect(computeStoredDriverPayFields(tonu(), drv(t, false)).driverTotalGross).toBe(40);
    }
  });
  it('the setting survives the driver form save', () => {
    expect(buildNormalizedPaymentSave('per_mile', { perMileRate: 0.6, tonuToDriver: false }).payment?.tonuToDriver).toBe(false);
    expect(buildNormalizedPaymentSave('flat_rate', { flatRate: 100 }).payment?.tonuToDriver).toBe(true);
    expect(buildNormalizedPaymentSave('percentage', { tonuToDriver: false }, 25).payment?.tonuToDriver).toBe(false);
  });
});
