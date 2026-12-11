/**
 * R2b-4: four things the owner did not ask to remove work again:
 * dispatcher Delivered > Invoiced (status step), accountant Invoiced/Paid > Delivered,
 * admin deletes a paid invoice (the app confirms first), and a driver with no truck
 * assigned reports fuel. The limits around them stay.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;
const T = 'tenants/rco';
const db = (uid: string) => env.authenticatedContext(uid).firestore();
const open = { pickupDate: '2026-03-05', deliveryDate: '2026-03-06', rate: 1000 };
const fuel = (driverId: string, extra: Record<string, unknown> = {}) => ({
  type: 'fuel', category: 'fuel', status: 'pending', submittedByDriver: true, driverId, driverName: 'D',
  date: '2026-03-10', state: 'OH', gallons: 100, amount: 350, paidBy: 'company', ...extra,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-tmsv3-restored',
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync('firestore.rules', 'utf8') },
  });
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.firestore();
    for (const role of ['admin', 'dispatcher', 'accountant', 'driver', 'driver2']) {
      await setDoc(doc(d, `users/${role}/memberships/rco`), { tenantId: 'rco', role: role === 'driver2' ? 'driver' : role, active: true });
    }
    await setDoc(doc(d, T), { name: 'R' });
    for (const [id, status] of [['d1', 'delivered'], ['i1', 'invoiced'], ['i2', 'invoiced'], ['p1', 'paid'], ['p2', 'paid']]) {
      await setDoc(doc(d, `${T}/loads/${id}`), { ...open, status });
    }
    await setDoc(doc(d, `${T}/invoices/paid1`), { status: 'paid', amount: 1000, loadIds: [] });
    await setDoc(doc(d, `${T}/invoices/paid2`), { status: 'paid', amount: 1000, loadIds: [] });
    await setDoc(doc(d, `${T}/employees/no-truck`), { linkedUserId: 'driver' });
    await setDoc(doc(d, `${T}/employees/with-truck`), { linkedUserId: 'driver2', truckId: 'T1' });
    await setDoc(doc(d, `${T}/trucks/T1`), { number: '101' });
  });
}, 30000);
afterAll(async () => { await env?.cleanup(); });

describe('Restored owner behaviour (R2b-4)', () => {
  it('a dispatcher moves Delivered to Invoiced and Invoiced to Paid on the status list, but sets no billing fields', async () => {
    await assertSucceeds(updateDoc(doc(db('dispatcher'), `${T}/loads/d1`), { status: 'invoiced' }));
    await assertSucceeds(updateDoc(doc(db('dispatcher'), `${T}/loads/i1`), { status: 'paid' }));
    await assertFails(updateDoc(doc(db('dispatcher'), `${T}/loads/i2`), { paymentReceived: true }));
    await assertFails(updateDoc(doc(db('dispatcher'), `${T}/loads/p2`), { status: 'delivered' }));
  });

  it('an accountant moves Invoiced or Paid back to Delivered', async () => {
    await assertSucceeds(updateDoc(doc(db('accountant'), `${T}/loads/i2`), { status: 'delivered' }));
    await assertSucceeds(updateDoc(doc(db('accountant'), `${T}/loads/p1`), { status: 'delivered' }));
  });

  it('only an admin deletes a paid invoice; nobody edits one', async () => {
    await assertFails(deleteDoc(doc(db('accountant'), `${T}/invoices/paid1`)));
    await assertFails(updateDoc(doc(db('admin'), `${T}/invoices/paid2`), { amount: 5 }));
    await assertSucceeds(deleteDoc(doc(db('admin'), `${T}/invoices/paid1`)));
  });

  it('a driver with no truck reports fuel without a truck; a driver with a truck must name it', async () => {
    await assertSucceeds(setDoc(doc(db('driver'), `${T}/expenses/f1`), fuel('no-truck')));
    await assertFails(setDoc(doc(db('driver'), `${T}/expenses/f2`), fuel('no-truck', { truckId: 'T1', truckNumber: '101' })));
    await assertFails(setDoc(doc(db('driver2'), `${T}/expenses/f3`), fuel('with-truck')));
    await assertSucceeds(setDoc(doc(db('driver2'), `${T}/expenses/f4`), fuel('with-truck', { truckId: 'T1', truckNumber: '101' })));
    await assertFails(setDoc(doc(db('driver'), `${T}/expenses/f5`), fuel('with-truck', { truckId: 'T1' })));
  });
});
