/**
 * R2b-2: a company admin manages people in their OWN company again (it was removed):
 * add a signed-in person by email with a role, change roles, suspend and reactivate,
 * and link a driver's login on the employee. Nobody else can, and never across companies.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;
const db = (uid: string) => env.authenticatedContext(uid, { email: `${uid}@test.local`, email_verified: true }).firestore();
const member = (tenantId: string, role: string, active = true) => ({ tenantId, tenantName: tenantId.toUpperCase(), role, active, joinedAt: '2026-12-12', addedBy: 'boss-a', updatedAt: '2026-12-12' });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-tmsv3-admin-members',
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync('firestore.rules', 'utf8') },
  });
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.firestore();
    for (const t of ['a', 'b']) await setDoc(doc(d, `tenants/${t}`), { name: t });
    for (const [uid, t, role] of [['boss-a', 'a', 'admin'], ['boss-b', 'b', 'admin'], ['disp-a', 'a', 'dispatcher']]) {
      await setDoc(doc(d, `users/${uid}`), { email: `${uid}@test.local`, role: 'viewer' });
      await setDoc(doc(d, `users/${uid}/memberships/${t}`), member(t, role));
    }
    // Signed in once, no company yet.
    await setDoc(doc(d, 'users/newbie'), { email: 'newbie@test.local', role: 'viewer' });
    await setDoc(doc(d, 'emailIndex/newbie@test.local'), { uid: 'newbie', email: 'newbie@test.local', updatedAt: 'x' });
    await setDoc(doc(d, 'tenants/a/employees/E1'), { firstName: 'New', email: 'newbie@test.local' });
  });
}, 30000);
afterAll(async () => { await env?.cleanup(); });

describe('Company admins manage their own people (R2b-2)', () => {
  it('admin of A adds a signed-in person to A as a driver, links the employee, then changes, suspends and reactivates', async () => {
    const a = db('boss-a');
    await assertSucceeds(getDoc(doc(a, 'emailIndex/newbie@test.local')));
    await assertSucceeds(setDoc(doc(a, 'users/newbie/memberships/a'), member('a', 'driver')));
    await assertSucceeds(setDoc(doc(a, 'tenants/a/members/newbie'), { email: 'newbie@test.local', addedAt: 'x', addedBy: 'boss-a' }));
    await assertSucceeds(updateDoc(doc(a, 'tenants/a/employees/E1'), { linkedUserId: 'newbie', appRole: 'driver' }));
    await assertSucceeds(getDoc(doc(db('newbie'), 'tenants/a')));
    await assertSucceeds(updateDoc(doc(a, 'users/newbie/memberships/a'), { role: 'dispatcher', updatedAt: 'y' }));
    await assertSucceeds(updateDoc(doc(a, 'users/newbie/memberships/a'), { active: false }));
    await assertFails(getDoc(doc(db('newbie'), 'tenants/a')));
    await assertSucceeds(updateDoc(doc(a, 'users/newbie/memberships/a'), { active: true }));
    await assertSucceeds(getDoc(doc(db('newbie'), 'tenants/a')));
  });

  it('never across companies, never a made-up role, never for someone who never signed in', async () => {
    const a = db('boss-a');
    await assertFails(setDoc(doc(a, 'users/newbie/memberships/b'), member('b', 'viewer')));
    await assertFails(setDoc(doc(a, 'users/boss-b/memberships/a'), member('b', 'viewer')));
    await assertFails(setDoc(doc(a, 'users/ghost/memberships/a'), member('a', 'viewer')));
    await assertFails(updateDoc(doc(a, 'users/disp-a/memberships/a'), { role: 'superuser' }));
    await assertFails(updateDoc(doc(a, 'users/disp-a/memberships/a'), { tenantId: 'b' }));
    await assertFails(updateDoc(doc(db('boss-b'), 'users/disp-a/memberships/a'), { active: false }));
  });

  it('a non-admin cannot add people, change roles, or link logins; an admin cannot change their own access', async () => {
    const d = db('disp-a');
    await assertFails(setDoc(doc(d, 'users/newbie/memberships/a'), member('a', 'viewer')));
    await assertFails(updateDoc(doc(d, 'users/disp-a/memberships/a'), { role: 'admin' }));
    await assertFails(setDoc(doc(d, 'tenants/a/members/x'), { email: 'x@test.local' }));
    await assertFails(updateDoc(doc(d, 'tenants/a/employees/E1'), { linkedUserId: 'disp-a' }));
    await assertFails(updateDoc(doc(db('boss-a'), 'users/boss-a/memberships/a'), { role: 'viewer' }));
  });
});
