/**
 * R2b-1: no lockout at deploy. Memberships saved the old way keep the access they had:
 * no `active` field means active, and no membership `role` means the role on the user's
 * own profile. Only an explicit `active: false` suspends; a membership role always wins.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { getBytes, ref, uploadBytes } from 'firebase/storage';

// The Storage emulator reads Firestore in the CLI's own project (see storage.round2).
const projectId = 'demo-tmsv3-rules';
const T = 'legacy-co';
const bol = `tenants/${T}/loads/L1/BOL/v1_bol.pdf`;
const bytes = new TextEncoder().encode('%PDF-1.4\n%%EOF');
let env: RulesTestEnvironment;
const db = (uid: string) => env.authenticatedContext(uid, { email: `${uid}@test.local`, email_verified: true }).firestore();
const file = (uid: string) => ref(env.authenticatedContext(uid).storage(`gs://${projectId}.appspot.com`), bol);

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync('firestore.rules', 'utf8') },
    storage: { host: '127.0.0.1', port: 9199, rules: readFileSync('storage.rules', 'utf8') },
  });
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.firestore();
    await setDoc(doc(d, `tenants/${T}`), { name: 'Legacy Co' });
    await setDoc(doc(d, `tenants/${T}/loads/L1`), { loadNumber: 'L1', status: 'available', rate: 1000, pickupDate: '2026-12-01' });
    await setDoc(doc(d, `tenants/${T}/invoices/I1`), { invoiceNumber: 'I1', amount: 1000, status: 'pending' });
    // Today's production shape: membership without role or active; role on the profile.
    await setDoc(doc(d, 'users/old-disp'), { email: 'old-disp@test.local', role: 'dispatcher' });
    await setDoc(doc(d, `users/old-disp/memberships/${T}`), { tenantId: T, tenantName: 'Legacy Co', joinedAt: '2025-03-01' });
    await setDoc(doc(d, 'users/old-admin'), { email: 'old-admin@test.local', role: 'admin' });
    await setDoc(doc(d, `users/old-admin/memberships/${T}`), { tenantId: T, tenantName: 'Legacy Co', joinedAt: '2025-01-01' });
    // Role on the membership, no active flag.
    await setDoc(doc(d, `users/no-flag/memberships/${T}`), { role: 'accountant' });
    // Explicitly suspended, even though the profile says admin.
    await setDoc(doc(d, 'users/suspended'), { role: 'admin' });
    await setDoc(doc(d, `users/suspended/memberships/${T}`), { tenantId: T, active: false });
    // Membership role wins over a global profile role.
    await setDoc(doc(d, 'users/viewer-here'), { role: 'admin' });
    await setDoc(doc(d, `users/viewer-here/memberships/${T}`), { tenantId: T, role: 'viewer' });
    // No role anywhere.
    await setDoc(doc(d, `users/no-role/memberships/${T}`), { tenantId: T });
  });
  await env.withSecurityRulesDisabled(async ctx => {
    await uploadBytes(ref(ctx.storage(`gs://${projectId}.appspot.com`), bol), bytes, { contentType: 'application/pdf' });
  });
}, 30000);
afterAll(async () => { await env?.cleanup(); });

describe('Memberships saved the old way keep their access (R2b-1)', () => {
  it('old dispatcher (no role or active on the membership): works as a dispatcher, not as an admin', async () => {
    await assertSucceeds(getDoc(doc(db('old-disp'), `tenants/${T}/loads/L1`)));
    await assertSucceeds(updateDoc(doc(db('old-disp'), `tenants/${T}/loads/L1`), { notes: 'still works' }));
    await assertFails(deleteDoc(doc(db('old-disp'), `tenants/${T}/loads/L1`)));
    await expect(getBytes(file('old-disp'))).resolves.toBeTruthy();
  });

  it('old admin keeps admin rights', async () => {
    await assertSucceeds(getDoc(doc(db('old-admin'), `tenants/${T}/invoices/I1`)));
    await assertSucceeds(updateDoc(doc(db('old-admin'), `tenants/${T}`), { name: 'Legacy Co' }));
  });

  it('membership with a role and no active flag counts as active', async () => {
    await assertSucceeds(getDoc(doc(db('no-flag'), `tenants/${T}/invoices/I1`)));
  });

  it('explicitly suspended, or no role anywhere: no access to data or files', async () => {
    for (const uid of ['suspended', 'no-role']) {
      await assertFails(getDoc(doc(db(uid), `tenants/${T}/loads/L1`)));
      await expect(getBytes(file(uid))).rejects.toMatchObject({ code: 'storage/unauthorized' });
    }
  });

  it('a membership role wins over the profile role', async () => {
    await assertSucceeds(getDoc(doc(db('viewer-here'), `tenants/${T}/loads/L1`)));
    await assertFails(updateDoc(doc(db('viewer-here'), `tenants/${T}/loads/L1`), { notes: 'viewer cannot edit' }));
  });
});
