import { describe, it, expect, vi } from 'vitest';
import { calculateTruckPeriodCosts } from '../fleetProfit';
import { calculateNewInvoiceFactoringFee } from '../invoiceFormMath';
import { resetSettlementManualEntries } from '../part2T3d';
import type { Expense, Truck } from '../../types';

describe('T5f Group 1 real paths', () => {
  it('counts lease plus insurance expense once', () => {
    const truck = { id:'t1', number:'101', monthlyPayment:1000, leaseStartDate:'2026-11-01' } as Truck;
    const exp = { id:'e1', truckId:'t1', type:'insurance', amount:500, date:'2026-11-01', status:'approved' } as Expense;
    const costs = calculateTruckPeriodCosts(truck, [exp], new Date(2026,10,1), new Date(2026,10,30));
    expect(costs.leasePayments).toBe(1000);
    expect(costs.operatingExpenses).toBe(500);
    expect(costs.total).toBe(1500);
    expect(costs.total).not.toBe(2000);
  });
  it('new invoice fee is 30.86', () => {
    expect(calculateNewInvoiceFactoringFee(1234.57, 2.5)).toBe(30.86);
  });
  it('driver switch reset calls every setter with 0', () => {
    const setters = Object.fromEntries(['fuel','insurance','other','dispatch','cashAdvance','tonu','layover','detention'].map(k => [k, vi.fn()]));
    resetSettlementManualEntries(setters);
    for (const spy of Object.values(setters)) expect(spy).toHaveBeenCalledWith(0);
  });
});

import { isInvoiceOverdueByDate, isPaidInMonth } from '../arDates';
import { exportLoadsToCSV } from '../exportService';
import { deleteThenUpdate, isActiveBroker, isActiveTrailer } from '../dataSafety';
import { LoadStatus } from '../../types';
import { parseCsv, normalizeImportedLoadStatus, parseImportedMiles, skippedRowsCsv, clearedImportState } from '../importCsv';

describe('T5f Group 2', () => {
  it('bad AR dates do not throw and are skipped', () => {
    expect(isInvoiceOverdueByDate('bad')).toBe(false);
    expect(isPaidInMonth('bad', 10, 2026)).toBe(false);
  });
  it('load CSV profit is exactly 399.99', () => {
    const csv = exportLoadsToCSV([{ id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, rate:1234.57, driverBasePay:834.58 } as never]);
    expect(csv).toContain('399.99');
    expect(csv).not.toContain('399.999');
  });
  it('deferred delete keeps item on failure, removes on success', async () => {
    const success = vi.fn(); const failure = vi.fn();
    await deleteThenUpdate(async () => { throw new Error('no'); }, success, failure);
    expect(success).not.toHaveBeenCalled(); expect(failure).toHaveBeenCalled();
    await deleteThenUpdate(async () => {}, success, failure);
    expect(success).toHaveBeenCalled();
  });
  it('filters inactive brokers and trailers', () => {
    expect(isActiveBroker({ isActive:false })).toBe(false);
    expect(isActiveBroker({ isActive:true })).toBe(true);
    expect(isActiveTrailer({ status:'inactive' })).toBe(false);
    expect(isActiveTrailer({ status:'available' })).toBe(true);
  });
});

describe('T5f Group 3 import', () => {
  it('parses quoted commas and doubled quotes', () => {
    expect(parseCsv('name,note\n"Smith, John","He said ""hi"""')[1]).toEqual(['Smith, John', 'He said "hi"']);
  });
  it('keeps valid status and defaults only empty/invalid', () => {
    expect(normalizeImportedLoadStatus('delivered')).toBe('delivered');
    expect(normalizeImportedLoadStatus('')).toBe('available');
    expect(normalizeImportedLoadStatus('nonsense')).toBe('available');
  });
  it('bad miles is an error, not zero', () => {
    expect(parseImportedMiles('abc').ok).toBe(false);
    expect(parseImportedMiles('').value).toBe(0);
  });
  it('builds skipped-row CSV and clears mapping on type change', () => {
    expect(skippedRowsCsv([{ row:2, reason:'bad miles' }])).toContain('"2","bad miles"');
    expect(clearedImportState()).toEqual({ selectedFiles:[], parsedData:[], fieldMapping:{} });
  });
});
