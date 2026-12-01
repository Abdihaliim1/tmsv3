import { describe, it, expect } from 'vitest';
import { dashboardRateValue } from '../dashboardRate';
import { LoadStatus } from '../../types';
describe('T5j dashboard rate', () => {
  const load = { id:'l1', rate:4000, grandTotal:4000, driverTotalGross:1200, status:LoadStatus.Delivered } as never;
  it('admin gets load revenue, not driver pay', () => {
    expect(dashboardRateValue('admin', load)).toBe('$4,000');
    expect(dashboardRateValue('dispatcher', load)).toBe('$4,000');
    expect(dashboardRateValue('accountant', load)).toBe('$4,000');
  });
  it('driver and viewer get nothing', () => {
    expect(dashboardRateValue('driver', load)).toBeNull();
    expect(dashboardRateValue('viewer', load)).toBeNull();
  });
});
