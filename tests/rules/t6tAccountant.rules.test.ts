/**
 * T6t database rules: the accountant's status and payment writes follow the
 * billing steps of the load lifecycle (src/services/loadLifecycle.ts and the
 * invoice actions in TMSContext). Other roles are not changed by this file.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { initializeTestEnvironment, RulesTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc } from 'firebase/firestore';

const PROJECT = 'demo-tmsv3-rules-t6t-acct';
let env: RulesTestEnvironment;
const acct = () => env.authenticatedContext('acct-uid').firestore();
const T = 'tenants/co';
const STATUSES = ['available', 'dispatched', 'in_transit', 'delivered', 'delivered_with_bol', 'invoiced', 'paid', 'completed', 'cancelled', 'tonu'];

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync(resolve('firestore.rules'), 'utf8') },
  });
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.firestore();
    for (const [uid, role] of [['acct-uid', 'accountant'], ['disp-uid', 'dispatcher']]) {
      await setDoc(doc(d, `users/${uid}`), { role });
      await setDoc(doc(d, `users/${uid}/memberships/co`), { role, active: true });
    }
    await setDoc(doc(d, 'tenants/co'), { name: 'Co' });
    for (const s of STATUSES) {
      for (const n of [1, 2, 3]) {
        await setDoc(doc(d, `${T}/loads/${s}-${n}`), { loadNumber: `${s}${n}`, status: s, rate: 1000, pickupDate: '2026-03-09', deliveryDate: '2026-03-10' });
      }
    }
  });
}, 60000);

afterAll(async () => { await env?.cleanup(); });

const move = (from: string, n: number, to: string) => updateDoc(doc(acct(), `${T}/loads/${from}-${n}`), { status: to });

describe('T6t rules: the accountant moves status only along billing steps', () => {
  it('invoicing: Delivered, Delivered with BOL, Completed and TONU to Invoiced', async () => {
    await assertSucceeds(move('delivered', 1, 'invoiced'));
    await assertSucceeds(move('delivered_with_bol', 1, 'invoiced'));
    await assertSucceeds(move('completed', 1, 'invoiced'));
    await assertSucceeds(move('tonu', 1, 'invoiced'));
  });
  it('payment: Invoiced and Completed to Paid', async () => {
    await assertSucceeds(move('invoiced', 1, 'paid'));
    await assertSucceeds(move('completed', 2, 'paid'));
  });
  it('invoice deleted: Invoiced or Paid back to Delivered; Delivered to BOL or Completed', async () => {
    await assertSucceeds(move('invoiced', 2, 'delivered'));
    await assertSucceeds(move('paid', 1, 'delivered'));
    await assertSucceeds(move('delivered', 2, 'delivered_with_bol'));
    await assertSucceeds(move('delivered', 3, 'completed'));
  });
  it('skipping the lifecycle is refused: Available, Dispatched or In transit to Paid or Invoiced', async () => {
    await assertFails(move('available', 1, 'paid'));
    await assertFails(move('dispatched', 1, 'invoiced'));
    await assertFails(move('in_transit', 1, 'paid'));
  });
  it('dispatch steps and cancelling are not the accountant\'s: refused', async () => {
    await assertFails(move('available', 2, 'dispatched'));
    await assertFails(move('in_transit', 2, 'delivered'));
    await assertFails(move('dispatched', 2, 'cancelled'));
    await assertFails(move('delivered', 1, 'cancelled'));
    await assertFails(move('cancelled', 1, 'invoiced'));
    await assertFails(move('paid', 2, 'available'));
  });
  it('payment fields on a load that is not delivered are refused; on a billed load they work', async () => {
    await assertFails(updateDoc(doc(acct(), `${T}/loads/available-3`), { paymentReceived: true, paymentAmount: 1000 }));
    await assertFails(updateDoc(doc(acct(), `${T}/loads/cancelled-2`), { paidAt: '2026-03-20', paidAmount: 1000 }));
    await assertSucceeds(updateDoc(doc(acct(), `${T}/loads/invoiced-3`), { paymentReceived: true, paymentAmount: 1000, paymentReceivedDate: '2026-03-20' }));
  });
  it('the dispatcher is not changed by this: Dispatched to In transit still works', async () => {
    await assertSucceeds(updateDoc(doc(env.authenticatedContext('disp-uid').firestore(), `${T}/loads/dispatched-3`), { status: 'in_transit' }));
  });
});
