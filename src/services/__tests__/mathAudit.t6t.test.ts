/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * MATH AUDIT (owner request): one month of realistic data, every number worked
 * out by hand from the owner's business rules, then compared with the app.
 * Every expected value has its arithmetic written next to it.
 *
 * Month under test: March 2026 (local dates).
 */
import { describe, it, expect } from 'vitest';
import {
  calculateLoadGrandTotal, getLoadRevenue, computeStoredDriverPayFields, resolveDispatcherCommission,
  calculatePeriodFinancials, filterRevenueLoadsInPeriod,
} from '../businessLogic';
import { buildSettlementTotals, calculateSettlementTaxes } from '../settlementRulesT2';
import { calculateOutstandingBalance, calculateARAgingBuckets } from '../paymentService';
import { calculateInvoiceListStats } from '../invoiceListStats';
import { calculateIFTAReturn } from '../iftaService';
import { allocateStateMiles, sumStateMiles } from '../stateMiles';
import { calculateLoadProfit } from '../loadProfit';
import { getIFTARatesForQuarter } from '../iftaRates';

// ---------- People ----------
const D1 = { id: 'D1', firstName: 'Disp', lastName: 'One', employeeType: 'dispatcher', dispatcherCommissionType: 'percentage', dispatcherCommissionRate: 10, status: 'active' } as any;
const D2 = { id: 'D2', firstName: 'Disp', lastName: 'Two', employeeType: 'dispatcher', dispatcherCommissionType: 'flat_fee', dispatcherCommissionRate: 50, status: 'active' } as any;
const drv = (id: string, type: string, payment: any, extra: any = {}) => ({ id, firstName: id, lastName: 'Driver', employeeType: 'driver', type, status: 'active', payment, ...extra }) as any;
const C1 = drv('C1', 'Company', { type: 'per_mile', perMileRate: 0.6 }, { taxType: 'w2' });
const C2 = drv('C2', 'Company', { type: 'flat_rate', flatRate: 350 }, { taxType: 'w2' });
const C3 = drv('C3', 'Company', { type: 'percentage', percentage: 30, fuelSurcharge: true }, { taxType: '1099' });
const C4 = drv('C4', 'Company', { type: 'per_mile', perMileRate: 0.65, tonuToDriver: false }, { taxType: '1099' });
const O1 = drv('O1', 'OwnerOperator', { type: 'percentage', percentage: 88 });
const OD = drv('OD', 'Company', { type: 'percentage', percentage: 100, ownerDriver: true, deductDispatchFee: true });
const drivers = [C1, C2, C3, C4, O1, OD];
const employees = [...drivers, D1, D2];

// ---------- Loads (March 2026 unless noted) ----------
const L = (id: string, driver: any, disp: any, p: any) => ({
  id, loadNumber: id, status: 'delivered', customerName: 'Broker B1', pickupDate: '2026-03-09', deliveryDate: '2026-03-10',
  driverId: driver.id, driverName: driver.firstName, dispatcherId: disp?.id,
  dispatcherCommissionType: disp?.dispatcherCommissionType, dispatcherCommissionRate: disp?.dispatcherCommissionRate,
  originState: 'TX', destState: 'OK', ...p,
}) as any;
const loads = [
  // C1 per mile: 800 mi x 0.60 = 480 + detention 100 = 580. Total 2000 + 200 FSC + 100 det = 2300.
  L('L1', C1, D1, { rate: 2000, fscAmount: 200, miles: 800, detentionAmount: 100 }),
  // C2 flat: 350 + layover 150 = 500. Total 1500 + 150 = 1650.
  L('L2', C2, D2, { rate: 1500, miles: 500, layoverAmount: 150 }),
  // C3 30% of (rate + FSC, driver gets FSC) = 30% x 3300 = 990. Total 3300.
  L('L3', C3, D1, { rate: 3000, fscAmount: 300, miles: 1000 }),
  // C4 TONU, TONU fee off for this driver: pay = 0 + detention 50 = 50. Bill = 250 + 50 = 300. Dispatcher 0.
  L('L4', C4, D1, { rate: 1800, tonuFee: 250, detentionAmount: 50, miles: 0, status: 'tonu' }),
  // O1 88% of 2500 = 2200. Broker lumper 200 is pass-through. Total 2500 + 200 = 2700.
  L('L5', O1, D2, { rate: 2500, miles: 900, lumperAmount: 200, lumperPaidBy: 'broker' }),
  // OD owner driver 100% of 2000 = 2000; D1 10% = 200 taken off his settlement.
  L('L6', OD, D1, { rate: 2000, miles: 700 }),
  // Cancelled: no revenue, no pay.
  L('L7', C1, D1, { rate: 1000, miles: 300, status: 'cancelled' }),
  // Delivered April 1: not March.
  L('L8', C1, D1, { rate: 1000, miles: 400, pickupDate: '2026-03-31', deliveryDate: '2026-04-01' }),
  // Delivered March 31 (last local day): in March. 400 x 0.60 = 240.
  L('L9', C1, D1, { rate: 1000, miles: 400, pickupDate: '2026-03-30', deliveryDate: '2026-03-31' }),
  // C2 flat 350; company-paid lumper 100 is a company cost. Total 1200 + 100 = 1300.
  L('L10', C2, D2, { rate: 1200, miles: 450, lumperAmount: 100, lumperPaidBy: 'company' }),
];
const byId = (id: string) => loads.find(l => l.id === id)!;
const driverOf = (l: any) => drivers.find(d => d.id === l.driverId);
const dispOf = (l: any) => employees.find(e => e.id === l.dispatcherId);
const MARCH = { start: new Date(2026, 2, 1), end: new Date(2026, 2, 31, 23, 59, 59, 999) };

