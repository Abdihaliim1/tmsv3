import { describe, it, expect } from 'vitest';
import {
  REVENUE_LOAD_STATUSES,
  isRevenueLoadStatus, isMilesLoadStatus,
  getLoadBusinessDate,
  getDispatcherCommissionBaseAmount,
  computeStoredDriverPayFields,
  calculateSettlementLumperReimbursement,
  calculateTruckPaymentsForPeriod,
  calculateFactoringAccrual,
} from '../businessLogic';
import { calculateSettlement } from '../settlementCalculator';
import { calculateInvoice } from '../invoiceGenerator';
import { buildDueInsuranceExpenses } from '../insuranceRecurrence';
import { LoadStatus } from '../../types';
import type { Driver, Load, Truck } from '../../types';

const driver = {
  id: 'd1', firstName: 'Pat', lastName: 'Driver', type: 'Company',
  payment: { type: 'percentage', percentage: 50, fuelSurcharge: true },
} as unknown as Driver;

const makeLoad = (patch: Partial<Load> = {}) => ({
  id: 'l1', loadNumber: 'L1', status: LoadStatus.Delivered,
  rate: 1000, fscAmount: 100, detentionAmount: 300, layoverAmount: 0,
  lumperFee: 100, lumperAmount: 100, lumperPaidBy: 'driver',
  miles: 100, pickupDate: '2026-01-10', deliveryDate: '2026-02-01',
  ...patch,
} as unknown as Load);

describe('T1 revenue and business dates', () => {
  // Owner decision (Dec 2026): revenue counts from Delivered. In transit counts for miles only.
  it('does not count in-transit as revenue (owner changed the rule); in-transit miles still count', () => {
    expect(REVENUE_LOAD_STATUSES).not.toContain(LoadStatus.InTransit);
    expect(isRevenueLoadStatus(LoadStatus.InTransit)).toBe(false);
    expect(isMilesLoadStatus(LoadStatus.InTransit)).toBe(true);
  });

  it('uses pickup for in-transit and delivery for delivered', () => {
    const inTransit = makeLoad({ status: LoadStatus.InTransit });
    const delivered = makeLoad({ status: LoadStatus.Delivered });
    expect(getLoadBusinessDate(inTransit)?.getMonth()).toBe(0);
    expect(getLoadBusinessDate(delivered)?.getMonth()).toBe(1);
  });
});

describe('T1 detention and lumper', () => {
  it('pays percentage on linehaul+FSC then adds detention at 100%', () => {
    const load = makeLoad();
    const fields = computeStoredDriverPayFields(load, driver);
    expect(fields.driverBasePay).toBe(550);
    expect(fields.driverDetentionPay).toBe(300);
    expect(fields.driverTotalGross).toBe(850);
    // gross excludes lumper
  });

  it('excludes lumper from dispatcher percentage base but keeps it on invoice', () => {
    const load = makeLoad();
    const base = getDispatcherCommissionBaseAmount(load, { commissionBase: 'gross' } as never);
    expect(base.amount).toBe(1100);
    const invoice = calculateInvoice({
      loads: [load], isFactored: false, factoringFeePercent: 0,
      customerName: 'Acme', invoiceDate: '2026-02-02', dueDate: '2026-03-02',
    } as never);
    expect(invoice.grandTotal).toBe(1500);
  });

  it('adds driver-paid lumper as reimbursement, not gross', () => {
    const load = makeLoad();
    expect(calculateSettlementLumperReimbursement([load])).toBe(100);
    const result = calculateSettlement({
      driverId: 'd1', driver, loads: [load],
      periodStart: '2026-02-01', periodEnd: '2026-02-28',
      expenses: [], deductions: {},
    } as never);
    expect(result.grossPay).toBe(850);
    expect(result.lumperReimbursement).toBe(100);
    expect(result.netPay).toBe(950);
  });
});

describe('T1 factoring defaults', () => {
  it('uses configured default fee and rounds half-up', () => {
    const accrual = calculateFactoringAccrual(
      [makeLoad({ isFactored: false })], [], [], { defaultFeePercent: 3.75 }
    );
    expect(accrual.defaultFeePercent).toBe(3.75);
    const invoice = calculateInvoice({
      loads: [makeLoad({ rate: 5.8, fscAmount: 0, detentionAmount: 0, layoverAmount: 0, lumperFee: 0, lumperAmount: 0 })],
      isFactored: true, factoringFeePercent: 2.5, customerName: 'Acme',
      invoiceDate: '2026-02-02', dueDate: '2026-03-02',
    } as never);
    expect(invoice.factoringFee).toBe(0.15);
  });
});

describe('T1 truck payments and insurance backfill', () => {
  const truck = {
    id: 't1', number: '101', monthlyPayment: 1000,
    purchaseDate: '2026-01-15', monthlyInsuranceCost: 500,
    insurancePaidBy: 'company', status: 'active',
  } as unknown as Truck;

  it('counts payments on the start date and monthly firsts only inside the period', () => {
    expect(calculateTruckPaymentsForPeriod([truck], new Date(2026, 0, 1), new Date(2026, 0, 31))).toBe(1000);
    expect(calculateTruckPaymentsForPeriod([truck], new Date(2026, 1, 1), new Date(2026, 2, 31))).toBe(2000);
    expect(calculateTruckPaymentsForPeriod([truck], new Date(2026, 0, 20), new Date(2026, 0, 31))).toBe(0);
  });

  it('backfills every missed insurance month and never duplicates', () => {
    const created = buildDueInsuranceExpenses([truck], [], [], new Date(2026, 2, 15));
    expect(created.map(e => e.date)).toEqual(['2026-01-15', '2026-02-01', '2026-03-01']);
    const existing = created.slice(0, 2).map((e, i) => ({ ...e, id: 'e' + i })) as never[];
    const again = buildDueInsuranceExpenses([truck], existing, [], new Date(2026, 2, 15));
    expect(again.map(e => e.date)).toEqual(['2026-03-01']);
  });
});
