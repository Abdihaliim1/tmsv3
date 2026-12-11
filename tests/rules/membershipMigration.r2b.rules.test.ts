/**
 * R2b-1: the membership migration script, run against the emulator with firebase-admin.
 * Dry run writes nothing; apply fills only what is missing and never changes a role
 * that is already on a membership.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import admin from 'firebase-admin';
// @ts-expect-error plain JS module
import { applyMembershipMigration, planMembershipMigration } from '../../scripts/lib/membershipMigration.mjs';

const app = admin.initializeApp({ projectId: 'demo-tmsv3-migration' }, 'migration-test');
const db = app.firestore();
const auth = app.auth();

beforeAll(async () => {
  await db.doc('users/old-disp').set({ email: 'old-disp@test.local', role: 'dispatcher' });
  await db.doc('users/old-disp/memberships/co').set({ tenantName: 'Co', joinedAt: '2025-03-01' });
  await db.doc('users/new-acct').set({ email: 'new-acct@test.local', role: 'viewer' });
  await db.doc('users/new-acct/memberships/co').set({ tenantId: 'co', role: 'accountant', active: true });
  await db.doc('tenants/co/members/new-acct').set({ email: 'new-acct@test.local' });
  await db.doc('users/suspended/memberships/co').set({ tenantId: 'co', role: 'driver', active: false });
  await db.doc('users/nobody/memberships/co').set({ tenantId: 'co' });
  await db.doc('users/odd/memberships/co').set({ tenantId: 'other', role: 'admin' });
  await db.doc('users/support').set({ email: 'support@test.local', role: 'viewer', isPlatformAdmin: true });
  await auth.createUser({ uid: 'support', email: 'support@test.local' }).catch(() => undefined);
}, 30000);
afterAll(async () => { await app.delete(); });

describe('Membership migration (R2b-1)', () => {
  it('dry run: lists the changes and the records to review, writes nothing', async () => {
    const plan = await planMembershipMigration(db);
    const byPath = Object.fromEntries(plan.changes.map((c: any) => [c.path, c.patch]));
    expect(byPath['users/old-disp/memberships/co']).toEqual({ tenantId: 'co', active: true, role: 'dispatcher' });
    expect(byPath['users/new-acct/memberships/co']).toBeUndefined();
    expect(byPath['users/suspended/memberships/co']).toBeUndefined();
    expect(byPath['tenants/co/members/old-disp']).toMatchObject({ email: 'old-disp@test.local' });
    expect(plan.review.map((r: any) => r.uid).sort()).toEqual(['nobody', 'odd']);
    expect(plan.platform.map((p: any) => p.uid)).toEqual(['support']);
    expect((await db.doc('users/old-disp/memberships/co').get()).data()).toEqual({ tenantName: 'Co', joinedAt: '2025-03-01' });
  });

  it('apply: fills only what is missing, keeps suspensions and existing roles, sets the platform claim when asked', async () => {
    const plan = await planMembershipMigration(db);
    const done = await applyMembershipMigration(db, auth, plan, { applyPlatformClaims: true });
    expect(done.claims).toBe(1);
    expect((await db.doc('users/old-disp/memberships/co').get()).data())
      .toEqual({ tenantName: 'Co', joinedAt: '2025-03-01', tenantId: 'co', active: true, role: 'dispatcher' });
    expect((await db.doc('users/new-acct/memberships/co').get()).data()).toEqual({ tenantId: 'co', role: 'accountant', active: true });
    expect((await db.doc('users/suspended/memberships/co').get()).data()?.active).toBe(false);
    expect((await db.doc('users/nobody/memberships/co').get()).data()).toEqual({ tenantId: 'co' });
    expect((await auth.getUser('support')).customClaims).toMatchObject({ isPlatformAdmin: true });
    // Running again finds nothing new to change.
    const again = await planMembershipMigration(db);
    expect(again.changes).toEqual([]);
  });
});