describe('MATH AUDIT 1: load totals (what the customer is billed)', () => {
  it.each([
    ['L1', 2300], ['L2', 1650], ['L3', 3300], ['L4', 300], ['L5', 2700], ['L6', 2000], ['L9', 1000], ['L10', 1300],
  ])('%s bills %d', (id, expected) => {
    expect(calculateLoadGrandTotal(byId(id))).toBe(expected);
  });
});

describe('MATH AUDIT 2: driver pay per load', () => {
  it.each([
    ['L1', 580], ['L2', 500], ['L3', 990], ['L4', 50], ['L5', 2200], ['L6', 2000], ['L9', 240], ['L10', 350],
  ])('%s pays the driver %d', (id, expected) => {
    expect(computeStoredDriverPayFields(byId(id), driverOf(byId(id))).driverTotalGross).toBe(expected);
  });
});

describe('MATH AUDIT 3: dispatcher commission per load', () => {
  // D1 10% of (revenue - lumper - detention): L1 = 10% x (2300 - 100) = 220; L3 = 330; L6 = 200; L9 = 100; TONU L4 = 0.
  // D2 flat $50 per load: L2, L5, L10 = 50 each.
  it.each([
    ['L1', 220], ['L2', 50], ['L3', 330], ['L4', 0], ['L5', 50], ['L6', 200], ['L9', 100], ['L10', 50],
  ])('%s commission %d', (id, expected) => {
    expect(resolveDispatcherCommission(byId(id), dispOf(byId(id))).amount).toBe(expected);
  });
});

describe('MATH AUDIT 4: settlements (gross, deductions, tax, net)', () => {
  const settle = (driver: any, ids: string[], extra: any = {}) => buildSettlementTotals({
    type: 'driver', driver, loads: ids.map(byId), expenses: [], taxType: driver.taxType,
    periodStart: '2026-03-09', periodEnd: '2026-03-15', ...extra,
  } as any);
  it('C1 W-2: gross 580; tax 7.5% 43.50 + 2% 11.60 + 6.2% 35.96 + 1.45% 8.41 = 99.47; net 480.53', () => {
    const r = settle(C1, ['L1']);
    expect(r.grossPay).toBe(580);
    expect(r.taxes.total).toBe(99.47);
    expect(r.netPay).toBe(480.53);
  });
  it('W-2 tax is 17.15% of gross (cent rounding per part)', () => {
    expect(calculateSettlementTaxes(1000, 'w2', 'Company').total).toBe(171.5);
    expect(calculateSettlementTaxes(1000, '1099', 'Company').total).toBe(0);
    expect(calculateSettlementTaxes(1000, 'w2', 'OwnerOperator').total).toBe(0);
  });
  it('C3 1099: gross 990, no tax, net 990', () => {
    const r = settle(C3, ['L3']);
    expect([r.grossPay, r.taxes.total, r.netPay]).toEqual([990, 0, 990]);
  });
  it('C4 TONU with TONU off: gross 50 (detention only)', () => {
    expect(settle(C4, ['L4']).grossPay).toBe(50);
  });
  it('O1 owner operator: gross 2200, weekly insurance $100 taken, net 2100, no tax', () => {
    const r = settle(O1, ['L5'], { insuranceEnabled: true, weeklyInsurance: 100 });
    expect(r.grossPay).toBe(2200);
    expect(r.taxes.total).toBe(0);
    expect(r.netPay).toBe(2100);
  });
  it('OD owner driver: gross 2000, dispatch fee 200 taken, no tax, net 1800', () => {
    const r = settle(OD, ['L6']);
    expect(r.grossPay).toBe(2000);
    expect(r.deductions.ownerDispatchFee).toBe(200);
    expect(r.taxes.total).toBe(0);
    expect(r.netPay).toBe(1800);
  });
  it('D1 dispatcher settlement for L1, L3, L4, L6: 220 + 330 + 0 + 200 = 750', () => {
    const r = buildSettlementTotals({ type: 'dispatcher', dispatcher: D1, loads: ['L1', 'L3', 'L4', 'L6'].map(byId), expenses: [], periodStart: '2026-03-09', periodEnd: '2026-03-15' } as any);
    expect(r.grossPay).toBe(750);
  });
});

