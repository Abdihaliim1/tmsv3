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
