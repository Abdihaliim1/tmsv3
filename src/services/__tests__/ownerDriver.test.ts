import { describe, it, expect } from 'vitest';
import { buildSettlementTotals, settlementDisplayNet } from '../settlementRulesT2';
import { calculatePeriodFinancials } from '../businessLogic';
import { calculateIFTAReturn } from '../iftaService';
import { defaultIFTARates } from '../iftaRates';
import { buildNormalizedPaymentSave } from '../driverPaymentNormalize';
import { sumStoredDeductions } from '../settlementMath';
import { LoadStatus } from '../../types';

const owner = {
  id:'od', firstName:'Own', lastName:'Er', type:'Company', taxType:'w2', employeeType:'driver',
  payment:{ type:'percentage', percentage:1, ownerDriver:true, deductDispatchFee:false, tonuToDriver:true },
} as never;
const load = (patch: Record<string,unknown> = {}) => ({
  id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, rate:2000, grandTotal:2000,
  deliveryDate:'2026-12-04', pickupDate:'2026-12-01', driverId:'od', truckId:'t1', ...patch,
} as never);
const build = (driver: never, loads: never[], extra: Record<string,unknown> = {}) => buildSettlementTotals({
  type:'driver', driver, loads, expenses:[], taxType:(driver as any).taxType,
  periodStart:'2026-12-01', periodEnd:'2026-12-07', ...extra,
} as never);

describe('owner driver', () => {
  it('ignores W-2 tax and pays 100% plus detention', () => {
    const r = build(owner, [load({ detentionAmount:75 })]);
    expect(r.grossPay).toBe(2075);
    expect(r.taxes.total).toBe(0);
    expect(r.netPay).toBe(2075);
  });
  it('takes per-load dispatch commission off owner pay only', () => {
    const driver = { ...(owner as any), payment:{ ...(owner as any).payment, deductDispatchFee:true } } as never;
    const dispatcher = { id:'disp', firstName:'D', lastName:'X', employeeType:'dispatcher', dispatcherCommissionType:'percentage', dispatcherCommissionRate:10 } as never;
    const r = build(driver, [load({ dispatcherCommissionAmount:200 })]);
    expect(r.deductions.ownerDispatchFee).toBe(200);
    expect(r.netPay).toBe(1800);
    const own = buildSettlementTotals({ type:'dispatcher', dispatcher, loads:[load()], expenses:[], periodStart:'2026-12-01', periodEnd:'2026-12-07' } as never);
    expect(own.grossPay).toBe(200);
    expect(own.netPay).toBe(200);
  });
  it('takes nothing on TONU and nothing when box off', () => {
    const driver = { ...(owner as any), payment:{ ...(owner as any).payment, deductDispatchFee:true } } as never;
    const t = build(driver, [load({ status:LoadStatus.TONU, rate:100, tonuFee:100, detector:0, dispatcherCommissionAmount:9.2 })]);
    expect(t.deductions.ownerDispatchFee ?? 0).toBe(0);
    expect(build(owner, [load({ dispatcherCommissionAmount:200 })]).deductions.ownerDispatchFee ?? 0).toBe(0);
  });
  it('owner loads still count in P&L and company IFTA', () => {
    const fin = calculatePeriodFinancials({ loads:[load()], expenses:[], settlements:[], invoices:[], factoringCompanies:[], drivers:[owner], employees:[], trucks:[], periodStart:new Date(2026,11,1), periodEnd:new Date(2026,11,7,23,59,59) } as never);
    expect(fin.revenue).toBe(2000);
    const report = calculateIFTAReturn({ quarter:'Q4', year:2026, rates:defaultIFTARates(), stateMiles:[{ date:'2026-12-04', state:'TX', miles:100, status:'delivered', isCompanyTruck:true }], fuelPurchases:[] } as never);
    expect(report.totalMiles).toBe(100);
  });
  it('normalizes and keeps both flags', () => {
    const out = buildNormalizedPaymentSave('percentage', { ownerDriver:true, deductDispatchFee:true } as never, 100);
    expect(out.payment?.ownerDriver).toBe(true);
    expect(out.payment?.deductDispatchFee).toBe(true);
  });
  it('stored deduction sum includes dispatch fee', () => {
    expect(sumStoredDeductions({ ownerDispatchFee:200 } as never)).toBe(200);
  });
  it('processed settlement keeps its saved net when flags change later', () => {
    const saved = { id:'s', status:'processed', grossPay:2000, netPay:1800, totalDeductions:200, taxes:{total:0}, deductions:{ ownerDispatchFee:200 } } as never;
    expect(settlementDisplayNet(saved)).toBe(1800);
  });
});
