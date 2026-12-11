import { describe, it, expect } from 'vitest';
import { canTransitionLoadStatus, getAllowedLoadStatusOptions } from '../loadLifecycle';

describe('T6t Delivered to Cancelled is admin only (owner rule)', () => {
  it('admin may cancel a delivered load', () => {
    expect(canTransitionLoadStatus('delivered', 'cancelled', 'admin').ok).toBe(true);
    expect(getAllowedLoadStatusOptions('delivered', 'admin')).toContain('cancelled');
  });
  it('dispatcher and accountant may not', () => {
    for (const role of ['dispatcher', 'accountant', 'driver', 'viewer', 'unknown']) {
      const r = canTransitionLoadStatus('delivered', 'cancelled', role);
      expect(r.ok).toBe(false);
      expect(r.reason).toMatch(/Only an admin/);
      expect(getAllowedLoadStatusOptions('delivered', role)).not.toContain('cancelled');
    }
  });
  it('a dispatcher may cancel in transit but cannot bypass billing', () => {
    expect(canTransitionLoadStatus('in_transit', 'cancelled', 'dispatcher').ok).toBe(true);
    expect(canTransitionLoadStatus('delivered', 'invoiced', 'dispatcher').ok).toBe(false);
    expect(canTransitionLoadStatus('invoiced', 'paid', 'dispatcher').ok).toBe(false);
  });
});
