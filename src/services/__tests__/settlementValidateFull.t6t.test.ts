import { describe, it, expect } from 'vitest';
import { computeSettlementPay, validateSettlementPay } from '../settlementMath';

describe('T6t settlement check accepts totals that include taxes, lumper and the owner dispatch fee', () => {
  it('W-2 company driver with lumper paid back: valid', () => {
    const inputs = { taxType: 'w2' as const, driverType: 'Company', fuel: 0, insurance: 0 };
    const r = computeSettlementPay([{ basePay: 1000, lumperReimbursement: 150 }], inputs);
    expect(r.taxes.total).toBeCloseTo(171.5, 2);
    expect(r.netPay).toBeCloseTo(978.5, 2);
    expect(validateSettlementPay(r, inputs)).toEqual({ valid: true, errors: [] });
  });
  it('owner driver with a dispatch fee: valid', () => {
    const inputs = { driverType: 'OwnerOperator', ownerDispatchFee: 120, fuel: 50 };
    const r = computeSettlementPay([{ basePay: 2000 }], inputs);
    expect(r.totalDeductions).toBe(170);
    expect(validateSettlementPay(r, inputs)).toEqual({ valid: true, errors: [] });
  });
  it('a tampered net is still caught', () => {
    const inputs = { taxType: 'w2' as const, driverType: 'Company' };
    const r = computeSettlementPay([{ basePay: 1000 }], inputs);
    expect(validateSettlementPay({ ...r, netPay: r.netPay + 1 }, inputs).valid).toBe(false);
  });
});
