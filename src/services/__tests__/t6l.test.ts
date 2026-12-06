import { describe, it, expect, vi, afterEach } from 'vitest';
process.env.TZ = 'America/New_York';
import { calculateDriverPay } from '../businessLogic';
import { buildSettlementTotals, isLoadEligibleForSettlement } from '../settlementRulesT2';
import { calculateFscAmount } from '../loadInputs';
import { calculateARAgingBuckets } from '../paymentService';
import { buildMarkLoadFundedPatch, deriveInvoiceFundingFromLoads } from '../factoringFunding';
import { LoadStatus } from '../../types';

const tonu = (patch: Record<string,unknown> = {}) => ({ id:'t1', loadNumber:'T1', status:LoadStatus.TONU, rate:100, tonuFee:100, miles:0, deliveryDate:'2026-12-04', pickupDate:'2026-12-04', ...patch } as never);
const drivers = {
  perMile: { id:'p', type:'Company', payment:{ type:'per_mile', perMileRate:0.6 } } as never,
  percentage: { id:'pct', type:'Company', payment:{ type:'percentage', percentage:70 } } as never,
  flat: { id:'f', type:'Company', payment:{ type:'flat_rate', flatRate:500 } } as never,
};
const build = (load: never, driver: never) => buildSettlementTotals({ type:'driver', driver, loads:[load], expenses:[], taxType:'1099', periodStart:'2026-12-01', periodEnd:'2026-12-07' } as never);

describe('T6l TONU/FSC/AR/eligibility/factoring', () => {
  it('TONU pays fee only for all pay types', () => {
    expect(calculateDriverPay(tonu(), drivers.perMile)).toBe(100);
    expect(calculateDriverPay(tonu(), drivers.percentage)).toBe(100);
    expect(calculateDriverPay(tonu(), drivers.flat)).toBe(100);
    expect(build(tonu(), drivers.perMile).grossPay).toBe(100);
    expect(build(tonu(), drivers.percentage).grossPay).toBe(100);
    expect(build(tonu(), drivers.flat).grossPay).toBe(100);
  });
  it('TONU adds detention once; normal per-mile intact; stored pay wins', () => {
    expect(build(tonu({ detentionAmount:50 }), drivers.perMile).grossPay).toBe(150);
    expect(calculateDriverPay({ id:'n', loadNumber:'N', status:LoadStatus.Delivered, rate:1000, miles:500, deliveryDate:'2026-12-04', pickupDate:'2026-12-04' } as never, drivers.perMile)).toBe(300);
    expect(calculateDriverPay(tonu({ driverTotalGross:120 }), drivers.perMile)).toBe(120);
  });
  it('saved FSC survives missing type/rate', () => {
    expect(calculateFscAmount({ enabled:true, type:undefined, rate:0, miles:400, linehaul:1850, savedAmount:100 })).toBe(100);
    expect(calculateFscAmount({ enabled:true, type:'per_mile', rate:0.25, miles:400, linehaul:1850, savedAmount:100 })).toBe(100);
    expect(calculateFscAmount({ enabled:false, type:'flat', rate:75, miles:0, linehaul:0, savedAmount:100 })).toBe(0);
  });
  it('AR five buckets use local dates', () => {
    const inv = (id:string, due:string, status='pending', paid=0) => ({ id, dueDate:due, status, amount:500, paidAmount:paid } as never);
    const b = calculateARAgingBuckets([inv('a','2026-11-24'), inv('b','2026-10-25'), inv('c','2026-12-10'), inv('d','2026-10-01','paid',500)], new Date(2026,11,4));
    expect(b.days1_30).toBe(500); expect(b.days31_60).toBe(500); expect(b.current).toBe(500); expect(b.total).toBe(1500);
  });
  it('settlement eligibility includes TONU for driver only', () => {
    expect(isLoadEligibleForSettlement({ status:LoadStatus.TONU } as never, 'driver')).toBe(true);
    expect(isLoadEligibleForSettlement({ status:LoadStatus.TONU } as never, 'dispatcher')).toBe(false);
    expect(isLoadEligibleForSettlement({ status:LoadStatus.Delivered } as never, 'driver')).toBe(true);
    expect(isLoadEligibleForSettlement({ status:LoadStatus.Delivered } as never, 'dispatcher')).toBe(true);
    expect(isLoadEligibleForSettlement({ status:LoadStatus.InTransit } as never, 'driver')).toBe(false);
  });
  it('funded one-load factored invoice derives paid and local dates', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-05T04:30:00Z'));
    try {
      const load = { id:'l1', factoringStatus:'funded', isFactored:true, factoringCompanyId:'fc', factoringFeePercent:2.5 } as never;
      const invoice = { id:'i1', loadIds:['l1'], isFactored:true, amount:1000, factoringFee:25, status:'pending', factoringFeePercent:2.5 } as never;
      const patch = buildMarkLoadFundedPatch(load, invoice);
      expect(patch.paymentReceivedDate).toBe('2026-12-04');
      const fundedLoad = { ...load, ...patch } as never;
      expect(deriveInvoiceFundingFromLoads({ ...invoice, status:'pending' } as never, [fundedLoad]).status).toBe('paid');
      expect(deriveInvoiceFundingFromLoads({ ...invoice, status:'pending' } as never, [fundedLoad]).factorFundedDate).toBe('2026-12-04');
    } finally {
      vi.useRealTimers();
    }
  });
});
