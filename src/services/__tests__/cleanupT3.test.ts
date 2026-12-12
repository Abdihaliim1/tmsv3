import { describe, it, expect } from 'vitest';
import { getLoadBusinessDate } from '../businessLogic';
import { assertSettlementMutable } from '../settlementRulesT2';
import { LoadStatus } from '../../types';
import type { Load } from '../../types';

describe('T3 cleanup', () => {
  it('counts a delivered April load in April even with a March pickup', () => {
    const load = { id: 'l1', status: LoadStatus.Delivered, pickupDate: '2026-03-30', deliveryDate: '2026-04-02' } as Load;
    expect(getLoadBusinessDate(load)?.getMonth()).toBe(3);
  });

  it('shows the paid-settlement message', () => {
    expect(() => assertSettlementMutable('paid')).toThrow('Processed or paid settlements cannot be changed.');
  });
});
