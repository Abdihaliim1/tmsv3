import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

let env: RulesTestEnvironment;
const account = (uid: string, claims = {}) =>
  env.authenticatedContext(uid, { email: uid + '@test.local', email_verified: true, ...claims }).firestore();
const profile = (uid: string) => ({
  email: uid + '@test.local', role: 'viewer', displayName: 'New user', createdAt: '2026-12-11', updatedAt: '2026-12-11',
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-tms-identity-round2',
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync('firestore.rules', 'utf8') },
  });
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    for (const tenant of ['a', 'b']) {
      await setDoc(doc(db, 'tenants', tenant), { name: tenant });
      await setDoc(doc(db, 'tenantsIndex', tenant), { name: tenant });
      await setDoc(doc(db, `tenants/${tenant}/loads/existing`), { loadNumber: 'L', status: 'available', rate: 1200 });
    }
    for (const [uid, tenant, role] of [
      ['admin-a', 'a', 'admin'], ['admin-b', 'b', 'admin'], ['local', 'a', 'driver'], ['foreign', 'b', 'driver'],
      ['inactive', 'a', 'admin'], ['dual', 'a', 'admin'], ['dual', 'b', 'viewer'], ['forged', 'a', 'viewer'],
    ]) {
      // Legacy global role and flag must never override local privileges.
      await setDoc(doc(db, 'users', uid), { ...profile(uid), role: 'admin', isPlatformAdmin: uid === 'forged' });
      await setDoc(doc(db, `users/${uid}/memberships/${tenant}`), { tenantId: tenant, role, active: uid !== 'inactive' });
      await setDoc(doc(db, `tenants/${tenant}/members/${uid}`), { email: uid + '@test.local' });
    }
    await setDoc(doc(db, 'users/legacy/memberships/a'), { active: true });
    await setDoc(doc(db, 'users/mismatch/memberships/a'), { active: true, role: 'admin', tenantId: 'b' });
    await setDoc(doc(db, 'users/no-active/memberships/a'), { role: 'admin' });
    await setDoc(doc(db, 'tenants/a/employees/worker'), { linkedUserId: 'local', firstName: 'Local' });
    await setDoc(doc(db, 'emailIndex/foreign@test.local'), { uid: 'foreign', email: 'foreign@test.local' });
  });
});
afterAll(async () => { await env?.cleanup(); });

