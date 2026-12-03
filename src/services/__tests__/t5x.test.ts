import { describe, it, expect } from 'vitest';
import { buildUnitOperatingRows } from '../unitOperating';
import { calculatePeriodFinancials } from '../businessLogic';
import { calculateIFTAReturn } from '../iftaService';
import { defaultIFTARates } from '../iftaRates';
import { LoadStatus } from '../../types';

const baseLoad = (id:string, patch: Record<string, unknown> = {}) => ({ id, loadNumber:id, status:LoadStatus.Delivered, rate:1000, grandTotal:1000, deliveryDate:'2026-11-10', truckId:'t1', driverId:'d1', ...patch } as never);
const input = (loads: never[], expenses: never[] = []) => ({
  loads, trucks:[{ id:'t1', number:'101', ownership:'leased', monthlyPayment:1200, leaseStartDate:'2026-11-01' }] as never[],
  expenses, drivers:[{ id:'d1', type:'Company', payment:{ type:'percentage', percentage:30 } }] as never[],
  employees:[], settlements:[], invoices:[], factoringCompanies:[],
  periodStart:new Date(2026,10,1), periodEnd:new Date(2026,10,30,23,59,59),
});
describe('T5x unit parity', () => {
  it('driver-paid lumper is a company cost in both reports', () => {
    const loads = [baseLoad('l1'), baseLoad('l2', { lumperFee:200, lumperAmount:200, lumperPaidBy:'driver' })];
    const data = input(loads);
    const unit = buildUnitOperatingRows(data);
    const shared = calculatePeriodFinancials(data);
    expect(unit.totals.expenses).toBe(shared.operatingExpenses);
    expect(unit.totals.net).toBe(shared.netProfit);
  });
  it('rounds cents to match P&L', () => {
    const loads = [baseLoad('l1', { rate:1333.33, grandTotal:1333.33, isFactored:true, invoiceId:'i1' })];
    const data = { ...input(loads), invoices:[{ id:'i1', loadIds:['l1'], isFactored:true, factoringFeePercent:2.5 }] as never[] };
    const unit = buildUnitOperatingRows(data);
    const shared = calculatePeriodFinancials(data);
    expect(unit.totals.net).toBe(shared.netProfit);
  });
});
describe('T5x IFTA exclusions', () => {
  it('shows owner-operator miles left out', () => {
    const report = calculateIFTAReturn({ quarter:'Q4', year:2026, rates:defaultIFTARates(),
      stateMiles:[
        { date:'2026-11-10', state:'TX', miles:500, status:'delivered', isCompanyTruck:true },
        { date:'2026-11-11', state:'TX', miles:300, status:'delivered', isOwnerOperator:true, isCompanyTruck:false },
      ], fuelPurchases:[] } as never);
    expect(report.totalMiles).toBe(500);
    expect(report.excludedMiles).toContainEqual({ reason:'Owner-operator trucks', miles:300 });
  });
});

describe('T5y', () => {
  it('three unfactored loads on three trucks keep factoring/net exact', () => {
    const start=new Date(2026,10,1), end=new Date(2026,10,30,23,59,59);
    const loads=[1,2,3].map(i=>({ id:`l${i}`, loadNumber:`L${i}`, status:LoadStatus.Delivered, rate:1333.33, grandTotal:1333.33, deliveryDate:'2026-11-10', truckId:`t${i}`, driverId:'d1' } as never));
    const data={ loads, trucks:[1,2,3].map(i=>({id:`t${i}`,number:`10${i}`,ownership:'owned'}) ) as never[], expenses:[], drivers:[{id:'d1',type:'Company',payment:{type:'percentage',percentage:30}}] as never[], employees:[],settlements:[],invoices:[],factoringCompanies:[],periodStart:start,periodEnd:end };
    const unit=buildUnitOperatingRows(data); const shared=calculatePeriodFinancials(data);
    expect(unit.totals.factoring).toBe(shared.factoringFees);
    expect(unit.totals.net).toBe(shared.netProfit);
  });
  it('In Transit miles listed as excluded with reason and no warning', () => {
    const report=calculateIFTAReturn({ quarter:'Q4',year:2026,rates:defaultIFTARates(),stateMiles:[
      {date:'2026-11-10',state:'TX',miles:500,status:'delivered',isCompanyTruck:true},
      {date:'2026-11-11',state:'TX',miles:300,status:'in_transit',isCompanyTruck:true},
    ],fuelPurchases:[]} as never);
    expect(report.totalMiles).toBe(500);
    expect(report.excludedMiles).toContainEqual({reason:'In Transit (counted when delivered)',miles:300});
    expect(report.warnings.some(w => /no state miles/i.test(w))).toBe(false);
  });
});

import { buildReportExpenseTotals } from '../reportExpenseTotals';
describe('T5y Report totals', () => {
  it('driver-paid lumper and truck payment reconcile to net', () => {
    const start=new Date(2026,10,1), end=new Date(2026,10,30,23,59,59);
    const loads=[{ id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, rate:1000, grandTotal:1000, lumperFee:200, lumperAmount:200, lumperPaidBy:'driver', deliveryDate:'2026-11-10', truckId:'t1', driverId:'d1' }] as never[];
    const expenses=[] as never[];
    const trucks=[{id:'t1',number:'101',ownership:'leased',monthlyPayment:1200,leaseStartDate:'2026-11-01'}] as never[];
    const drivers=[{id:'d1',type:'Company',payment:{type:'percentage',percentage:30}}] as never[];
    const shared=calculatePeriodFinancials({loads,expenses,settlements:[],invoices:[],factoringCompanies:[],drivers,employees:[],trucks,periodStart:start,periodEnd:end});
    const report=buildReportExpenseTotals({companyExpenses:[],truckPayments:shared.truckPayments,revenueLoads:loads,expenses,factoringFees:shared.factoringFees});
    expect(report.lumper).toBe(200);
    expect(report.truckPayments).toBe(1200);
    expect(shared.revenue - report.total - shared.driverPay).toBe(shared.netProfit);
  });
});

import { calculateFactoringAccrual } from '../businessLogic';
import { buildReportExpenseTotals } from '../reportExpenseTotals';
describe('T5z actual fees/reports', () => {
  it('factored invoice fee is split exactly across loads', () => {
    const loads=[1,2,3].map(i=>({ id:`l${i}`, loadNumber:`L${i}`, status:LoadStatus.Delivered, rate:1000, grandTotal:1000, deliveryDate:'2026-11-10', truckId:`t${i}`, driverId:'d1', isFactored:true } as never));
    const invoices=[{ id:'i1', loadIds:['l1','l2','l3'], amount:3000, isFactored:true, factoringFee:100, factoringFeePercent:2.5 }] as never[];
    const f=calculateFactoringAccrual(loads,invoices,[]);
    expect(Object.values(f.byLoadId).reduce((s,v)=>s+v,0)).toBe(100);
    expect(f.total).toBe(100);
  });
  it('reports include factoring once and identity holds', () => {
    const r=buildReportExpenseTotals({companyExpenses:[],truckPayments:1200,revenueLoads:[],expenses:[],factoringFees:100});
    expect(r.total).toBe(1300);
    expect(r.factoringFees).toBe(100);
  });
});
