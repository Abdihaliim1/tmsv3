import { describe, it, expect, vi } from 'vitest';
import { markAllFundedFlow } from '../factoringFundingFlow';
describe('T6q mark all pending', () => {
  it('excludes funded, held, rejected and payment-received loads', () => {
    const items = [
      { load:{ id:'submitted', factoringStatus:'submitted' } },
      { load:{ id:'funded', factoringStatus:'funded' } },
      { load:{ id:'held', factoringStatus:'held' } },
      { load:{ id:'rejected', factoringStatus:'rejected' } },
      { load:{ id:'paid', factoringStatus:'submitted', paymentReceived:true } },
    ];
    const r = markAllFundedFlow({ role:'admin', items, canMark:()=>true, onMessage:vi.fn() });
    expect(r.ok).toBe(true);
    expect(r.pendingIds).toEqual(['submitted']);
  });
});
