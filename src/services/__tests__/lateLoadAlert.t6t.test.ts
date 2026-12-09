import { describe, it, expect, vi, afterEach } from 'vitest';
import { generateLoadAlerts } from '../alertsService';

const L = (status: string, deliveryDate: string) => ({ id: 'l1', loadNumber: 'OD-01-09', status, deliveryDate, pickupDate: '2026-01-29', rate: 2000, documents: [] }) as never;
afterEach(() => { vi.useRealTimers(); });

describe('T6t alert for late loads (bug 5)', () => {
  it('Dispatched load due 2026-01-30, today 2026-12-09: critical Late alert with the days', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 9, 10));
    const late = generateLoadAlerts(L('dispatched', '2026-01-30')).find(a => a.type === 'LOAD_LATE');
    expect(late?.severity).toBe('critical');
    expect(late?.message).toBe('Load OD-01-09 was due 2026-01-30 (313 days ago) but is still Dispatched.');
  });
  it('In transit late too; not for Available, Delivered, or a load due today', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 9, 10));
    expect(generateLoadAlerts(L('in_transit', '2026-12-08')).some(a => a.type === 'LOAD_LATE')).toBe(true);
    expect(generateLoadAlerts(L('available', '2026-01-30')).some(a => a.type === 'LOAD_LATE')).toBe(false);
    expect(generateLoadAlerts(L('delivered', '2026-01-30')).some(a => a.type === 'LOAD_LATE')).toBe(false);
    expect(generateLoadAlerts(L('dispatched', '2026-12-09')).some(a => a.type === 'LOAD_LATE')).toBe(false);
  });
});