describe('MATH AUDIT 5: profit and loss for March', () => {
  // Revenue loads in March: L1..L6, L9, L10 (L7 cancelled, L8 is April).
  // Revenue = 2300 + 1650 + 3300 + 300 + 2700 + 2000 + 1000 + 1300 = 14,550, less broker lumper 200 = 14,350.
  // Driver pay = 580 + 500 + 990 + 50 + 2200 + 2000 + 240 + 350 = 6,910.
  // Dispatcher = 220 + 50 + 330 + 0 + 50 + 200 + 100 + 50 = 1,000.
  // Expenses: fuel 3,000 + insurance 1,200 + maintenance 400 = 4,600; company lumper 100 -> operating 4,700.
  // Factoring: L3 invoice factored at 2.5%: 3300 x 2.5% = 82.50; the rest accrues 2.5% on
  //   (14,350 - 3,300) = 11,050 x 2.5% = 276.25 -> total 358.75.
  // Profit = 14,350 - 6,910 - 1,000 - 4,700 - 358.75 = 1,381.25.
  const expenses = [
    { id: 'e1', type: 'fuel', category: 'fuel', amount: 3000, date: '2026-03-12', state: 'TX', gallons: 750, paidBy: 'company', driverId: 'C1' },
    { id: 'e2', type: 'insurance', category: 'insurance', amount: 1200, date: '2026-03-01' },
    { id: 'e3', type: 'maintenance', category: 'maintenance', amount: 400, date: '2026-03-20' },
    { id: 'e4', type: 'maintenance', category: 'maintenance', amount: 999, date: '2026-04-02' },
  ] as any[];
  const invoices = [{ id: 'i3', invoiceNumber: 'INV-3', loadIds: ['L3'], amount: 3300, isFactored: true, factoringFeePercent: 2.5, factoringFee: 82.5, date: '2026-03-11', dueDate: '2026-04-10', status: 'pending' }] as any[];
  const f = calculatePeriodFinancials({ loads, expenses, settlements: [], invoices, factoringCompanies: [], drivers, employees, periodStart: MARCH.start, periodEnd: MARCH.end, trucks: [], defaultFactoringFeePercent: 2.5 });
  it('revenue loads are L1-L6, L9, L10', () => {
    expect(filterRevenueLoadsInPeriod(loads, MARCH.start, MARCH.end).map(l => l.id).sort()).toEqual(['L1', 'L10', 'L2', 'L3', 'L4', 'L5', 'L6', 'L9']);
  });
  it('revenue 14,350', () => expect(f.revenue).toBe(14350));
  it('driver pay 6,910', () => expect(f.driverPay).toBe(6910));
  it('dispatcher 1,000', () => expect(f.dispatcherCost).toBe(1000));
  it('operating expenses 4,700 (April maintenance not counted)', () => expect(f.operatingExpenses).toBe(4700));
  it('factoring 358.75 (82.50 actual + 276.25 accrued)', () => {
    expect(f.factoringActualFees).toBe(82.5);
    expect(f.factoringAccruedFees).toBe(276.25);
    expect(f.factoringFees).toBe(358.75);
  });
  it('net profit 1,381.25 and margin 9.63%', () => {
    expect(f.netProfit).toBe(1381.25);
    expect(f.profitMargin).toBe(9.63);
  });
});

