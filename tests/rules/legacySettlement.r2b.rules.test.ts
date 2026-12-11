/**
 * R2b-5: settlements processed before today's net check (negative net with no recorded
 * advance, or a net that is not a number) can still be marked paid. Paying changes no money;
 * the money on a processed settlement stays frozen and it still cannot be deleted.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;
const T = 'tenants/lsc';
const db = (uid: string) => env.authenticatedContext(uid).firestore();
const base = { type: 'driver', driverId: 'd', periodStart: '2026-03-02', periodEnd: '2026-03-08', grossPay: 500, status: 'processed' };
const pay = { status: 'paid', paidAt: '2026-03-12', paymentReference: 'CHK 1001', checkNumber: '1001', updatedAt: '2026-03-12' };

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-tmsv3-legacy-settlement',
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync('firestore.rules', 'utf8') },
  });
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.firestore();
    for (const role of ['admin', 'accountant']) await setDoc(doc(d, `users/${role}/memberships/lsc`), { tenantId: 'lsc', role, active: true });
    await setDoc(doc(d, T), { name: 'L' });
    await setDoc(doc(d, `${T}/settlements/neg`), { ...base, netPay: -42.5 });
    await setDoc(doc(d, `${T}/settlements/text`), { ...base, netPay: '310.00' });
    await setDoc(doc(d, `${T}/settlements/neg2`), { ...base, netPay: -42.5 });
  });
}, 30000);
afterAll(async () => { await env?.cleanup(); });

describe('Old processed settlements are not stuck (R2b-5)', () => {
  it('negative or text net: the accountant marks them paid', async () => {
    await assertSucceeds(updateDoc(doc(db('accountant'), `${T}/settlements/neg`), pay));
    await assertSucceeds(updateDoc(doc(db('accountant'), `${T}/settlements/text`), pay));
  });
  it('their money stays frozen and they still cannot be deleted', async () => {
    await assertFails(updateDoc(doc(db('admin'), `${T}/settlements/neg2`), { netPay: 0 }));
    await assertFails(updateDoc(doc(db('admin'), `${T}/settlements/neg2`), { ...pay, netPay: 0 }));
    await assertFails(deleteDoc(doc(db('admin'), `${T}/settlements/neg2`)));
  });
});
