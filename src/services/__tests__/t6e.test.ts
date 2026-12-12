import { describe, it, expect } from 'vitest';
import { settlementDisplayNet, canMarkSettlementPaid, buildSettlementTotals } from '../settlementRulesT2';
import { calculateDriverPay } from '../businessLogic';
import { LoadStatus } from '../../types';
describe('T6e payroll', () => {
  it('table net uses saved Walter net 464.25', () => {
    const s = { grossPay:500, netPay:464.25, taxes:{total:85.75}, totalDeductions:25, lumperReimbursement:75, deductions:{cashAdvance:25} } as never;
    expect(settlementDisplayNet(s)).toBe(464.25);
  });
  it('processed may be paid; pending/paid may not', () => {
    expect(canMarkSettlementPaid('processed')).toBe(true);
    expect(canMarkSettlementPaid('pending')).toBe(false);
    expect(canMarkSettlementPaid('paid')).toBe(false);
  });
  const nina = { id:'n1', firstName:'Nina', lastName:'P', type:'Company', payment:{ type:'percentage', percentage:30 } } as never;
  const load = (patch: Record<string,unknown> = {}) => ({ id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, rate:1850, fscAmount:100, deliveryDate:'2026-11-18', pickupDate:'2026-11-18', driverId:'n1', ...patch } as never);
  it('percentage is linehaul only when FSC unchecked', () => {
    expect(calculateDriverPay(load(), nina)).toBe(555);
    const built = buildSettlementTotals({ type:'driver', driver:nina, loads:[load()], expenses:[], taxType:'1099', periodStart:'2026-11-16', periodEnd:'2026-11-22' } as never);
    expect(built.grossPay).toBe(555);
  });
  it('percentage adds FSC only when checked', () => {
    const withFsc = { ...nina, payment:{ type:'percentage', percentage:30, fuelSurcharge:true } } as never;
    expect(calculateDriverPay(load(), withFsc)).toBe(585);
  });
  it('percentage adds detention 100%', () => {
    expect(calculateDriverPay(load({ detentionAmount:200 }), nina)).toBe(755);
  });
});

import { getRecoverableOOExpenses } from '../settlementRulesT2';
describe('T6e flexible O/O insurance', () => {
  const driver = { id:'o1', type:'OwnerOperator', currentTruckId:'t1', payment:{ weeklyInsurance:100 }, deductionPreferences:{ insurance:true, fuel:true } } as never;
  it('does not auto-recover insurance expenses and keeps typed $100', () => {
    const exp = { id:'e1', type:'insurance', amount:450, date:'2026-11-18', status:'approved', paidBy:'company', truckId:'t1' } as never;
    expect(getRecoverableOOExpenses([exp], driver, new Date(2026,10,16), new Date(2026,10,22,23,59,59))).toHaveLength(0);
    const load = { id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, rate:1000, deliveryDate:'2026-11-18', pickupDate:'2026-11-18' } as never;
    const built = buildSettlementTotals({ type:'driver', driver, loads:[load], expenses:[exp], weeklyInsurance:100, insuranceEnabled:true, taxType:'1099', periodStart:'2026-11-16', periodEnd:'2026-11-22' } as never);
    expect(built.recoveredExpenses).toHaveLength(0);
    expect(built.deductions.insurance).toBe(100);
  });
});