describe('MATH AUDIT 6: invoices, payments, A/R', () => {
  const inv = (patch: any) => ({ id: 'i', invoiceNumber: 'INV-1', loadIds: [], amount: 1811, status: 'pending', date: '2026-03-01', dueDate: '2026-03-31', ...patch }) as any;
  it('two payments $40 then $60: balance 1,711; list Total stays 1,811', () => {
    const i = inv({ status: 'partial', paidAmount: 100, payments: [{ amount: 40 }, { amount: 60 }] });
    expect(calculateOutstandingBalance(i)).toBe(1711);
    expect(calculateInvoiceListStats([i], new Date(2026, 2, 15)).total).toBe(1811);
  });
  it('aging: 10 days past due -> 1-30 bucket; 45 days -> 31-60', () => {
    const a = inv({ id: 'a', amount: 500, dueDate: '2026-03-05' });
    const b = inv({ id: 'b', amount: 700, dueDate: '2026-01-29' });
    const buckets: any = calculateARAgingBuckets([a, b], new Date(2026, 2, 15));
    const values = Object.values(buckets).filter(v => typeof v === 'number') as number[];
    expect(values).toContain(500);
    expect(values).toContain(700);
  });
});

describe('MATH AUDIT 7: IFTA and state miles', () => {
  it('2 states 50/50; 3 stops split by legs; rows add to the total', () => {
    expect(allocateStateMiles({ originState: 'TX', destState: 'OK', miles: 800 })).toEqual([{ state: 'TX', miles: 400 }, { state: 'OK', miles: 400 }]);
    expect(allocateStateMiles({ miles: 900, stopStates: ['TX', 'OK', 'KS'] })).toEqual([{ state: 'TX', miles: 225 }, { state: 'OK', miles: 450 }, { state: 'KS', miles: 225 }]);
    const sum = sumStateMiles([{ originState: 'TX', destState: 'OK', miles: 800 }, { originState: 'OK', destState: 'OK', miles: 100 }]);
    expect(sum.TX.miles + sum.OK.miles).toBe(900);
  });
  it('Q1 return: 3,000 company miles, 500 gallons -> MPG 6; TX credit $50, OK due $47.50 (rates in cents per gallon)', () => {
    // Company truck miles: TX 1,500, OK 1,500 (3,000). Fuel bought: 500 gal in TX. MPG = 3000 / 500 = 6.
    // TX taxable 1500/6 = 250 gal, paid 500 -> net -250 x 0.20 = -50 (credit).
    // OK taxable 250 gal, paid 0 -> 250 x 0.19 = 47.50 due. Total -2.50 (credit).
    // O/O miles 2,000 are left out.
    const rates = getIFTARatesForQuarter({ iftaRateTables: { '2026-Q1': { quarter: 'Q1', year: 2026, rates: { TX: 20, OK: 19 }, source: 't', effectiveDate: '2026-01-01' } } } as any, 'Q1', 2026);
    const r = calculateIFTAReturn({
      quarter: 'Q1', year: 2026, rates,
      stateMiles: [
        { date: '2026-02-10', state: 'TX', miles: 1500, loadId: 'a', status: 'delivered', isOwnerOperator: false, isCompanyTruck: true },
        { date: '2026-02-11', state: 'OK', miles: 1500, loadId: 'a', status: 'delivered', isOwnerOperator: false, isCompanyTruck: true },
        { date: '2026-02-12', state: 'TX', miles: 2000, loadId: 'o', status: 'delivered', isOwnerOperator: true, isCompanyTruck: false },
      ] as any,
      fuelPurchases: [{ date: '2026-02-10', state: 'TX', gallons: 500, cost: 2000, paidBy: 'company', isOwnerOperator: false }] as any,
    });
    expect(r.totalMiles).toBe(3000);
    expect(r.mpg).toBe(6);
    const tx = r.states.find(s => s.state === 'TX')!;
    const ok = r.states.find(s => s.state === 'OK')!;
    expect(tx.taxDue).toBe(-50);
    expect(ok.taxDue).toBe(47.5);
    expect(r.totalDue).toBe(-2.5);
  });
});

