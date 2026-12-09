import { describe, it, expect } from 'vitest';
import { getAllowedLoadStatusOptions, canTransitionLoadStatus } from '../loadLifecycle';
import { LoadStatus } from '../../types';

describe('T6t owner rule: TONU only from Dispatched', () => {
  it('Dispatched offers TONU', () => {
    expect(getAllowedLoadStatusOptions(LoadStatus.Dispatched, 'admin')).toContain(LoadStatus.TONU);
    expect(canTransitionLoadStatus(LoadStatus.Dispatched, LoadStatus.TONU, 'dispatcher').ok).toBe(true);
  });
  it('Available, In transit and Delivered never offer TONU, for any role', () => {
    for (const from of [LoadStatus.Available, LoadStatus.InTransit, LoadStatus.Delivered]) {
      for (const role of ['admin', 'dispatcher']) {
        expect(getAllowedLoadStatusOptions(from, role)).not.toContain(LoadStatus.TONU);
        expect(canTransitionLoadStatus(from, LoadStatus.TONU, role).ok).toBe(false);
      }
    }
  });
  it('Available to TONU says to dispatch first', () => {
    expect(canTransitionLoadStatus(LoadStatus.Available, LoadStatus.TONU, 'admin').reason).toMatch(/Dispatch the load first/);
  });
});
