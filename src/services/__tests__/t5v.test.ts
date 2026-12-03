import { describe, it, expect, vi } from 'vitest';
import { clearCompanyCachesOnLogout } from '../../utils/storage';
import { buildSettlementTotals } from '../settlementRulesT2';
import { buildUnitOperatingRows } from '../unitOperating';
import { calculatePeriodFinancials } from '../businessLogic';
import { buildLoadCopy } from '../loadCopy';
import { LoadStatus } from '../../types';

describe('T5v', () => {
  it('clears company keys but keeps theme/datApiKey', () => {
    localStorage.setItem('importHistory','x'); localStorage.setItem('tms_t1_loads','[]'); localStorage.setItem('audit_logs_x','[]');
    localStorage.setItem('somtms_activeTenantId','t1'); localStorage.setItem('theme','dark'); localStorage.setItem('datApiKey','k');
    sessionStorage.setItem('somtms_activeTenantId','t1'); sessionStorage.setItem('alertLoadIds','[]');
    clearCompanyCachesOnLogout();
    expect(localStorage.getItem('tms_t1_loads')).toBeNull();
    expect(localStorage.getItem('importHistory')).toBeNull();
    expect(localStorage.getItem('somtms_activeTenantId')).toBeNull();
    expect(sessionStorage.getItem('somtms_activeTenantId')).toBeNull();
    expect(localStorage.getItem('theme')).toBe('dark');
    expect(localStorage.getItem('datApiKey')).toBe('k');
  });
  it('recovers a fuel expense dated on date-only period end', () => {
    const driver = { id:'d1', currentTruckId:'t1', type:'OwnerOperator', deductionPreferences:{fuel:true} } as never;
    const load = { id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, rate:1000, deliveryDate:'2026-11-16', pickupDate:'2026-11-16' } as never;
    const exp = { id:'e1', type:'fuel', amount:80, date:'2026-11-22', status:'approved', paidBy:'company', driverId:'d1' } as never;
    const built = buildSettlementTotals({ type:'driver', driver, loads:[load], expenses:[exp], taxType:'1099', periodStart:'2026-11-16', periodEnd:'2026-11-22' } as never);
    expect(built.recoveredExpenses.some(r => r.expenseId === 'e1')).toBe(true);
    expect(built.recoveredExpenses.reduce((s,r)=>s+r.amount,0)).toBe(80);
  });
  it('unit totals equal P&L for truck/no-truck/lumper/lease/factoring fixture', () => {
    const start = new Date(2026,10,1), end = new Date(2026,10,30,23,59,59);
    const loads = [
      { id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, rate:3000, grandTotal:3000, deliveryDate:'2026-11-10', truckId:'t1', driverId:'d1' },
      { id:'l2', loadNumber:'L2', status:LoadStatus.Delivered, rate:2000, grandTotal:2000, lumperFee:200, lumperAmount:200, lumperPaidBy:'company', deliveryDate:'2026-11-12', driverId:'d1' },
      { id:'l3', loadNumber:'L3', status:LoadStatus.Delivered, rate:1500, grandTotal:1500, deliveryDate:'2026-11-15', truckId:'t1', driverId:'d1', isFactored:true, invoiceId:'i1' },
    ] as never[];
    const trucks = [{ id:'t1', number:'101', ownership:'leased', monthlyPayment:1200, leaseStartDate:'2026-11-01' }] as never[];
    const expenses = [{ id:'e1', truckId:'t1', type:'insurance', amount:450, date:'2026-11-02', status:'approved', paidBy:'company' }, { id:'e2', type:'office', amount:100, date:'2026-11-03', status:'approved', paidBy:'company' }] as never[];
    const drivers = [{ id:'d1', type:'Company', payment:{type:'percentage',percentage:30} }] as never[];
    const settlements = [{ id:'s1', type:'driver', status:'processed', loads:[{ loadId:'l1', basePay:900 }] }] as never[];
    const invoices = [{ id:'i1', loadIds:['l3'], isFactored:true, factoringFeePercent:2.5 }] as never[];
    const input = { loads,trucks,expenses,drivers,employees:[],settlements,invoices,factoringCompanies:[],periodStart:start,periodEnd:end };
    const unit = buildUnitOperatingRows(input);
    const shared = calculatePeriodFinancials(input);
    expect(unit.totals.revenue).toBe(shared.revenue);
    expect(unit.totals.driver).toBe(shared.driverPay);
    expect(unit.totals.factoring).toBe(shared.factoringFees);
    expect(unit.totals.net).toBe(shared.netProfit);
  });
  it('copy clears lock/delivery/invoice/settlement', () => {
    const copy = buildLoadCopy({ id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, isLocked:true, invoiceId:'i1', settlementId:'s1', factoringStatus:'funded', deliveredAt:'2026-11-01' } as never);
    expect(copy.status).toBe(LoadStatus.Available);
    expect(copy.isLocked).toBe(false);
    expect(copy.invoiceId).toBeUndefined();
    expect(copy.settlementId).toBeUndefined();
    expect(copy.factoringStatus).toBeUndefined();
    expect(copy.id).toBeUndefined();
  });
});

import { isLoadLocked } from '../loadLocking';
import { resolveSettlementPeriod } from '../settlementPeriodResolver';
import { buildSettlementTotals } from '../settlementRulesT2';
import { formatLocalDate } from '../../utils/dateOnly';
describe('T5w', () => {
  it('unlocks Available copy even with stale isLocked', () => {
    expect(isLoadLocked({ status: LoadStatus.Available, isLocked: true } as never)).toBe(false);
    expect(isLoadLocked({ status: LoadStatus.Delivered, isLocked: false } as never)).toBe(true);
  });
  it('weekly summary recovers last-day expense and matches saved period', () => {
    const period = resolveSettlementPeriod({ periodMode:'week', selectedWeek:'2026-W47', loadDates:[new Date(2026,10,18)] });
    expect(period).not.toBeNull();
    const driver = { id:'d1', currentTruckId:'t1', type:'OwnerOperator', deductionPreferences:{fuel:true} } as never;
    const load = { id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, rate:1000, deliveryDate:'2026-11-18', pickupDate:'2026-11-18' } as never;
    const exp = { id:'e1', type:'fuel', amount:80, date:'2026-11-22', status:'approved', paidBy:'company', driverId:'d1' } as never;
    const built = buildSettlementTotals({ type:'driver', driver, loads:[load], expenses:[exp], periodStart:formatLocalDate(period!.start), periodEnd:formatLocalDate(period!.end) } as never);
    expect(built.recoveredExpenses.reduce((s,r)=>s+r.amount,0)).toBe(80);
  });
});

import { editRequiresReason } from '../loadReason';
describe('T5w reason gate', () => {
  it('Available copy does not need reason; delivered rate does', () => {
    expect(editRequiresReason({ status: LoadStatus.Available, isLocked: true } as never, { truckId:'t2' })).toBe(false);
    expect(editRequiresReason({ status: LoadStatus.Delivered, isLocked: false } as never, { rate: 2000 })).toBe(true);
  });
});

import { completeAddLoadsToSettlement } from '../part2T3d';
describe('T5x add-loads close', () => {
  it('closes and clears selection', () => {
    const close=vi.fn(), clearLoads=vi.fn(), clearDriver=vi.fn(), clearDispatcher=vi.fn();
    completeAddLoadsToSettlement({ close, clearLoads, clearDriver, clearDispatcher });
    expect(close).toHaveBeenCalled(); expect(clearLoads).toHaveBeenCalled();
    expect(clearDriver).toHaveBeenCalled(); expect(clearDispatcher).toHaveBeenCalled();
  });
});
