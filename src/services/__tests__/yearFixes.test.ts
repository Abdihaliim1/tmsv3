import { describe, it, expect } from 'vitest';
import { getRecoverableOOExpenses } from '../settlementRulesT2';
const driver = { id:'oo', type:'OwnerOperator', currentTruckId:'t1', deductionPreferences:{ fuel:true } } as never;
const exp = (id:string, date:string, patch:Record<string,unknown> = {}) => ({ id, date, type:'fuel', amount:100, paidBy:'company', status:'approved', driverId:'oo', truckId:'t1', ...patch } as never);
describe('year fix A', () => {
  it('takes old and out of range company fuel up to period end, once', () => {
    const rows = [exp('mon','2026-01-05'), exp('fri','2026-01-09'), exp('old','2025-12-15')];
    const got = getRecoverableOOExpenses(rows, driver, new Date(2026,0,7), new Date(2026,0,9,23,59,59));
    expect(got.map(e => e.id)).toEqual(['mon','fri','old']);
    const taken = rows.map(e => ({ ...e, settlementId:'s1' }));
    expect(getRecoverableOOExpenses(taken, driver, new Date(2026,0,7), new Date(2026,0,9,23,59,59))).toHaveLength(0);
  });
});

import { validateTruckPaymentStart } from '../truckPaymentValidation';
import { calculateTruckPaymentsForPeriod } from '../businessLogic';
describe('year fix D', () => {
  it('requires a start date and counts 11 months when present', () => {
    expect(validateTruckPaymentStart({ ownership:'leased', monthlyPayment:2400 })).toMatch(/Lease start date/);
    expect(validateTruckPaymentStart({ ownership:'leased', monthlyPayment:2400, leaseStartDate:'2026-01-01' })).toBeNull();
    const total = calculateTruckPaymentsForPeriod([{ id:'t1', number:'101', ownership:'leased', monthlyPayment:2400, leaseStartDate:'2026-01-01' }] as never, new Date(2026,0,1), new Date(2026,10,30,23,59,59));
    expect(total).toBe(26400);
  });
});

import { buildUnitOperatingRows } from '../unitOperating';
import { calculatePeriodFinancials } from '../businessLogic';
describe('year fix B', () => {
  it('nets O/O insurance recovered from the truck and matches P&L', () => {
    const truck = { id:'t1', number:'101', ownership:'leased', monthlyInsuranceCost:1200, leaseStartDate:'2026-01-01' } as never;
    const driver = { id:'oo', type:'OwnerOperator', employeeType:'owner_operator', currentTruckId:'t1', payment:{ type:'percentage', percentage:80 } } as never;
    const settlements = [1,2,3,4].map(i => ({ id:`s${i}`, type:'driver', driverId:'oo', status:'paid', periodEnd:`2026-01-0${i+1}`, deductions:{ insurance:276.92 }, recoveredExpenses:[] })) as never[];
    const data = { loads:[], trucks:[truck], expenses:[{ id:'e1', type:'insurance', amount:1200, date:'2026-01-01', status:'approved', paidBy:'company', truckId:'t1' }], drivers:[driver], employees:[], settlements, invoices:[], factoringCompanies:[], periodStart:new Date(2026,0,1), periodEnd:new Date(2026,0,31) };
    const unit = buildUnitOperatingRows(data as never);
    expect(unit.rows[0].ooInsuranceRecovered).toBe(1107.68);
    const shared = calculatePeriodFinancials(data as never);
    expect(unit.totals.net).toBe(shared.netProfit);
  });
});

import { applyCarryPrompt, getOpenCarry } from '../settlementCarry';
import { buildSettlementTotals } from '../settlementRulesT2';
describe('year fix E', () => {
  const oo = { id:'oo', type:'OwnerOperator', payment:{ type:'flat_rate', flatRate:2000, weeklyInsurance:276.92 }, deductionPreferences:{ insurance:true }, taxType:'1099' } as never;
  const tonu = { id:'t1', loadNumber:'T1', status:'tonu', rate:0, tonuFee:0, deliveryDate:'2026-01-06', pickupDate:'2026-01-06', driverId:'oo' } as never;
  const normal = { id:'n1', loadNumber:'N1', status:'delivered', rate:2000, grandTotal:2000, deliveryDate:'2026-01-13', pickupDate:'2026-01-13', driverId:'oo' } as never;
  const build = (loads: never[], carry = 0) => buildSettlementTotals({ type:'driver', driver:oo, loads, expenses:[], taxType:'1099', weeklyInsurance:276.92, insuranceEnabled:true, carryForward:carry, periodStart:'2026-01-05', periodEnd:'2026-01-18' } as never);
  it('week 1 carries 276.92 and week 2 adds it', () => {
    const w1 = build([tonu]);
    expect(w1.netPay).toBe(-276.92);
    expect(applyCarryPrompt(w1.netPay, true)).toEqual({ ask:true, carry:276.92 });
    const saved1 = { id:'s1', type:'driver', driverId:'oo', status:'pending', periodEnd:'2026-01-11', netPay:0, carryForwardAmount:276.92 } as never;
    expect(getOpenCarry([saved1], 'oo')).toEqual({ amount:276.92, ids:['s1'] });
    expect(getOpenCarry([{ ...(saved1 as any), status:'void' }], 'oo')).toEqual({ amount:0, ids:[] });
    const w2 = build([normal], 276.92);
    expect(w2.deductions.carryForward).toBe(276.92);
    expect(w2.netPay).toBe(1446.16);
  });
  it('a 25600 carry carries across weeks until paid off', () => {
    let carry = 25600;
    let weeks = 0;
    while (carry > 0 && weeks < 20) { const b = build([normal], carry); carry = b.netPay < 0 ? Math.round((-b.netPay + Number.EPSILON) * 100) / 100 : 0; weeks += 1; }
    expect(carry).toBe(0);
    expect(weeks).toBeGreaterThan(1);
  });
  it('company driver is not offered carry', () => {
    expect(applyCarryPrompt(-100, false)).toEqual({ ask:false, carry:0 });
  });
});

import { validateSettlementPay } from '../settlementMath';
import { computeSettlementPay } from '../settlementMath';
describe('year fix E flow gate', () => {
  it('owner operator negative net is allowed for carry; company driver is refused', () => {
    const inputs = { insuranceEnabled:true, weeklyInsurance:276.92, insurance:100, fuel:0, dispatch:0, advances:0, other:0, tonu:0, layover:0, detention:0 } as never;
    const pay = computeSettlementPay([{ basePay:0 }], inputs, { includeDriverDeductions:true });
    expect(validateSettlementPay(pay, inputs, { allowNegativeNet:true }).valid).toBe(true);
    expect(validateSettlementPay(pay, inputs).valid).toBe(false);
  });
});
