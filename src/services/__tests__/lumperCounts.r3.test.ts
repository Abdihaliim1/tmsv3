import { describe, it, expect } from 'vitest';
import { getLumperCostForLoad } from '../businessLogic';

const load = (lumperPaidBy: string) => ({ id: 'L1', lumperAmount: 80, lumperPaidBy } as any);
const exp = (extra: Record<string, unknown>) => ({ id: 'E1', loadId: 'L1', type: 'lumper', amount: 80, paidBy: 'company', status: 'approved', ...extra } as any);

describe('R3-18 lumper cost counts exactly once', () => {
  it('a pending company lumper expense (not counted by the P&L yet) leaves the load charge: $80', () => {
    expect(getLumperCostForLoad(load('company'), [exp({ status: 'pending' })])).toBe(80);
  });
  it('a $0 lumper row does not hide the load charge', () => {
    expect(getLumperCostForLoad(load('company'), [exp({ amount: 0 })])).toBe(80);
  });
  it('an approved company lumper expense replaces the load charge: $0 here, the expense carries it', () => {
    expect(getLumperCostForLoad(load('company'), [exp({})])).toBe(0);
  });
  it('driver paid at the dock and the company reimburses it: the cost counts once, a driver-paid row does not double it', () => {
    expect(getLumperCostForLoad(load('driver'), [])).toBe(80);
    expect(getLumperCostForLoad(load('driver'), [exp({ paidBy: 'driver' })])).toBe(80);
  });
  it('broker paid: no company cost', () => {
    expect(getLumperCostForLoad(load('broker'), [])).toBe(0);
  });
});
