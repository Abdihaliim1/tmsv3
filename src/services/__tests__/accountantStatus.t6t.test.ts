import { describe, it, expect } from 'vitest';
import { getAllowedLoadStatusOptions, canTransitionLoadStatus } from '../loadLifecycle';
import { LoadStatus } from '../../types';

describe('T6t the accountant status list matches the database rules', () => {
  it('no dispatch steps or cancelling for the accountant', () => {
    expect(getAllowedLoadStatusOptions(LoadStatus.InTransit, 'accountant')).toEqual([LoadStatus.InTransit]);
    expect(getAllowedLoadStatusOptions(LoadStatus.Available, 'accountant')).toEqual([LoadStatus.Available]);
    expect(getAllowedLoadStatusOptions(LoadStatus.Delivered, 'accountant')).toEqual(
      [LoadStatus.Delivered, LoadStatus.DeliveredWithBOL, LoadStatus.Invoiced, LoadStatus.Completed]);
    expect(getAllowedLoadStatusOptions(LoadStatus.Invoiced, 'accountant')).toEqual([LoadStatus.Invoiced, LoadStatus.Paid]);
    expect(getAllowedLoadStatusOptions(LoadStatus.TONU, 'accountant')).toEqual([LoadStatus.TONU, LoadStatus.Invoiced]);
  });
  it('a direct accountant move outside billing is refused with a reason', () => {
    expect(canTransitionLoadStatus(LoadStatus.InTransit, LoadStatus.Delivered, 'accountant').ok).toBe(false);
    expect(canTransitionLoadStatus(LoadStatus.Delivered, LoadStatus.Invoiced, 'accountant').ok).toBe(true);
  });
  it('dispatcher and admin lists are unchanged (TONU no longer from In transit: owner rule, T6t-104)', () => {
    expect(getAllowedLoadStatusOptions(LoadStatus.InTransit, 'dispatcher')).toEqual(
      [LoadStatus.InTransit, LoadStatus.Delivered, LoadStatus.Cancelled]);
    expect(getAllowedLoadStatusOptions(LoadStatus.Delivered, 'admin')).toContain(LoadStatus.Cancelled);
  });
});
