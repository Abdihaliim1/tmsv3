/**
 * T6t owner setting: dispatchers can see driver pay (driver settlements),
 * read only, unless the admin turns it off in Settings.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { initializeTestEnvironment, RulesTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';

const PROJECT = 'demo-tmsv3-rules-t6t-disppay';
let env: RulesTestEnvironment;
const disp = () => env.authenticatedContext('disp-uid').firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync(resolve('firestore.rules'), 'utf8') },
  });
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.firestore();
    await setDoc(doc(d, 'users/disp-uid'), { role: 'dispatcher' });
    for (const t of ['on', 'off', 'none']) {
      await setDoc(doc(d, `users/disp-uid/memberships/${t}`), { role: 'dispatcher', active: true });
      await setDoc(doc(d, `tenants/${t}`), { name: t });
      await setDoc(doc(d, `tenants/${t}/settlements/drv`), { type: 'driver', driverId: 'd1', netPay: 500 });
      await setDoc(doc(d, `tenants/${t}/settlements/other-disp`), { type: 'dispatcher', userId: 'someone-else', netPay: 300 });
    }
    await setDoc(doc(d, 'tenants/on/settings/companyProfile'), { companyName: 'On', dispatchersSeeDriverPay: true });
    await setDoc(doc(d, 'tenants/off/settings/companyProfile'), { companyName: 'Off', dispatchersSeeDriverPay: false });
  });
}, 30000);
afterAll(async () => { await env?.cleanup(); });

describe('T6t rules: dispatchers see driver pay unless the admin turns it off', () => {
  it('setting on: a dispatcher reads driver settlements, and the app query by type works', async () => {
    await assertSucceeds(getDoc(doc(disp(), 'tenants/on/settlements/drv')));
    await assertSucceeds(getDocs(query(collection(disp(), 'tenants/on/settlements'), where('type', '==', 'driver'))));
  });
  it('no setting saved yet: on by default', async () => {
    await assertSucceeds(getDoc(doc(disp(), 'tenants/none/settlements/drv')));
  });
  it('setting off: refused', async () => {
    await assertFails(getDoc(doc(disp(), 'tenants/off/settlements/drv')));
    await assertFails(getDocs(query(collection(disp(), 'tenants/off/settlements'), where('type', '==', 'driver'))));
  });
  it('never: another dispatcher\'s commission settlement, or changing a driver settlement', async () => {
    await assertFails(getDoc(doc(disp(), 'tenants/on/settlements/other-disp')));
    await assertFails(updateDoc(doc(disp(), 'tenants/on/settlements/drv'), { netPay: 9999 }));
  });
});