describe('Identity and company access', () => {
  it('creates the actual viewer profile, permits cosmetic changes, and refuses every privilege field', async () => {
    const db = account('new');
    const ref = doc(db, 'users/new');
    for (const extra of [
      { isPlatformAdmin: true }, { isPlatformAdmin: false }, { role: 'admin' }, { tenants: [] },
      { tenantId: 'a' }, { defaultTenantId: 'b' }, { permissions: { admin: true } }, { email: 'foreign@test.local' },
    ]) {
      await assertFails(setDoc(ref, { ...profile('new'), ...extra }));
    }
    await assertSucceeds(setDoc(ref, profile('new')));
    await assertSucceeds(updateDoc(ref, { displayName: 'Updated', updatedAt: '2026-12-12' }));
    await assertSucceeds(getDoc(ref));
    await assertFails(updateDoc(ref, { role: 'admin' }));
    await assertFails(updateDoc(ref, { isPlatformAdmin: true }));
    await assertFails(setDoc(doc(db, 'users/new/memberships/a'), { active: true, role: 'admin' }));
    await assertFails(getDoc(doc(db, 'tenants/a')));
  });

  it('does not let a company admin read, change, list or remove foreign identities', async () => {
    const db = account('admin-a');
    const user = doc(db, 'users/foreign');
    const membership = doc(db, 'users/foreign/memberships/b');
    await assertFails(getDoc(user));
    await assertFails(getDocs(collection(db, 'users')));
    await assertFails(updateDoc(user, { role: 'admin' }));
    await assertFails(getDoc(membership));
    await assertFails(getDoc(doc(db, 'users/mismatch/memberships/a')));
    await assertFails(updateDoc(membership, { active: false }));
    await assertFails(getDocs(collection(db, 'tenants/b/members')));
    // R2b-2: an admin may look up one email to add that person to their OWN company
    // (see adminMembers.r2b); writing into another company stays refused.
    await assertSucceeds(getDoc(doc(db, 'emailIndex/foreign@test.local')));
    await assertFails(setDoc(doc(db, 'users/foreign/memberships/b'), { tenantId: 'b', active: true, role: 'viewer' }));
    // A missing update target prevents data removal even on a regressed policy.
    const batch = writeBatch(db);
    batch.delete(user);
    batch.update(doc(db, 'tenants/a/brokers/never-created'), { name: 'Safety precondition' });
    await assertFails(batch.commit());
    expect((await getDoc(doc(account('foreign'), 'users/foreign'))).exists()).toBe(true);
  });

  it('lists only its own company directory, manages only other members of its own company', async () => {
    const db = account('admin-a');
    const members = await assertSucceeds(getDocs(collection(db, 'tenants/a/members')));
    expect(members.docs.map(row => row.id)).toContain('local');
    const local = doc(db, 'users/local/memberships/a');
    await assertSucceeds(getDoc(local));
    await assertSucceeds(getDocs(collection(account('local'), 'users/local/memberships')));
    // R2b-2: the company admin sets roles and reactivates, for others in its own company.
    await assertSucceeds(updateDoc(local, { role: 'accountant' }));
    await assertSucceeds(updateDoc(local, { role: 'driver' }));
    await assertFails(updateDoc(doc(db, 'users/admin-a/memberships/a'), { active: false }));
    await assertFails(updateDoc(doc(db, 'users/local'), { displayName: 'forged' }));
    await assertFails(setDoc(doc(db, 'tenants/b/members/foreign'), { email: 'foreign@test.local' }));
    await assertSucceeds(updateDoc(local, { active: false }));
    await assertFails(getDoc(doc(account('local'), 'tenants/a/loads/existing')));
    await assertFails(updateDoc(doc(account('local'), 'users/local/memberships/a'), { active: true }));
    await assertSucceeds(updateDoc(local, { active: true }));
  });

  it('does not trust global roles, legacy platform flags, or a role held at a different company', async () => {
    const dual = account('dual');
    await assertSucceeds(getDoc(doc(dual, 'tenants/b/loads/existing')));
    await assertSucceeds(updateDoc(doc(dual, 'tenants/a/loads/existing'), { notes: 'admin A' }));
    await assertFails(updateDoc(doc(dual, 'tenants/b/loads/existing'), { notes: 'viewer B' }));
    await assertFails(getDocs(collection(dual, 'tenants/b/members')));
    const forged = account('forged');
    await assertFails(getDoc(doc(forged, 'tenants/b')));
    await assertFails(getDoc(doc(forged, 'tenantsIndex/a')));
    await assertFails(updateDoc(doc(forged, 'tenants/a/loads/existing'), { notes: 'fake' }));
    const support = account('support', { isPlatformAdmin: true });
    await assertSucceeds(getDocs(collection(support, 'tenantsIndex')));
    await assertSucceeds(getDoc(doc(support, 'tenants/b')));
  });

  it('denies business data to inactive, malformed and missing memberships', async () => {
    // R2b-1: 'no-active' (role on the membership, no active flag) is a membership saved
    // before the flag existed and keeps its access; see legacyMembership.r2b.
    for (const uid of ['inactive', 'legacy', 'mismatch', 'stranger']) {
      const db = account(uid);
      await assertFails(getDoc(doc(db, 'tenants/a')));
      await assertFails(getDoc(doc(db, 'tenants/a/loads/existing')));
      await assertFails(updateDoc(doc(db, 'tenants/a/loads/existing'), { notes: 'no access' }));
      await assertFails(getDocs(collection(db, 'tenants/a/members')));
    }
    await assertFails(getDoc(doc(account('inactive', { isPlatformAdmin: true }), 'tenants/a')));
    await assertSucceeds(getDoc(doc(account('no-active'), 'tenants/a/loads/existing')));
  });

  it('binds each index key and UID to the verified token email and refuses spoofed lookups', async () => {
    const db = account('index');
    const mapping = { uid: 'index', email: 'index@test.local', updatedAt: '2026-12-11' };
    const ref = doc(db, 'emailIndex/index@test.local');
    await assertFails(setDoc(doc(db, 'emailIndex/other@test.local'), { ...mapping, email: 'other@test.local' }));
    await assertFails(setDoc(ref, { ...mapping, uid: 'foreign' }));
    await assertFails(setDoc(ref, { ...mapping, email: 'foreign@test.local' }));
    await assertFails(setDoc(doc(account('index', { email_verified: false }), 'emailIndex/index@test.local'), mapping));
    await assertSucceeds(setDoc(ref, mapping, { merge: true }));
    await assertSucceeds(setDoc(ref, { ...mapping, updatedAt: '2026-12-12' }, { merge: true }));
    await assertFails(setDoc(doc(account('admin-a'), 'emailIndex/index@test.local'), { ...mapping, uid: 'admin-a' }));
    await assertFails(updateDoc(ref, { role: 'admin' }));
  });

  it('keeps employee editing available; only a company admin sets account links and App Role', async () => {
    const employee = doc(account('admin-a'), 'tenants/a/employees/worker');
    await assertSucceeds(updateDoc(employee, { firstName: 'Updated' }));
    // R2b-2: the company admin links a login and sets the App Role (it was removed).
    await assertSucceeds(updateDoc(employee, { linkedUserId: 'local', appRole: 'driver' }));
    const asDriver = doc(account('local'), 'tenants/a/employees/worker');
    await assertFails(updateDoc(asDriver, { appRole: 'admin' }));
  });
});
