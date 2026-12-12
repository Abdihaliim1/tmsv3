/**
 * T6t owner feature: drivers report their own fuel stops (pending approval).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { initializeTestEnvironment, RulesTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc } from 'firebase/firestore';

const PROJECT = 'demo-tmsv3-rules-t6t-fuel';
let env: RulesTestEnvironment;
const drv = () => env.authenticatedContext('drv-uid').firestore();
const T = 'tenants/co';
const report = (extra: Record<string, unknown> = {}) => ({ type: 'fuel', status: 'pending', submittedByDriver: true, driverId: 'emp-drv', truckId: 'truck-drv', date: '2026-12-08', state: 'TX', gallons: 150, amount: 520, ...extra });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync(resolve('firestore.rules'), 'utf8') },
  });
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.firestore();
    for (const [uid, role] of [['drv-uid', 'driver'], ['acct-uid', 'accountant']]) {
      await setDoc(doc(d, `users/${uid}`), { role });
      await setDoc(doc(d, `users/${uid}/memberships/co`), { role, active: true });
    }
    await setDoc(doc(d, 'tenants/co'), { name: 'Co' });
    await setDoc(doc(d, `${T}/employees/emp-drv`), { firstName: 'Wendy', linkedUserId: 'drv-uid', truckId: 'truck-drv' });
    await setDoc(doc(d, `${T}/trucks/truck-drv`), { number: '101' });
    await setDoc(doc(d, `${T}/employees/emp-other`), { firstName: 'Other', linkedUserId: 'someone-else' });
    await setDoc(doc(d, `${T}/expenses/existing`), report());
  });
}, 30000);
afterAll(async () => { await env?.cleanup(); });

describe('T6t rules: a driver reports their own fuel stop', () => {
  it('own pending fuel report: allowed', async () => {
    await assertSucceeds(setDoc(doc(drv(), `${T}/expenses/r1`), report()));
  });
  it('approved by themselves, another driver, not fuel, or not marked as a driver report: refused', async () => {
    await assertFails(setDoc(doc(drv(), `${T}/expenses/r2`), report({ status: 'approved' })));
    await assertFails(setDoc(doc(drv(), `${T}/expenses/r3`), report({ driverId: 'emp-other' })));
    await assertFails(setDoc(doc(drv(), `${T}/expenses/r4`), report({ type: 'maintenance' })));
    await assertFails(setDoc(doc(drv(), `${T}/expenses/r5`), report({ submittedByDriver: false })));
  });
  it('a driver cannot approve or change a report; an accountant can approve', async () => {
    await assertFails(updateDoc(doc(drv(), `${T}/expenses/existing`), { status: 'approved' }));
    await assertSucceeds(updateDoc(doc(env.authenticatedContext('acct-uid').firestore(), `${T}/expenses/existing`), { status: 'approved' }));
  });
});
