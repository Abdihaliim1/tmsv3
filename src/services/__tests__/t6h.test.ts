import { describe, it, expect, vi } from 'vitest';
import { assertEmptyMoveDate, computeTripStatus } from '../tripEmptyMove';
import { getActiveEmptyMoveOptions } from '../emptyMoveOptions';
import { runImportRows } from '../importRunner';
import { mapImportColumns, csvRowsToObjects } from '../importCsv';
import { exportLoadsToCSV } from '../exportService';
import { LoadStatus } from '../../types';

describe('T6h empty move', () => {
  it('requires a date', () => {
    expect(() => assertEmptyMoveDate(true, '')).toThrow('Date is required.');
    expect(() => assertEmptyMoveDate(true, '2026-12-04')).not.toThrow();
  });
  it('uses local today for status at 11:30pm', () => {
    expect(computeTripStatus('2026-12-04', '2026-12-04', new Date(2026, 11, 4, 23, 30))).toBe('in_progress');
  });
  it('filters inactive trucks and drivers', () => {
    const out = getActiveEmptyMoveOptions(
      [{ id:'t1', status:'active' }, { id:'t2', status:'inactive' }] as never,
      [{ id:'d1', status:'active' }, { id:'d2', status:'inactive' }] as never,
    );
    expect(out.trucks.map(t => t.id)).toEqual(['t1']);
    expect(out.drivers.map(d => d.id)).toEqual(['d1']);
  });
});

describe('T6h import', () => {
  it('exports duplicates into skipped rows with real row numbers', async () => {
    const rows = [{ loadNumber:'L-100' }, { loadNumber:'L-100' }, { loadNumber:'L-3', miles:'bad', rate:'bad' }, { loadNumber:'L-4', miles:'bad', rate:'bad' }];
    const res = await runImportRows({ rows, startRow:2, importRow: async (row:any) => {
      if (row.loadNumber === 'L-100' && rows.indexOf(row) === 1) return 'warning:Duplicate load number L-100 (skipped)';
      if (row.loadNumber === 'L-100') return 'success';
      return `Load ${row.loadNumber}: bad row`;
    }});
    expect(res.warnings).toBe(1);
    expect(res.errorList.map(e => e.match(/^Row (\d+)/)?.[1])).toEqual(['3','4','5']);
  });
  const fields = {
    loadNumber:['loadnumber'], status:['status'], customerName:['customer','customername','broker'],
    originCity:['origin','origincity'], originState:['originstate'], destCity:['destination','destinationcity'], destState:['destinationstate'],
    rate:['rate'], miles:['miles'], pickupDate:['pickupdate'], deliveryDate:['deliverydate'],
  };
  it('exact header names win', () => {
    const mapping = mapImportColumns(['Broker','Customer','Origin','Origin City','Origin State','Destination','Destination City'], fields);
    expect(mapping.Customer).toBe('customerName');
    expect(mapping['Origin City']).toBe('originCity');
    expect(mapping['Origin State']).toBe('originState');
    expect(mapping['Destination City']).toBe('destCity');
  });
  it('round trip keeps customer and origin', () => {
    const csv = exportLoadsToCSV([{ id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, customerName:'Acme Foods', originCity:'Columbus', originState:'OH', destCity:'Dallas', destState:'TX', rate:1000, miles:100, pickupDate:'2026-12-01', deliveryDate:'2026-12-02' } as never]);
    const rows = csvRowsToObjects(csv);
    const mapping = mapImportColumns(Object.keys(rows[0]), fields);
    const mapped: Record<string,string> = {};
    Object.entries(mapping).forEach(([header, field]) => { mapped[field] = rows[0][header]; });
    expect(mapped.customerName).toBe('Acme Foods');
    expect(mapped.originCity).toBe('Columbus');
    expect(mapped.originState).toBe('OH');
    expect(mapped.destCity).toBe('Dallas');
  });
  it('old Broker/Origin aliases still map', () => {
    const mapping = mapImportColumns(['Broker','Origin'], fields);
    expect(mapping.Broker).toBe('customerName');
    expect(mapping.Origin).toBe('originCity');
  });
});

import { persistNewTripWithRollback } from '../tripEmptyMove';
describe('T6h trip save rollback', () => {
  it('removes the new trip when save fails', async () => {
    let list: Array<{id:string}> = [];
    const setTrips = (u: (p: Array<{id:string}>) => Array<{id:string}>) => { list = u(list); };
    const onError = vi.fn();
    await persistNewTripWithRollback({ trip:{ id:'new' }, setTrips, save: async () => { throw new Error('PERMISSION_DENIED'); }, onError });
    expect(list).toEqual([]);
    expect(onError).toHaveBeenCalled();
  });
});
