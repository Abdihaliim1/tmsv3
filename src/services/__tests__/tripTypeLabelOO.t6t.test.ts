import { describe, it, expect } from 'vitest';
import { tripTypeLabel } from '../tripStatus';

describe('T6t trip label for an owner operator (owner found on O3-01-09-TRIP)', () => {
  it('company trip: Company truck for a company driver, Owner operator truck for an O/O; broker: Brokered out', () => {
    expect(tripTypeLabel('company', 'Company')).toBe('Company truck');
    expect(tripTypeLabel('company', 'OwnerOperator')).toBe('Owner operator truck');
    expect(tripTypeLabel('broker', 'OwnerOperator')).toBe('Brokered out');
  });
});
