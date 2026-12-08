import { describe, it, expect } from 'vitest';
import { searchEverything, filterSearchByRole } from '../globalSearch';
const data = {
  loads: [
    { id:'l1', loadNumber:'LD-100', poNumber:'PO 55', customerName:'Acme Foods', driverId:'d1' },
    { id:'l2', loadNumber:'OTHER-1', customerName:'Other Co', driverId:'d2' },
  ] as never[],
  invoices: [{ id:'i1', invoiceNumber:'INV-2026-1001', customerName:'Acme Foods' }] as never[],
  settlements: [{ id:'s1', settlementNumber:'ST-2026-1001', driverName:'Wendy Two' }] as never[],
  employees: [{ id:'d1', firstName:'Wendy', lastName:'Two', employeeType:'driver' }] as never[],
  trucks: [{ id:'t1', number:'101', truckNumber:'101' }] as never[],
  trailers: [{ id:'tr1', trailerNumber:'T101', number:'T101' }] as never[],
};
describe('global search', () => {
  it('finds load number, PO, invoice, settlement, driver, truck and trailer ignoring case and spaces', () => {
    expect(searchEverything({ query:'ld-100', ...data })[0].id).toBe('l1');
    expect(searchEverything({ query:'po 55', ...data })[0].id).toBe('l1');
    expect(searchEverything({ query:'inv-2026-1001', ...data })[0].type).toBe('Invoice');
    expect(searchEverything({ query:'st-2026-1001', ...data })[0].type).toBe('Settlement');
    expect(searchEverything({ query:'wendy', ...data }).some(r => r.type === 'Driver')).toBe(true);
    expect(searchEverything({ query:'101', ...data }).some(r => r.type === 'Truck')).toBe(true);
    expect(searchEverything({ query:'t101', ...data }).some(r => r.type === 'Trailer')).toBe(true);
  });
  it('caps at 20 results and filters driver loads by driver', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ id:`m${i}`, loadNumber:`LOAD-${i}`, driverId:i === 0 ? 'd1' : 'd2' })) as never[];
    expect(searchEverything({ query:'load', loads:many })).toHaveLength(20);
    const results = searchEverything({ query:'load', loads:many });
    expect(filterSearchByRole(results, 'driver', 'd1', many as never)).toHaveLength(1);
  });
});
