import { describe, it, expect } from 'vitest';
import { buildSettlementTotals } from '../settlementRulesT2';

describe('T6t owner driver box is ignored on an owner operator', () => {
  it('O/O with the box on: no dispatch fee taken', () => {
    const oo = { id: 'o1', firstName: 'O', lastName: 'O', type: 'OwnerOperator', employeeType: 'driver',
      payment: { type: 'percentage', percentage: 88, ownerDriver: true, deductDispatchFee: true } } as never;
    const r = buildSettlementTotals({ type: 'driver', driver: oo, expenses: [], periodStart: '2026-12-01', periodEnd: '2026-12-07',
      loads: [{ id: 'l1', status: 'delivered', rate: 2000, grandTotal: 2000, deliveryDate: '2026-12-04', driverId: 'o1', dispatcherCommissionAmount: 200 }] } as never);
    expect(Number(r.deductions.ownerDispatchFee || 0)).toBe(0);
    expect(r.grossPay).toBe(1760);
  });
});
