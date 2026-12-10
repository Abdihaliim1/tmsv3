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
