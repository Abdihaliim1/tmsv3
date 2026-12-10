import { describe, it, expect } from 'vitest';
import { calculateLoadGrandTotal, getLoadRevenue } from '../businessLogic';
import { grandTotalForNewLoad } from '../loadTotals';

describe('T6t TONU bill total (owner rule)', () => {
  it('TONU load: fee + detention + layover, no linehaul, FSC or lumper', () => {
    expect(calculateLoadGrandTotal({ status: 'tonu', rate: 2000, fscAmount: 150, tonuFee: 250, detentionAmount: 50, layoverAmount: 100, lumperAmount: 80 } as any)).toBe(400);
  });
  it('TONU load with no separate fee bills 0 under the year fix rule', () => {
    expect(calculateLoadGrandTotal({ status: 'tonu', rate: 300, fscAmount: 40 } as any)).toBe(0);
  });
  it('invoiced TONU load keeps the TONU total', () => {
    const load = { status: 'invoiced', statusHistory: [{ status: 'dispatched' }, { status: 'tonu' }, { status: 'invoiced' }], rate: 2000, tonuFee: 250 } as any;
    expect(calculateLoadGrandTotal(load)).toBe(250);
  });
  it('new TONU load saved without a total gets 250, and normal loads are unchanged', () => {
    expect(grandTotalForNewLoad({ status: 'tonu', rate: 2000, tonuFee: 250 } as any)).toBe(250);
    expect(calculateLoadGrandTotal({ status: 'delivered', rate: 2000, fscAmount: 150, detentionAmount: 50 } as any)).toBe(2200);
    expect(getLoadRevenue({ status: 'tonu', rate: 2000, tonuFee: 250 } as any)).toBe(250);
  });
});
