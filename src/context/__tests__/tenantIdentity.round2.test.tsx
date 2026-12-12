// @vitest-environment jsdom
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { it, vi, expect } from 'vitest';
import { AuthProvider, useAuth } from '../AuthContext';
import { TenantProvider, useTenant } from '../TenantContext';
import { loadCompanyMembers, suspendCompanyMember } from '../../services/userRoleSync';

const io = vi.hoisted(() => ({
  claims: {},
  failures: 0,
  set: vi.fn(),
  update: vi.fn(),
  onMember: null as null | ((snapshot: unknown) => void),
}));
vi.mock('../../lib/firebase', () => ({ auth: {}, db: {} }));
vi.mock('../../lib/sentry', () => ({ setSentryUser: vi.fn(), clearSentryUser: vi.fn() }));
vi.mock('firebase/auth', () => ({
  onIdTokenChanged: (_auth, callback) => {
    void callback({
      uid: 'u1', email: 'u1@test.local', emailVerified: false,
      getIdTokenResult: async () => ({ claims: io.claims }),
    });
    return () => {};
  },
}));
vi.mock('firebase/firestore', () => {
  const ref = (_db, ...parts: string[]) => parts.join('/');
  const row = (id, data) => ({ id, exists: () => true, data: () => data });
  return {
    doc: ref, collection: ref, updateDoc: io.update, setDoc: io.set,
    runTransaction: async (_db, run) => run({ get: async () => ({ exists: () => false }), set: io.set }),
    getDocFromServer: async path => {
      if (path === 'users/u1') return row('u1', { role: 'admin', isPlatformAdmin: true, defaultTenantId: 'b' });
      if (path === 'users/u2/memberships/a') return row('a', { role: 'driver', active: true });
      return row(path.split('/').pop(), { name: 'Company' });
    },
    getDocsFromServer: async path => {
      if (io.failures > 0 && path === 'users/u1/memberships') {
        io.failures--;
        throw new Error('Temporary server read error');
      }
      if (path === 'tenants/a/members') return { docs: [row('u2', { email: 'driver@test.local' })] };
      return [row('a', { role: 'admin', active: true }), row('b', { role: 'viewer', active: true })];
    },
    onSnapshot: (_ref, _options, callback) => { io.onMember = callback; return () => {}; },
  };
});

function CurrentCompany() {
  const { user } = useAuth();
  const { selectTenant, isPlatformAdmin, error } = useTenant();
  return <>
    {error && <div role="alert">{error}</div>}
    <span>{user?.tenantId || 'none'} {user?.role} {isPlatformAdmin ? 'platform' : 'member'}</span>
    <button type="button" onClick={() => void selectTenant('a')}>Switch</button>
  </>;
}

it('selects the actual company role, ignores a forged profile and drops access on suspension', async () => {
  render(<AuthProvider><TenantProvider><CurrentCompany /></TenantProvider></AuthProvider>);
  expect(await screen.findByText('b viewer member')).toBeTruthy();
  expect(io.set).toHaveBeenCalledTimes(1);
  const [path, profile] = io.set.mock.calls[0];
  expect(path).toBe('users/u1');
  expect(profile.role).toBe('viewer');
  expect(Object.keys(profile).sort()).toEqual(['createdAt', 'displayName', 'email', 'role', 'updatedAt']);
  fireEvent.click(screen.getByText('Switch'));
  expect(await screen.findByText('a admin member')).toBeTruthy();
  await waitFor(() => expect(io.onMember).toBeTruthy());
  act(() => io.onMember!({ metadata: { fromCache: false }, exists: () => true, data: () => ({ role: 'admin', active: false }) }));
  expect(screen.getByText('none viewer member')).toBeTruthy();
});

it('reads company directory entries and suspends only the selected company membership', async () => {
  await expect(loadCompanyMembers('a')).resolves.toEqual([
    { uid: 'u2', email: 'driver@test.local', role: 'driver', active: true },
  ]);
  await suspendCompanyMember('a', 'u2');
  expect(io.update).toHaveBeenCalledWith('users/u2/memberships/a', { active: false });
});


it('rechecks a failed membership read with the server before selecting a company', async () => {
  sessionStorage.clear();
  io.failures = 1;
  render(<AuthProvider><TenantProvider><CurrentCompany /></TenantProvider></AuthProvider>);
  expect(await screen.findByText('b viewer member')).toBeTruthy();
  expect(io.failures).toBe(0);
});

it('denies access and distinguishes an unavailable roster from no membership', async () => {
  sessionStorage.clear();
  io.failures = 2;
  render(<AuthProvider><TenantProvider><CurrentCompany /></TenantProvider></AuthProvider>);
  const error = await screen.findByRole('alert');
  expect(error.textContent).toMatch(/could not verify/i);
  expect(screen.getByText('none viewer member')).toBeTruthy();
  expect(io.failures).toBe(0);
});
