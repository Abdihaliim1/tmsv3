import { describe, it, expect } from 'vitest';
import { filterLoadsBySearch } from '../loadSearch';
import { calculateFscAmount, calculateDetentionAmount } from '../loadInputs';
import { buildSettlementTotals } from '../settlementRulesT2';
import { exportLoadsToCSV } from '../exportService';
import { csvRowsToObjects, mapImportColumns } from '../importCsv';
import { calculateAging } from '../paymentService';
import { canAccessPage, canSeeInvoicesNav } from '../rbac';
import { LoadStatus } from '../../types';

describe('T6k search/fsc/detention/tonu/csv/ar', () => {
  it('search handles missing fields', () => {
    const load = { id:'x', loadNumber:'OTHER-1', customerName:'Other Co', rate:100, status:LoadStatus.Available } as never;
    expect(() => filterLoadsBySearch([load], 'other')).not.toThrow();
    expect(filterLoadsBySearch([load], 'other')).toHaveLength(1);
    expect(filterLoadsBySearch([load], 'dallas')).toHaveLength(0);
  });
  it('FSC amounts', () => {
    expect(calculateFscAmount({ enabled:true, type:'per_mile', rate:0.25, miles:400, linehaul:1850 })).toBe(100);
    expect(calculateFscAmount({ enabled:true, type:'percentage', rate:10, miles:400, linehaul:1850 })).toBe(185);
    expect(calculateFscAmount({ enabled:true, type:'flat', rate:75, miles:400, linehaul:1850 })).toBe(75);
    expect(calculateFscAmount({ enabled:false, type:'flat', rate:75, miles:400, linehaul:1850 })).toBe(0);
  });
  it('detention keeps saved amount without hours/rate and recalculates when both set', () => {
    expect(calculateDetentionAmount(0, 0, 200)).toBe(200);
    expect(calculateDetentionAmount(2, 50, 200)).toBe(100);
  });
  it('TONU is paid once', () => {
    const driver = { id:'d1', type:'Company', payment:{ type:'flat_rate', flatRate:100, fuelSurcharge:false } } as never;
    const load = { id:'l1', loadNumber:'L1', status:LoadStatus.TONU, rate:100, tonuFee:100, deliveryDate:'2026-12-04', pickupDate:'2026-12-04' } as never;
    const b = buildSettlementTotals({ type:'driver', driver, loads:[load], expenses:[], taxType:'1099', periodStart:'2026-12-01', periodEnd:'2026-12-07' } as never);
    expect(b.grossPay).toBe(100);
  });
  it('CSV round trip carries truck and trailer', () => {
    const csv = exportLoadsToCSV([{ id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, customerName:'Acme Foods', originCity:'Columbus', originState:'OH', destCity:'Dallas', destState:'TX', rate:1000, miles:100, truckNumber:'102', trailerNumber:'T202', pickupDate:'2026-12-01', deliveryDate:'2026-12-02' } as never]);
    const rows = csvRowsToObjects(csv);
    const fields = { truckNumber:['truck','trucknumber','unit'], trailerNumber:['trailer','trailernumber'], customerName:['customer','customername','broker'], originCity:['origin','origincity'], originState:['originstate'], destCity:['destination','destinationcity'] };
    const mapping = mapImportColumns(Object.keys(rows[0]), fields);
    const mapped: Record<string,string> = {};
    Object.entries(mapping).forEach(([h,f]) => { mapped[f] = rows[0][h]; });
    expect(mapped.truckNumber).toBe('102');
    expect(mapped.trailerNumber).toBe('T202');
    expect(mapped.customerName).toBe('Acme Foods');
    expect(mapped.originCity).toBe('Columbus');
  });
  it('AR aging puts 40 days past due in 31-60 and paid in no bucket', () => {
    const inv = { id:'i1', status:'pending', amount:500, paidAmount:0, dueDate:'2026-10-25' } as never;
    expect(calculateAging(inv, new Date(2026,11,4)).days31_60).toBe(500);
    const paid = { id:'i2', status:'paid', amount:500, paidAmount:500, dueDate:'2026-10-25' } as never;
    expect(calculateAging(paid, new Date(2026,11,4)).total).toBe(0);
  });
  it('sidebar role gate follows invoices', () => {
    expect(canAccessPage('admin', 'AccountReceivables')).toBe(true);
    expect(canAccessPage('accountant', 'AccountReceivables')).toBe(true);
    expect(canAccessPage('driver', 'AccountReceivables')).toBe(false);
    expect(canSeeInvoicesNav('driver')).toBe(false);
    expect(canSeeInvoicesNav('viewer')).toBe(false);
    expect(canSeeInvoicesNav('admin')).toBe(true);
  });
});
