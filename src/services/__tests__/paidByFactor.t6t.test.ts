import { describe, it, expect } from 'vitest';
import { isPaidByFactor } from '../factoringFundingFlow';
import { calculateOutstandingBalance } from '../paymentService';

const invoice = (patch: any = {}) => ({ id: 'i1', invoiceNumber: 'I1', amount: 1000, status: 'pending', isFactored: true, loadIds: ['l1'], ...patch } as never);
describe('T6t paid-by-factor agrees with the balance', () => {
  it('a load marked payment received counts as funded, like the balance does', () => {
    const load = { id: 'l1', grandTotal: 1000, isFactored: true, paymentReceived: true } as never;
    expect(calculateOutstandingBalance(invoice(), [load])).toBe(0);
    expect(isPaidByFactor(invoice(), [load])).toBe(true);
  });
  it('a no-load factored invoice marked funded is paid by the factor', () => {
    expect(isPaidByFactor(invoice({ loadIds: [], fundingStatus: 'funded' }), [])).toBe(true);
    expect(isPaidByFactor(invoice({ loadIds: [] }), [])).toBe(false);
  });
  it('a missing load is not treated as funded', () => {
    expect(isPaidByFactor(invoice(), [])).toBe(false);
  });
});
