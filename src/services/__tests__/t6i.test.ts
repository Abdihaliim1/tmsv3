import { describe, it, expect } from 'vitest';
import { buildNewTripForSave } from '../tripEmptyMove';
describe('T6i trip status local date', () => {
  it('Dec 4 11:30pm local trip dated Dec 4 is in_progress', () => {
    const trip = buildNewTripForSave({
      trip: { pickupDate: '2026-12-04', deliveryDate: '2026-12-04' },
      id: 't1', tripNumber: 'T1', now: new Date(2026, 11, 4, 23, 30), createdBy: 'u1',
    });
    expect(trip.status).toBe('in_progress');
  });
});
