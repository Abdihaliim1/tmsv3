import { describe, it, expect } from 'vitest';
import { exportLoadsToCSV } from '../exportService';
import { csvRowsToObjects, mapImportColumns, normalizeImportedLoadStatus } from '../importCsv';
import { emptyMoveStateMiles } from '../emptyMoveMiles';
describe('T5o empty miles/export', () => {
  it('allocates same-state and split empty miles', () => {
    expect(emptyMoveStateMiles([{ isEmptyMove:true, totalMiles:150, fromState:'TX', toState:'TX' } as never])).toEqual([{state:'TX',miles:150}]);
    expect(emptyMoveStateMiles([{ isEmptyMove:true, totalMiles:150, fromState:'TX', toState:'' } as never])).toEqual([{state:'TX',miles:150}]);
    expect(emptyMoveStateMiles([{ isEmptyMove:true, totalMiles:151, fromState:'TX', toState:'OK' } as never])).toEqual([{state:'TX',miles:75.5},{state:'OK',miles:75.5}]);
  });
  it('round-trips status, city and state through export/import mapping', () => {
    const csv = exportLoadsToCSV([
      { loadNumber:'L1', status:'in_transit', originCity:'Austin', originState:'TX', destCity:'Tulsa', destState:'OK' },
      { loadNumber:'L2', status:'delivered_with_bol', originCity:'Dallas', originState:'TX', destCity:'Denver', destState:'CO' },
    ] as never);
    const rows = csvRowsToObjects(csv);
    const mapping = mapImportColumns(Object.keys(rows[0]), { status:['status'], originCity:['origincity'], originState:['originstate'], destCity:['destcity','destinationcity'], destState:['deststate','destinationstate'] });
    const back = rows.map(r => Object.fromEntries(Object.entries(mapping).map(([col,field]) => [field, r[col]])));
    expect(back[0]).toMatchObject({ status:'in_transit', originCity:'Austin', originState:'TX', destCity:'Tulsa', destState:'OK' });
    expect(normalizeImportedLoadStatus(back[1].status)).toBe('delivered_with_bol');
  });
});

import { buildUnitOperatingRows, sharedUnitCheck } from '../unitOperating';
import { LoadStatus } from '../../types';
describe('T5o unit totals', () => {
  it('sums equal shared financials', () => {
    const monthStart = new Date(2026,10,1); const monthEnd = new Date(2026,10,30,23,59,59);
    const loads = [
      { id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, rate:3000, grandTotal:3000, lumperFee:200, lumperAmount:200, lumperPaidBy:'broker', deliveryDate:'2026-11-10', truckId:'t1', driverId:'d1' },
      { id:'l2', loadNumber:'L2', status:LoadStatus.Delivered, rate:2000, grandTotal:2000, deliveryDate:'2026-11-15', truckId:'t2', driverId:'d1', isFactored:true, invoiceId:'i1' },
    ] as never[];
    const trucks = [{ id:'t1', number:'101', ownership:'leased', monthlyPayment:1200, leaseStartDate:'2026-11-01' }, { id:'t2', number:'102', ownership:'owned' }] as never[];
    const expenses = [{ id:'e1', truckId:'t1', type:'insurance', amount:450, date:'2026-11-02', status:'approved', paidBy:'company' }] as never[];
    const drivers = [{ id:'d1', type:'Company', payment:{type:'percentage',percentage:30} }] as never[];
    const base = { loads,trucks,expenses,drivers,employees:[],settlements:[],invoices:[{id:'i1',loadIds:['l2'],isFactored:true,factoringFeePercent:2.5}] as never[],factoringCompanies:[],periodStart:monthStart,periodEnd:monthEnd };
    const built = buildUnitOperatingRows(base);
    const shared = sharedUnitCheck(base);
    expect(built.totals.revenue).toBe(shared.revenue);
    expect(built.totals.expenses + built.totals.driver + built.totals.dispatcher + built.totals.factoring).toBe(shared.operatingExpenses + shared.factoringFees + shared.dispatcherCost + shared.driverPay);
    expect(built.totals.net).toBe(shared.netProfit);
  });
});

import { tripRevenueForLoads } from '../tripRevenue';
import { runImportRows } from '../importRunner';
describe('T5o trip/import', () => {
  it('trip revenue is sum of load revenue', () => {
    const load = { id:'l1', rate:1000, fscAmount:100, detentionAmount:50 } as never;
    expect(tripRevenueForLoads({}, [load])).toBe(1150);
    expect(tripRevenueForLoads({ isEmptyMove:true }, [load])).toBe(0);
  });
  it('batched import continues after one failure and reaches 100%', async () => {
    let calls=0, lastDone=0;
    const r = await runImportRows({ rows:Array.from({length:120},(_,i)=>i+1), startRow:2,
      importRow: async (n) => { calls++; if (n===60) throw new Error('boom'); return 'success'; },
      onProgress: (done)=>{ lastDone=done; },
    }).catch(e => ({error:e}));
    // runner currently lets thrown row abort; this expectation documents desired behavior
    expect(calls).toBe(120);
    expect((r as any).success).toBe(119);
    expect((r as any).errors).toBe(1);
    expect(lastDone).toBe(120);
  });
});