describe('T6f Oscar typed insurance', () => {
  const oscar = { id:'o2', type:'OwnerOperator', currentTruckId:'t2', payment:{ weeklyInsurance:100 }, deductionPreferences:{ insurance:true } } as never;
  const l = { id:'o1', loadNumber:'O1', status:LoadStatus.Delivered, rate:1738, driverTotalGross:1738, deliveryDate:'2026-11-18', pickupDate:'2026-11-18' } as never;
  const build = (manual?: Record<string, unknown>) => buildSettlementTotals({ type:'driver', driver:oscar, loads:[l], expenses:[], weeklyInsurance:100, insuranceEnabled:true, taxType:'1099', manualDeductions:manual, periodStart:'2026-11-16', periodEnd:'2026-11-22' } as never);
  it('default 100 leaves net 1638', () => { const b=build(); expect(b.deductions.insurance).toBe(100); expect(b.netPay).toBe(1638); expect(b.recoveredExpenses).toHaveLength(0); });
  it('typed 250 leaves net 1488', () => { const b=build({ insurance:250 }); expect(b.deductions.insurance).toBe(250); expect(b.netPay).toBe(1488); });
  it('typed 0 leaves net 1738', () => { const b=build({ insurance:0 }); expect(b.deductions.insurance).toBe(0); expect(b.netPay).toBe(1738); });
  it('two loads keep insurance once', () => { const b=buildSettlementTotals({ type:'driver', driver:oscar, loads:[l,{...l,id:'o2'}], expenses:[], weeklyInsurance:100, insuranceEnabled:true, taxType:'1099', manualDeductions:{ insurance:250 }, periodStart:'2026-11-16', periodEnd:'2026-11-22' } as never); expect(b.deductions.insurance).toBe(250); expect(b.netPay).toBe(3226); });
});

import { computeStoredDriverPayFields } from '../businessLogic';
describe('T6g stored percentage fields', () => {
  const nina = { id:'n1', firstName:'Nina', lastName:'P', type:'Company', payment:{ type:'percentage', percentage:30 } } as never;
  const ninaFsc = { ...nina, payment:{ type:'percentage', percentage:30, fuelSurcharge:true } } as never;
  const load = { id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, rate:1850, fscAmount:100, detentionAmount:200, deliveryDate:'2026-11-18', pickupDate:'2026-11-18' } as never;
  it('unchecked stores base 555 total 755', () => {
    const f=computeStoredDriverPayFields(load,nina); expect(f.driverBasePay).toBe(555); expect(f.driverTotalGross).toBe(755);
  });
  it('checked stores base 585 total 785', () => {
    const f=computeStoredDriverPayFields(load,ninaFsc); expect(f.driverBasePay).toBe(585); expect(f.driverTotalGross).toBe(785);
  });
  it('settlement uses stored unchecked fields and pays 755 once', () => {
    const f=computeStoredDriverPayFields(load,nina);
    const b=buildSettlementTotals({type:'driver',driver:nina,loads:[{...load,...f}],expenses:[],taxType:'1099',periodStart:'2026-11-16',periodEnd:'2026-11-22'} as never);
    expect(b.grossPay).toBe(755);
  });
});

import { computeSettlementPay, validateSettlementPay } from '../settlementMath';
import { buildAddLoadsPlan } from '../settlementRulesT2';
describe('T6g insurance validation and add-loads', () => {
  it('negative insurance is an error', () => {
    const inputs = { insuranceEnabled:true, weeklyInsurance:100, insurance:-50, fuel:0 };
    const r = computeSettlementPay([{ basePay: 1738 }], inputs, { includeDriverDeductions:true });
    expect(validateSettlementPay(r, inputs, { includeDriverDeductions:true }).errors).toContain('Insurance: Amount cannot be negative');
    expect(r.deductions.insurance).toBe(0);
  });
  it('add loads keeps saved 250 insurance once', () => {
    const driver = { id:'o3', type:'OwnerOperator', payment:{ type:'flat_rate', flatRate:1738, weeklyInsurance:100 }, deductionPreferences:{ insurance:true } } as never;
    const load = (id:string) => ({ id, loadNumber:id, status:LoadStatus.Delivered, rate:1738, deliveryDate:'2026-11-18', pickupDate:'2026-11-18' } as never);
    const settlement = { id:'s1', type:'driver', status:'pending', driverId:'o3', loadIds:['o1'], loadId:'o1', settlementNumber:'S1', periodStart:'2026-11-16', periodEnd:'2026-11-22', deductions:{ insurance:250 } } as never;
    const plan: any = buildAddLoadsPlan({ settlement, allLoads:[load('o1'),load('o2')], addedLoadIds:['o2'], driver, expenses:[] });
    expect(plan.ok).toBe(true);
    expect(plan.updatedSettlement.deductions.insurance).toBe(250);
    expect(plan.updatedSettlement.netPay).toBe(3226);
  });
});
