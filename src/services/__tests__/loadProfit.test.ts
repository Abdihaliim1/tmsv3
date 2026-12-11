import { describe, it, expect } from 'vitest';
import { calculateLoadProfit } from '../loadProfit';
import { calculatePeriodFinancials } from '../businessLogic';
import { LoadStatus } from '../../types';
const driver = { id:'d1', type:'Company', payment:{ type:'flat_rate', flatRate:100 } } as never;
const load = (id:string, patch:Record<string,unknown> = {}) => ({ id, loadNumber:id, status:LoadStatus.Delivered, rate:1000, grandTotal:1000, miles:100, deliveryDate:'2026-12-04', pickupDate:'2026-12-01', driverId:'d1', isFactored:true, ...patch } as never);
const invoice = (id:string, loadId:string) => ({ id, loadIds:[loadId], isFactored:true, amount:1000, factoringFee:50, factoringFeePercent:2.5 } as never);
describe('load profit', () => {
  it('P&L profit equals sum of load profits minus non-load expenses', () => {
    const loads = [load('a'), load('b')];
    const invoices = [invoice('i1','a'), invoice('i2','b')];
    const expenses = [{ id:'e1', type:'insurance', amount:300, date:'2026-12-04', status:'approved', paidBy:'company' }] as never[];
    const profits = loads.map(l => calculateLoadProfit(l, { driver, invoices }).profit);
    expect(profits).toEqual([850,850]);
    const fin = calculatePeriodFinancials({ loads, invoices, expenses, settlements:[], factoringCompanies:[], drivers:[driver], employees:[], trucks:[], periodStart:new Date(2026,11,1), periodEnd:new Date(2026,11,7,23,59,59) } as never);
    expect(fin.revenue).toBe(2000);
    expect(profits.reduce((s,p)=>s+p,0) - 300).toBe(fin.netProfit);
  });
  it('TONU bills fee plus detention and pays once', () => {
    const r = calculateLoadProfit(load('t', { status:LoadStatus.TONU, rate:100, tonuFee:100, detentionAmount:50, miles:0, isFactored:false }), { driver });
    expect(r.revenue).toBe(150);
    expect(r.driverPay).toBe(150);
    expect(r.dispatcherCommission).toBe(0);
  });
  it('owner operator profit is company share', () => {
    const oo = { id:'oo', type:'OwnerOperator', payment:{ type:'percentage', percentage:80 } } as never;
    const r = calculateLoadProfit(load('o', { isFactored:false, grandTotal:1000, rate:1000, miles:100 }), { driver:oo });
    expect(r.driverPay).toBe(800);
    expect(r.profit).toBe(200);
  });
  it('fuel estimate only with fuel data', () => {
    const base = calculateLoadProfit(load('f', { isFactored:false }), { driver });
    expect(base.fuelEstimate).toBeNull();
    const fuel = calculateLoadProfit(load('f', { isFactored:false }), { driver, fleetMpg:10, fuelExpenses:[{ date:'2026-12-02', type:'fuel', amount:400, gallons:100 }] as never });
    expect(fuel.fuelEstimate).toBe(40);
    expect(fuel.profit).toBe(860);
  });
});

it('uses the invoice fallback for a legacy TONU without a separate fee', () => {
  const legacy = load('legacy', {
    status: LoadStatus.Invoiced, statusHistory: [{ status: LoadStatus.TONU }],
    rate: 250, detentionAmount: 50, layoverAmount: 40, isFactored: false,
  });
  expect(calculateLoadProfit(legacy, { driver }).revenue).toBe(340);
});
