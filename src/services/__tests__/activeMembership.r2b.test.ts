import { describe, it, expect, vi } from 'vitest';
vi.mock('../../lib/firebase', () => ({ db: {} }));
import { activeMembership } from '../userRoleSync';

describe('R2b-1 the app reads old memberships the same way as the database rules', () => {
  it('no role and no active flag: the profile role, active', () => {
    expect(activeMembership('co', { tenantId: 'co', tenantName: 'Co', joinedAt: '2025-03-01' } as any, 'dispatcher'))
      .toMatchObject({ tenantId: 'co', role: 'dispatcher', active: true });
  });
  it('a role and no active flag: active with that role', () => {
    expect(activeMembership('co', { role: 'accountant' } as any, 'admin')).toMatchObject({ role: 'accountant', active: true });
  });
  it('explicitly suspended, another company, or no role anywhere: no access', () => {
    expect(activeMembership('co', { active: false, role: 'admin' } as any, 'admin')).toBeNull();
    expect(activeMembership('co', { tenantId: 'other', role: 'admin', active: true } as any)).toBeNull();
    expect(activeMembership('co', { tenantId: 'co' } as any, null)).toBeNull();
    expect(activeMembership('co', { tenantId: 'co' } as any, 'superuser')).toBeNull();
  });
});
