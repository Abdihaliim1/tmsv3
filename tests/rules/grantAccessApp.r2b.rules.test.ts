/**
 * R2b-2: the app's own access functions (userRoleSync) against the emulator with the real
 * rules, signed in as a company admin.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const holder = vi.hoisted(() => ({ db: null as unknown }));
vi.mock('../../src/lib/firebase', () => ({ get db() { return holder.db; }, auth: {}, storage: {} }));
import { grantCompanyAccess, loadCompanyMembers, reactivateCompanyMember, setCompanyMemberRole, suspendCompanyMember } from '../../src/services/userRoleSync';

let env: RulesTestEnvironment;
const T = 'grant-co';
const read = async (path: string) => {
  let data: Record<string, unknown> | undefined;
  await env.withSecurityRulesDisabled(async ctx => { const s = await getDoc(doc(ctx.firestore(), path)); data = s.exists() ? s.data() : undefined; });
  return data;
};

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-tmsv3-grant-app',
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync('firestore.rules', 'utf8') },
  });
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.firestore();
    await setDoc(doc(d, `tenants/${T}`), { name: 'Grant Trucking' });
    await setDoc(doc(d, 'users/boss'), { email: 'boss@test.local', role: 'viewer' });
    await setDoc(doc(d, `users/boss/memberships/${T}`), { tenantId: T, role: 'admin', active: true });
    await setDoc(doc(d, `tenants/${T}/members/boss`), { email: 'boss@test.local' });
    await setDoc(doc(d, 'users/sam'), { email: 'sam@test.local', role: 'viewer' });
    await setDoc(doc(d, 'emailIndex/sam@test.local'), { uid: 'sam', email: 'sam@test.local', updatedAt: 'x' });
    // An old member with no role on the membership.
    await setDoc(doc(d, `users/old/memberships/${T}`), { tenantName: 'Grant Trucking' });
    await setDoc(doc(d, `tenants/${T}/members/old`), { email: 'old@test.local' });
  });
  holder.db = env.authenticatedContext('boss', { email: 'boss@test.local', email_verified: true }).firestore();
}, 30000);
afterAll(async () => { await env?.cleanup(); });

describe('Company access from the app (R2b-2)', () => {
  it('adds a signed-in person by email with a role, changes it, suspends and reactivates', async () => {
    const uid = await grantCompanyAccess({ tenantId: T, email: 'Sam@Test.local', role: 'driver', actorUid: 'boss' });
    expect(uid).toBe('sam');
    expect(await read(`users/sam/memberships/${T}`)).toMatchObject({ tenantId: T, tenantName: 'Grant Trucking', role: 'driver', active: true, addedBy: 'boss' });
    expect(await read(`tenants/${T}/members/sam`)).toMatchObject({ email: 'sam@test.local' });
    await setCompanyMemberRole(T, 'sam', 'dispatcher');
    await suspendCompanyMember(T, 'sam');
    expect(await read(`users/sam/memberships/${T}`)).toMatchObject({ role: 'dispatcher', active: false });
    await reactivateCompanyMember(T, 'sam');
    expect((await read(`users/sam/memberships/${T}`))?.active).toBe(true);
  });

  it('someone who never signed in, or the admin themself: a clear message, nothing saved', async () => {
    await expect(grantCompanyAccess({ tenantId: T, email: 'nobody@test.local', role: 'viewer', actorUid: 'boss' }))
      .rejects.toThrow(/has not signed in yet/);
    await expect(grantCompanyAccess({ tenantId: T, uid: 'boss', role: 'viewer', actorUid: 'boss' }))
      .rejects.toThrow(/your own access/);
    expect((await read(`users/boss/memberships/${T}`))?.role).toBe('admin');
  });

  it('the member list shows an old member without a role as needing one (the list still loads)', async () => {
    const list = await loadCompanyMembers(T);
    expect(list.find(m => m.uid === 'old')).toMatchObject({ role: null, active: true });
    expect(list.find(m => m.uid === 'boss')).toMatchObject({ role: 'admin', active: true });
  });
});