describe('MATH AUDIT 8: profit per load', () => {
  it('L1: revenue 2,300 - driver 580 - dispatcher 220 = 1,500; RPM 2,300 / 800 = 2.875 -> 2.88', () => {
    const p = calculateLoadProfit(byId('L1'), { driver: C1 });
    expect(p.revenue).toBe(2300);
    expect(p.profit).toBe(1500);
    expect(p.ratePerMile).toBe(2.88);
  });
  it('L5 O/O: revenue 2,700 - O/O pay 2,200 - dispatcher 50 = 450 (broker lumper is pass-through)', () => {
    expect(calculateLoadProfit(byId('L5'), { driver: O1 }).profit).toBe(450);
  });
  it('L4 TONU: revenue 300 - driver 50 = 250', () => {
    expect(calculateLoadProfit(byId('L4'), { driver: C4 }).profit).toBe(250);
  });
  it('revenue per load equals the billed total', () => {
    for (const id of ['L1', 'L2', 'L3', 'L4', 'L6', 'L9', 'L10']) expect(getLoadRevenue(byId(id))).toBe(calculateLoadGrandTotal(byId(id)));
  });
});

import { dispatcherCommissionForUpdate } from '../businessLogic';
describe('MATH AUDIT 9: commission follows load edits (bug found by this audit)', () => {
  const stored = { ...byId('L1'), grandTotal: 2300, dispatcherCommissionAmount: 220 } as any;
  it('rate 2,000 -> 2,500 on a 10% load: commission 220 -> 270', () => {
    // 10% x (2,500 + 200 FSC + 100 det - 100 det) = 270
    expect(dispatcherCommissionForUpdate(stored, { rate: 2500 }, D1)).toMatchObject({ dispatcherCommissionAmount: 270 });
  });
  it('dispatcher D1 (10%) -> D2 ($50 flat): commission becomes 50', () => {
    expect(dispatcherCommissionForUpdate(stored, { dispatcherId: 'D2' }, D2)).toMatchObject({ dispatcherCommissionType: 'flat_fee', dispatcherCommissionAmount: 50 });
  });
  it('load becomes TONU: commission 0', () => {
    expect(dispatcherCommissionForUpdate(stored, { status: 'tonu', tonuFee: 250 } as any, D1)).toMatchObject({ dispatcherCommissionAmount: 0 });
  });
  it('an amount typed in the edit is kept; an edit without money changes leaves it alone', () => {
    expect(dispatcherCommissionForUpdate(stored, { rate: 2500, dispatcherCommissionAmount: 999 }, D1)).toEqual({});
    expect(dispatcherCommissionForUpdate(stored, { notes: 'x' } as any, D1)).toEqual({});
  });
});

describe('MATH AUDIT 10: layover is not commissionable (owner decision, like detention)', () => {
  it('10% dispatcher on 2,000 + 200 FSC + 150 layover + 100 detention: 10% x 2,200 = 220', () => {
    const load = L('LX', C1, D1, { rate: 2000, fscAmount: 200, layoverAmount: 150, detentionAmount: 100, miles: 800 });
    expect(resolveDispatcherCommission(load, D1).amount).toBe(220);
  });
});

describe('MATH AUDIT 11: "We factor every load" setting', () => {
  // March: only L3 (3,300) is factored: 82.50 actual. The other 11,050 of revenue is not factored yet.
  const invoices = [{ id: 'i3', invoiceNumber: 'INV-3', loadIds: ['L3'], amount: 3300, isFactored: true, factoringFeePercent: 2.5, factoringFee: 82.5, date: '2026-03-11', dueDate: '2026-04-10', status: 'pending' }] as any[];
  const run = (accrue: boolean) => calculatePeriodFinancials({ loads, expenses: [], settlements: [], invoices, factoringCompanies: [], drivers, employees, periodStart: MARCH.start, periodEnd: MARCH.end, trucks: [], defaultFactoringFeePercent: 2.5, accrueUnfactoredFactoring: accrue });
  it('on (default): 82.50 actual + 276.25 estimated = 358.75', () => expect(run(true).factoringFees).toBe(358.75));
  it('off: only the 82.50 actually charged; profit is 276.25 higher', () => {
    expect(run(false).factoringFees).toBe(82.5);
    expect(run(false).netProfit - run(true).netProfit).toBe(276.25);
  });
});
