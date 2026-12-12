import { describe, it, expect } from 'vitest';
import { buildUnitOperatingRows } from '../unitOperating';
describe('T6t unit operating income counts TONU like the P&L', () => {
  it('truck 101: 2,300 load + 250 TONU = 2,550 revenue', () => {
    const r = buildUnitOperatingRows({
      loads: [
        { id: 'L1', status: 'delivered', rate: 2000, fscAmount: 200, detentionAmount: 100, miles: 800, deliveryDate: '2026-03-10', pickupDate: '2026-03-09', driverId: 'C1', truckId: 'T1' },
        { id: 'L4', status: 'tonu', rate: 1800, tonuFee: 250, miles: 0, deliveryDate: '2026-03-10', pickupDate: '2026-03-09', driverId: 'C1', truckId: 'T1' },
      ] as any, trucks: [{ id: 'T1', number: '101' }] as any, expenses: [], drivers: [{ id: 'C1', type: 'Company', payment: { type: 'per_mile', perMileRate: 0.6 } }] as any,
      employees: [], settlements: [], invoices: [], factoringCompanies: [], periodStart: new Date(2026, 2, 1), periodEnd: new Date(2026, 2, 31, 23, 59, 59),
    } as any);
    expect(r.rows.find(x => x.id === 'T1')?.revenue).toBe(2550);
  });
});
