/**
 * T6t database rules: owner rules that were enforced in the app only.
 *  1. Only an admin may move a Delivered load to Cancelled.
 *  2. In a closed month (company profile closedMonths) the numbers are locked:
 *     load money, dates, miles, driver and pay; expense amounts and dates.
 *     Follow-up work stays allowed: billing, payment, funding, settlement links, notes.
 * A tenant with no company profile is not affected.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { initializeTestEnvironment, RulesTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';

const PROJECT = 'demo-tmsv3-rules-t6t';
let env: RulesTestEnvironment;
const db = (uid: string) => env.authenticatedContext(uid).firestore();
const T = 'tenants/co';

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync(resolve('firestore.rules'), 'utf8') },
  });
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.firestore();
    for (const [uid, role] of [['admin-uid', 'admin'], ['disp-uid', 'dispatcher'], ['acct-uid', 'accountant']]) {
      await setDoc(doc(d, `users/${uid}`), { role });
      await setDoc(doc(d, `users/${uid}/memberships/co`), { role, active: true });
      await setDoc(doc(d, `users/${uid}/memberships/co2`), { role, active: true });
    }
    await setDoc(doc(d, 'tenants/co'), { name: 'Co' });
    await setDoc(doc(d, 'tenants/co2'), { name: 'Co without profile' });
    await setDoc(doc(d, `${T}/settings/companyProfile`), { companyName: 'Co', closedMonths: { '2026-01': { closedAt: 'x', closedBy: 'admin-uid', note: 'P&L done' } } });
    const load = (status: string, extra: Record<string, unknown> = {}) => ({ loadNumber: 'X', status, rate: 1000, miles: 500, pickupDate: '2026-03-09', deliveryDate: '2026-03-10', ...extra });
    await setDoc(doc(d, `${T}/loads/del-a`), load('delivered'));
    await setDoc(doc(d, `${T}/loads/del-b`), load('delivered'));
    await setDoc(doc(d, `${T}/loads/transit`), load('in_transit'));
    await setDoc(doc(d, `${T}/loads/jan`), load('delivered', { pickupDate: '2026-01-09', deliveryDate: '2026-01-10' }));
    await setDoc(doc(d, `${T}/loads/jan-transit`), load('in_transit', { pickupDate: '2026-01-30', deliveryDate: '2026-02-02' }));
    await setDoc(doc(d, `${T}/expenses/jan-fuel`), { type: 'fuel', amount: 300, date: '2026-01-15', paidBy: 'company' });
    await setDoc(doc(d, 'tenants/co2/loads/l'), load('delivered', { pickupDate: '2026-01-09', deliveryDate: '2026-01-10' }));
  });
}, 30000);

afterAll(async () => { await env?.cleanup(); });

describe('T6t rules: only an admin cancels a delivered load', () => {
  it('a dispatcher cannot move Delivered to Cancelled', async () => {
    await assertFails(updateDoc(doc(db('disp-uid'), `${T}/loads/del-a`), { status: 'cancelled' }));
  });
  it('an admin can', async () => {
    await assertSucceeds(updateDoc(doc(db('admin-uid'), `${T}/loads/del-b`), { status: 'cancelled' }));
  });
  it('a dispatcher can still cancel a load that is not delivered', async () => {
    await assertSucceeds(updateDoc(doc(db('disp-uid'), `${T}/loads/transit`), { status: 'cancelled' }));
  });
});

describe('T6t rules: a closed month locks its numbers', () => {
  it('nobody changes the rate of a January load (January is closed), admin included', async () => {
    await assertFails(updateDoc(doc(db('disp-uid'), `${T}/loads/jan`), { rate: 1200 }));
    await assertFails(updateDoc(doc(db('admin-uid'), `${T}/loads/jan`), { rate: 1200 }));
  });
  it('an in-transit load picked up in January is in January too', async () => {
    await assertFails(updateDoc(doc(db('disp-uid'), `${T}/loads/jan-transit`), { miles: 900 }));
  });
  it('moving a load into a closed month is refused', async () => {
    await assertFails(updateDoc(doc(db('disp-uid'), `${T}/loads/transit`), { pickupDate: '2026-01-20' }));
  });
  it('billing, funding and notes on a January load still work', async () => {
    await assertSucceeds(updateDoc(doc(db('acct-uid'), `${T}/loads/jan`), { factoringStatus: 'funded', actualReceived: 975, updatedAt: 'x' }));
    await assertSucceeds(updateDoc(doc(db('admin-uid'), `${T}/loads/jan`), { status: 'invoiced', invoiceId: 'i1' }));
    await assertSucceeds(updateDoc(doc(db('disp-uid'), `${T}/loads/jan`), { notes: 'customer called' }));
  });
  it('a new load dated in January cannot be created; a January load cannot be deleted', async () => {
    await assertFails(setDoc(doc(db('disp-uid'), `${T}/loads/new-jan`), { loadNumber: 'N', status: 'available', rate: 500, pickupDate: '2026-01-20', deliveryDate: '2026-01-21' }));
    await assertFails(deleteDoc(doc(db('admin-uid'), `${T}/loads/jan`)));
  });
  it('a new load in an open month is fine', async () => {
    await assertSucceeds(setDoc(doc(db('disp-uid'), `${T}/loads/new-mar`), { loadNumber: 'M', status: 'available', rate: 500, pickupDate: '2026-03-20', deliveryDate: '2026-03-21' }));
  });
  it('a January expense: amount locked, settlement link allowed', async () => {
    await assertFails(updateDoc(doc(db('admin-uid'), `${T}/expenses/jan-fuel`), { amount: 350 }));
    await assertSucceeds(updateDoc(doc(db('admin-uid'), `${T}/expenses/jan-fuel`), { settlementId: 's1' }));
    await assertFails(setDoc(doc(db('admin-uid'), `${T}/expenses/new-jan`), { type: 'tolls', amount: 20, date: '2026-01-25', paidBy: 'company' }));
  });
  it('a company with no profile is not affected', async () => {
    await assertSucceeds(updateDoc(doc(db('disp-uid'), 'tenants/co2/loads/l'), { rate: 1200 }));
  });
});
