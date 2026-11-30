import { describe, it, expect } from 'vitest';
import {
  calculatePeriodFinancials,
  calculateTruckPaymentsForPeriod,
  resolveDefaultFactoringPercent,
  setCompanyFactoringFeePercent,
} from '../businessLogic';
import { buildDueInsuranceExpenses } from '../insuranceRecurrence';
import { LoadStatus } from '../../types';
import type { Load, Truck } from '../../types';

const load = (patch: Partial<Load> = {}) => ({
  id: 'l1', loadNumber: 'L1', status: LoadStatus.Delivered,
  rate: 1000, fscAmount: 0, detentionAmount: 0, layoverAmount: 0,
  lumperFee: 200, lumperAmount: 200, lumperPaidBy: 'driver',
  deliveryDate: '2026-01-15', pickupDate: '2026-01-10', miles: 100,
  ...patch,
} as unknown as Load);

const period = (loads: Load[], expenses: never[] = [], trucks: never[] = [], fee = 4) =>
  calculatePeriodFinancials({
    loads, expenses, settlements: [], invoices: [], factoringCompanies: [],
    drivers: [], periodStart: new Date(2026, 0, 1), periodEnd: new Date(2026, 0, 31),
    trucks, defaultFactoringFeePercent: fee,
    today: new Date(2026, 0, 31),
  });

describe('T1b canonical P&L', () => {
  it('includes truck payment and driver-paid lumper cost', () => {
    const truck = { id: 't1', monthlyPayment: 500, leaseStartDate: '2026-01-01' } as never;
    const result = period([load()], [], [truck]);
    expect(result.revenue).toBe(1200);
    expect(result.truckPayments).toBe(500);
    expect(result.lumperCost).toBe(200);
    expect(result.factoringFees).toBe(48);
    expect(result.netProfit).toBe(452);
  });

  it('nets to the same profit when the company paid the lumper', () => {
    const truck = { id: 't1', monthlyPayment: 500, leaseStartDate: '2026-01-01' } as never;
    const a = period([load()], [], [truck]);
    const b = period([load({ lumperPaidBy: 'company' })], [], [truck]);
    expect(b.netProfit).toBe(a.netProfit);
    expect(b.lumperCost).toBe(200);
  });

  it('does not bill or cost a broker-paid lumper', () => {
    const result = period([load({ lumperPaidBy: 'broker' })], [], []);
    expect(result.revenue).toBe(1000);
    expect(result.lumperCost).toBe(0);
    expect(result.netProfit).toBe(960);
  });

  it('does not count lumper twice when an expense record exists', () => {
    const expense = { id: 'e1', loadId: 'l1', type: 'lumper', amount: 200, status: 'approved', paidBy: 'company', date: '2026-01-15' } as never;
    const result = period([load({ lumperPaidBy: 'company' })], [expense], []);
    expect(result.lumperCost).toBe(0);
    expect(result.netProfit).toBe(952);
  });
});

describe('T1b truck payment dates', () => {
  const truck = { id: 't1', monthlyPayment: 1000, leaseStartDate: '2026-01-31' } as unknown as Truck;

  it('builds month dates without skipping February', () => {
    const total = calculateTruckPaymentsForPeriod([truck], new Date(2026, 0, 1), new Date(2026, 3, 30), new Date(2026, 3, 30));
    expect(total).toBe(4000);
  });

  it('never counts a payment after today', () => {
    const total = calculateTruckPaymentsForPeriod([truck], new Date(2026, 0, 1), new Date(2026, 11, 31), new Date(2026, 10, 28));
    expect(total).toBe(11000);
  });
});

describe('T1b insurance backfill stepping', () => {
  it('backfills Jan 31 start through February', () => {
    const truck = { id: 't1', number: '101', monthlyInsuranceCost: 500, insurancePaidBy: 'company', status: 'active', purchaseDate: '2026-01-31' } as Truck;
    const created = buildDueInsuranceExpenses([truck], [], [], new Date(2026, 2, 15));
    expect(created.map(e => e.date)).toEqual(['2026-01-31', '2026-02-01', '2026-03-01']);
  });
});

describe('T1b Settings factoring fallback', () => {
  it('uses the company Settings fee when no company fee exists', () => {
    setCompanyFactoringFeePercent(4.25);
    expect(resolveDefaultFactoringPercent([])).toBe(4.25);
    setCompanyFactoringFeePercent(2.5);
  });
});
