import { describe, it, expect, vi } from 'vitest';
vi.mock('../../lib/firebase', () => ({ db: {} }));
import { snapshotDrift } from '../monthCloseStore';

const base = { revenue: 1000, driverPay: 600, operatingExpenses: 100, factoringFees: 25, dispatcherCost: 50, netProfit: 225 };
describe('R3-05 closed month numbers compared with the snapshot', () => {
  it('nothing moved (or only a cent): no warning', () => {
    expect(snapshotDrift(base, { ...base, netProfit: 225.01 })).toEqual([]);
  });
  it('a later recovery moved expenses and net: both lines are named with then and now', () => {
    expect(snapshotDrift(base, { ...base, operatingExpenses: -250, netProfit: 575 })).toEqual([
      { line: 'operatingExpenses', atClose: 100, now: -250 },
      { line: 'netProfit', atClose: 225, now: 575 },
    ]);
  });
  it('months closed before snapshots existed: no warning', () => {
    expect(snapshotDrift(undefined, base)).toEqual([]);
  });
});
