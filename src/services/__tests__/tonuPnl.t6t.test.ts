import { describe, it, expect } from 'vitest';
import { LoadStatus } from '../../types';
import { calculatePeriodFinancials, isFinancialRevenueLoad, isRevenueLoadStatus } from '../businessLogic';

const drv = (tonuToDriver?: boolean) => ({ id: 'd1', employeeType: 'driver', type: 'Company', firstName: 'D', lastName: 'One', payment: { type: 'per_mile', perMileRate: 0.6, fuelSurcharge: false, ...(tonuToDriver === undefined ? {} : { tonuToDriver }) } } as never);
const tonu = { id: 't1', loadNumber: 'T1', status: LoadStatus.TONU, driverId: 'd1', rate: 0, tonuFee: 250, grandTotal: 250, miles: 0, pickupDate: '2026-12-03', deliveryDate: '2026-12-04', isFactored: false } as never;
const run = (driver: never) => calculatePeriodFinancials({
  loads: [tonu], expenses: [], settlements: [], invoices: [], drivers: [driver],
  periodStart: new Date(2026, 11, 1), periodEnd: new Date(2026, 11, 31, 23, 59, 59, 999),
} as never);

describe('T6t TONU counts in P&L money', () => {
  it('TONU revenue is in the P&L; driver gets it, so driver pay matches', () => {
    const r = run(drv());
    expect(r.revenue).toBe(250);
    expect(r.driverPay).toBe(250);
  });
  it('company keeps TONU: revenue stays, driver pay is $0', () => {
    const r = run(drv(false));
    expect(r.revenue).toBe(250);
    expect(r.driverPay).toBe(0);
  });
  it('TONU is money only, not a miles status', () => {
    expect(isFinancialRevenueLoad(tonu)).toBe(true);
    expect(isRevenueLoadStatus('tonu')).toBe(false);
  });
});
