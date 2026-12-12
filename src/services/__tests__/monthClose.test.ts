import { describe, it, expect } from 'vitest';
import { assertMonthOpen, closedMonthMessage, isMonthClosed, loadMonthKey, monthDisplayName, monthKeyOf, settlementMonthKey } from '../monthClose';
import { LoadStatus } from '../../types';
const profile = { closedMonths: { '2026-01': { closedAt:'x', closedBy:'admin', note:'checked' } } } as never;
describe('month close', () => {
  it('maps local business dates to months', () => {
    expect(monthKeyOf('2026-01-31')).toBe('2026-01');
    expect(monthKeyOf(new Date(2026,0,1,23,30))).toBe('2026-01');
    expect(settlementMonthKey({ periodEnd:'2026-01-31' })).toBe('2026-01');
    expect(loadMonthKey({ status:LoadStatus.Delivered, deliveryDate:'2026-01-05', pickupDate:'2026-01-03' } as never)).toBe('2026-01');
  });
  it('detects closed month and message names it', () => {
    expect(isMonthClosed(profile, '2026-01')).toBe(true);
    expect(isMonthClosed(profile, '2026-02')).toBe(false);
    expect(monthDisplayName('2026-01')).toBe('January 2026');
    expect(closedMonthMessage('2026-01')).toBe('January 2026 is closed. An admin must reopen it first.');
    expect(() => assertMonthOpen(profile, '2026-01')).toThrow('January 2026 is closed');
    expect(() => assertMonthOpen(profile, '2026-02')).not.toThrow();
  });
});
