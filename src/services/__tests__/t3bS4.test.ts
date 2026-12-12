import { describe, it, expect } from 'vitest';
import { getLoadBusinessDate } from '../businessLogic';
import { LoadStatus } from '../../types';
import type { Load } from '../../types';
describe('T3b S4', () => {
  it('uses delivery date for delivered loads', () => {
    const load = { id: 'l1', status: LoadStatus.Delivered, pickupDate: '2026-03-30', deliveryDate: '2026-04-02' } as Load;
    expect(getLoadBusinessDate(load)?.getMonth()).toBe(3);
  });
});
