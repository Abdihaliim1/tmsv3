import { describe, it, expect, vi, beforeEach } from 'vitest';
const saveTask = vi.fn(async () => {});
vi.mock('../firestoreService', () => ({
  saveTask: (...a: unknown[]) => saveTask(...a),
  loadTasksCollection: vi.fn(async () => []),
  deleteTaskDoc: vi.fn(async () => {}),
}));
import { saveTasks, resetSavedTaskCache } from '../workflow/taskService';
const task = (id:string, updatedAt='2026-01-01') => ({ id, title:id, status:'open', priority:'medium', entityType:'load', entityId:'l1', createdAt:'2026-01-01', updatedAt } as never);
describe('T5p task write storm', () => {
  beforeEach(() => { saveTask.mockClear(); resetSavedTaskCache(); });
  it('300 saved tasks + 1 new writes only the new task', () => {
    const existing = Array.from({length:300},(_,i)=>task(`t${i}`));
    saveTasks('test', existing); expect(saveTask).toHaveBeenCalledTimes(300);
    saveTask.mockClear();
    saveTasks('test', [...existing, task('new')]);
    expect(saveTask).toHaveBeenCalledTimes(1);
  });
  it('unchanged reconcile save writes zero tasks', () => {
    const tasks = Array.from({length:10},(_,i)=>task(`t${i}`));
    saveTasks('test', tasks); saveTask.mockClear();
    saveTasks('test', tasks.map(t => ({ ...t, updatedAt:'2026-02-01' })));
    expect(saveTask).toHaveBeenCalledTimes(0);
  });
});

import { runImportRows } from '../importRunner';
describe('T5p import timeout', () => {
  it('5 rows, row 3 never resolves: 4 success and 1 timeout', async () => {
    let done = 0;
    const r = await runImportRows({ rows:[1,2,3,4,5], startRow:2, timeoutMs:20,
      importRow: async n => { if (n===3) return new Promise(() => {}); return 'success'; },
      onProgress: d => { done = d; },
    });
    expect(r.success).toBe(4);
    expect(r.errors).toBe(1);
    expect(r.errorList.join(' ')).toMatch(/timed out/i);
    expect(done).toBe(5);
  });
});

import { buildUnitOperatingRows } from '../unitOperating';
import { buildEmptyMoveIftaRows } from '../emptyMoveMiles';
import { calculateIFTAReturn } from '../iftaService';
import { defaultIFTARates } from '../iftaRates';
import { LoadStatus } from '../../types';
describe('T5p unit date rule', () => {
  // Owner decision (Dec 2026): an in-transit load earns no revenue until delivered.
  it('In Transit pick Nov 30 delivery Dec 2: no revenue in November or December until delivered', () => {
    const base = { loads:[{ id:'l1', loadNumber:'L1', status:LoadStatus.InTransit, rate:1000, grandTotal:1000, pickupDate:'2026-11-30', deliveryDate:'2026-12-02', truckId:'t1' }] as never[],
      trucks:[{id:'t1',number:'101',ownership:'owned'}] as never[], expenses:[], drivers:[], employees:[], settlements:[], invoices:[], factoringCompanies:[],
      periodStart:new Date(2026,10,1), periodEnd:new Date(2026,10,30,23,59,59) };
    expect(buildUnitOperatingRows(base).totals.revenue).toBe(0);
    expect(buildUnitOperatingRows({ ...base, periodStart:new Date(2026,11,1), periodEnd:new Date(2026,11,31) }).totals.revenue).toBe(0);
  });
});

describe('T5p empty move IFTA', () => {
  const trip = { id:'tr1', tripNumber:'T1', isEmptyMove:true, totalMiles:100, fromState:'TX', toState:'TX', pickupDate:'2026-11-03', truckId:'t1', driverId:'d1' } as never;
  it('owner-operator truck excluded, company truck included', () => {
    const ooRows = buildEmptyMoveIftaRows([trip], [{id:'d1',type:'OwnerOperator'} as never], [{id:'t1',ownership:'owner_operator'} as never]);
    const coRows = buildEmptyMoveIftaRows([trip], [{id:'d1',type:'Company'} as never], [{id:'t1',ownership:'owned'} as never]);
    const oo = calculateIFTAReturn({ quarter:'Q4', year:2026, rates:defaultIFTARates(), stateMiles:ooRows, fuelPurchases:[] } as never);
    const co = calculateIFTAReturn({ quarter:'Q4', year:2026, rates:defaultIFTARates(), stateMiles:coRows, fuelPurchases:[] } as never);
    expect(oo.totalMiles).toBe(0);
    expect(co.totalMiles).toBe(100);
  });
});

import { canImportAsDelivered, importedDeliveredHistory } from '../importDelivered';
describe('T5p imported delivered', () => {
  it('admin only, delivered only, never paid', () => {
    expect(canImportAsDelivered('admin','delivered',true)).toBe(true);
    expect(canImportAsDelivered('dispatcher','delivered',true)).toBe(false);
    expect(canImportAsDelivered('admin','paid',true)).toBe(false);
    expect(canImportAsDelivered('admin','delivered',false)).toBe(false);
    expect(importedDeliveredHistory('now','Admin')[0].note).toBe('Imported as delivered');
  });
});
