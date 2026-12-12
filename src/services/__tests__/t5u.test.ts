import { describe, it, expect } from 'vitest';
import { buildAddLoadsPlan, getRecoverableOOExpenses } from '../settlementRulesT2';
import { importHistoryStatus } from '../importRunner';
import { calculateInvoiceListStats, effectiveInvoiceStatus } from '../invoiceListStats';
import { clearCompanyCachesOnLogout } from '../../utils/storage';
import { LoadStatus } from '../../types';
const load = (id:string, miles:number) => ({ id, loadNumber:id, status:LoadStatus.Delivered, rate:1000, miles, deliveryDate:'2026-11-02', pickupDate:'2026-11-01' } as never);
describe('T5u', () => {
  it('add loads recomputes total miles and insurance once', () => {
    const settlement = { id:'s1', type:'driver', status:'pending', loadIds:['l1'], loadId:'l1', periodStart:'2026-11-01', periodEnd:'2026-11-07', settlementNumber:'S1' } as never;
    const driver = { id:'d1', type:'OwnerOperator', payment:{weeklyInsurance:100}, deductionPreferences:{insurance:true} } as never;
    const plan = buildAddLoadsPlan({ settlement, allLoads:[load('l1',500),load('l2',500)], addedLoadIds:['l2'], driver, expenses:[] });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.updatedSettlement.totalMiles).toBe(1000);
    expect(plan.updatedSettlement.deductions?.insurance).toBe(100);
  });
  it('last-day OO expense is recovered for date-only period end', () => {
    const driver = { id:'d1', currentTruckId:'t1', type:'OwnerOperator', deductionPreferences:{fuel:true} } as never;
    const exp = { id:'e1', type:'fuel', amount:80, date:'2026-11-07', status:'approved', paidBy:'company', driverId:'d1' } as never;
    expect(getRecoverableOOExpenses([exp], driver, new Date(2026,10,1), new Date(2026,10,7,23,59,59,999))).toHaveLength(1);
  });
  it('overdue and partial statuses do not double count', () => {
    const yd = new Date(); yd.setDate(yd.getDate() - 1);
    const yesterday = `${yd.getFullYear()}-${String(yd.getMonth()+1).padStart(2,'0')}-${String(yd.getDate()).padStart(2,'0')}`;
    const inv = { id:'i1', status:'pending', amount:1000, paidAmount:0, dueDate:yesterday } as never;
    expect(effectiveInvoiceStatus(inv)).toBe('overdue');
    const stats = calculateInvoiceListStats([inv]);
    expect(stats.overdue).toBe(1000); expect(stats.pending).toBe(0);
    const partial = { id:'i2', status:'pending', amount:3350, paidAmount:1000, dueDate:yesterday } as never;
    expect(effectiveInvoiceStatus(partial)).toBe('overdue');
    expect(calculateInvoiceListStats([partial]).overdue).toBe(2350);
  });
  it('clears import and company caches on logout', () => {
    localStorage.setItem('importHistory','x'); localStorage.setItem('tms_t1_company_profile','{}'); localStorage.setItem('theme','dark');
    clearCompanyCachesOnLogout();
    expect(localStorage.getItem('importHistory')).toBeNull();
    expect(localStorage.getItem('tms_t1_company_profile')).toBeNull();
    expect(localStorage.getItem('theme')).toBe('dark');
  });
  it('history badge uses status', () => {
    expect(importHistoryStatus({ status:'partial', errors:1 })).toBe('Partial');
    expect(importHistoryStatus({ errors:1 })).toBe('Failed');
  });
});
