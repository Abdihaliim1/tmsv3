import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, it } from 'vitest';
import {
  assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore';

const tenant = 'tenants/co';
const roles = ['admin', 'dispatcher', 'accountant', 'driver', 'viewer'] as const;
type Role = typeof roles[number];
let env: RulesTestEnvironment;
const db = (role: Role) => env.authenticatedContext(role).firestore();
const load = (role: Role, id: string) => doc(db(role), tenant + '/loads/' + id);
const open = { pickupDate: '2026-03-05', deliveryDate: '2026-03-06', rate: 1000 };
const closed = { pickupDate: '2026-01-30', deliveryDate: '2026-01-31', rate: 1000 };
const report = {
  type: 'fuel', category: 'fuel', status: 'pending', submittedByDriver: true,
  driverId: 'employee', driverName: 'Driver', truckId: 'truck', truckNumber: '10',
  date: '2026-03-10', state: 'OH', gallons: 150.5, amount: 520.25, paidBy: 'company',
  description: 'Fuel in OH', vendor: 'Columbus', receipt: 'https://example.invalid/receipt',
  createdAt: '2026-03-10T12:00:00Z', updatedAt: '2026-03-10T12:00:00Z',
};
const fuel = (id: string, extra: Record<string, unknown>) =>
  setDoc(doc(db('driver'), tenant + '/expenses/' + id), { ...report, id, ...extra });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-tmsv3-rules-permissions',
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync('firestore.rules', 'utf8') },
  });
  await env.withSecurityRulesDisabled(async context => {
    const store = context.firestore();
    for (const role of roles) {
      await setDoc(doc(store, 'users/' + role), { role });
      await setDoc(doc(store, 'users/' + role + '/memberships/co'), { role, active: true });
    }
    const seed = (path: string, fields: object) => setDoc(doc(store, tenant + '/' + path), fields);
    await seed('settings/companyProfile', { closedMonths: { '2026-01': { closedBy: 'admin' } } });
    await seed('employees/employee', { linkedUserId: 'driver', currentTruckId: 'truck', truckId: 'old' });
    await seed('employees/other', { linkedUserId: 'someone-else', currentTruckId: 'truck' });
    await seed('employees/unassigned', { linkedUserId: 'driver' });
    await seed('employees/oo', { linkedUserId: 'driver', truckId: 'old', type: 'OwnerOperator' });
    await seed('trucks/truck', { number: '10' });
    await seed('trucks/old', { number: '11' });
    await seed('trailers/trailer', { number: '20' });
    await seed('expenses/expense', report);
    for (const status of ['available', 'dispatched', 'in_transit', 'delivered', 'invoiced', 'paid', 'cancelled']) {
      await seed('loads/' + status, { ...open, status });
    }
    for (const role of ['dispatcher', 'admin']) {
      await seed('loads/tonu-' + role, { ...open, status: 'dispatched' });
    }
    await seed('loads/legacy-tonu', { ...open, status: 'tonu' });
    await seed('loads/closed', { ...closed, status: 'delivered' });
    await seed('loads/closed-transit', { ...closed, status: 'in_transit', deliveryDate: '2026-02-01' });
    await seed('loads/closed-tonu', {
      ...closed, deliveryDate: '2026-02-01', status: 'paid', tonuFee: 250,
      statusHistory: [{ status: 'tonu' }, { status: 'invoiced' }, { status: 'paid' }],
    });
  });
}, 60000);

afterAll(async () => { await env?.cleanup(); });

// R2b-4: a fresh load per check, so status changes do not leak into later checks.
const fresh = async (id: string, status: string) => {
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), tenant + '/loads/' + id), { ...open, status });
  });
};

describe('Load permissions at the database boundary', () => {
  it('accepts booking defaults and the normal dispatch, document, billing and payment flow', async () => {
    const dispatch = load('dispatcher', 'journey');
    await assertSucceeds(setDoc(dispatch, {
      ...open, status: 'available', isFactored: true, factoringStatus: 'not_submitted',
      factoringCompanyId: 'fc', factoringFeePercent: 2.5, factoringFee: 25, factoredAmount: 1000,
      expectedNet: 975, paymentReceived: false, paymentReceivedDate: '', paymentAmount: 0,
      dispatcherPaid: false, dispatcherPaidDate: '',
    }));
    await assertSucceeds(updateDoc(dispatch, { status: 'dispatched', statusHistory: [{ status: 'dispatched' }] }));
    await assertSucceeds(updateDoc(dispatch, { status: 'in_transit' }));
    await assertSucceeds(updateDoc(dispatch, { status: 'delivered', isLocked: true }));
    await assertSucceeds(updateDoc(dispatch, { status: 'delivered_with_bol', documents: [{ type: 'BOL' }] }));
    const acct = load('accountant', 'journey');
    await assertSucceeds(updateDoc(acct, {
      status: 'invoiced', invoiceId: 'i', invoiceNumber: 'INV-1', factoredDate: '2026-03-08',
      statusHistory: [{ status: 'dispatched' }, { status: 'invoiced' }],
    }));
    await assertSucceeds(updateDoc(acct, { factoringStatus: 'funded', actualReceived: 975 }));
    await assertSucceeds(updateDoc(acct, { status: 'paid', paymentReceived: true }));
    // R2b-4 (owner): the accountant may move Paid back to Delivered (invoice removed).
    await assertSucceeds(updateDoc(acct, { status: 'delivered' }));
  });

  it.each(['admin', 'dispatcher'] as const)('%s cannot create a terminal load or skip the lifecycle', async role => {
    for (const status of ['tonu', 'delivered_with_bol', 'completed', 'cancelled', 'unknown']) {
      await assertFails(setDoc(load(role, 'new-' + role + status), { ...open, status, tonuFee: 150 }));
    }
    for (const [from, to] of [
      ['available', 'delivered'], ['available', 'paid'], ['dispatched', 'invoiced'],
      ['in_transit', 'completed'], ['delivered', 'paid'], ['paid', 'dispatched'], ['cancelled', 'available'],
    ]) await assertFails(updateDoc(load(role, from), { status: to }));
  });

  it.each(['admin', 'dispatcher'] as const)('%s can enter TONU only from Dispatched with a positive fee', async role => {
    for (const from of ['available', 'in_transit', 'delivered']) {
      await assertFails(updateDoc(load(role, from), { status: 'tonu', tonuFee: 150 }));
    }
    const ref = load(role, 'tonu-' + role);
    await assertFails(updateDoc(ref, { status: 'tonu' }));
    for (const tonuFee of [0, -1, '150']) {
      await assertFails(updateDoc(ref, { status: 'tonu', tonuFee }));
    }
    await assertSucceeds(updateDoc(ref, { status: 'tonu', tonuFee: 150, statusHistory: [{ status: 'tonu' }] }));
    await assertFails(updateDoc(ref, { tonuFee: 0 }));
    await assertFails(updateDoc(ref, { statusHistory: [] }));
    await assertSucceeds(updateDoc(load('accountant', 'tonu-' + role), {
      status: 'invoiced', invoiceId: 'tonu-invoice', statusHistory: [{ status: 'tonu' }, { status: 'invoiced' }],
    }));
  });

  it('keeps the legacy fee-less TONU history on billing, and refuses adding TONU to a normal load', async () => {
    const patch = { status: 'invoiced', invoiceId: 'i', statusHistory: [{ status: 'tonu' }, { status: 'invoiced' }] };
    await assertSucceeds(updateDoc(load('accountant', 'legacy-tonu'), patch));
    await assertFails(updateDoc(load('accountant', 'delivered'), patch));
  });

  it('checks both ends of a closed-month move, including a TONU billed after its pickup month', async () => {
    const transit = load('admin', 'closed-transit');
    for (const status of ['delivered', 'delivered_with_bol', 'completed', 'invoiced', 'paid']) {
      await assertFails(updateDoc(transit, { status }));
    }
    await assertFails(updateDoc(load('admin', 'closed-tonu'), { rate: 1500 }));
    const acct = load('accountant', 'closed');
    await assertSucceeds(updateDoc(acct, { status: 'invoiced', invoiceId: 'later' }));
    await assertSucceeds(updateDoc(acct, { status: 'paid', paymentReceived: true }));
  });

  it('R2b-4: admin and accountant may move Invoiced or Paid back to Delivered; a dispatcher may not', async () => {
    for (const before of ['invoiced', 'paid']) {
      await fresh('rev-' + before, before);
      await assertFails(updateDoc(load('dispatcher', 'rev-' + before), { status: 'delivered' }));
      for (const role of ['admin', 'accountant'] as const) {
        await fresh('rev-' + role + before, before);
        await assertSucceeds(updateDoc(load(role, 'rev-' + role + before), { status: 'delivered' }));
      }
    }
  });

  it('blocks dispatcher billing and settlement fields at creation and on updates', async () => {
    const dispatcher = load('dispatcher', 'delivered');
    // R2b-4 (owner): the status steps stay open to a dispatcher; the billing fields below do not.
    await fresh('disp-step-1', 'delivered');
    await fresh('disp-step-2', 'invoiced');
    await assertSucceeds(updateDoc(load('dispatcher', 'disp-step-1'), { status: 'invoiced' }));
    await assertSucceeds(updateDoc(load('dispatcher', 'disp-step-2'), { status: 'paid' }));
    for (const patch of [
      { invoiceId: 'i' }, { paymentReceived: true }, { factoringStatus: 'funded' },
      { actualReceived: 700 }, { settlementId: 's' }, { dispatcherPaid: true },
    ]) {
      await assertFails(setDoc(load('dispatcher', 'booking'), { ...open, status: 'available', ...patch }));
      await assertFails(updateDoc(dispatcher, patch));
    }
    await assertFails(updateDoc(dispatcher, { isFactored: true }));
  });

  it('blocks accountant invoice links and factoring changes before delivery or on cancelled loads', async () => {
    for (const patch of [
      { invoiceId: 'i' }, { invoiceNumber: 'I' }, { invoicedAt: '2026-03-05' }, { isFactored: true },
      { factoringStatus: 'funded' }, { factoringFee: 25 }, { factoringCompanyId: 'f' },
      { factoredDate: '2026-03-05' }, { expectedNet: 975 }, { factoringInvoiceId: 'i' },
    ]) await assertFails(updateDoc(load('accountant', 'in_transit'), patch));
    await assertFails(updateDoc(load('accountant', 'cancelled'), { isFactored: true, invoiceId: 'i' }));
    await assertFails(updateDoc(load('accountant', 'dispatched'), { status: 'tonu', tonuFee: 10 }));
  });

  it.each(['driver', 'viewer'] as const)('%s cannot write operational or billing steps or uploads', async role => {
    await assertFails(updateDoc(load(role, 'available'), { status: 'dispatched' }));
    await assertFails(updateDoc(load(role, 'delivered'), { status: 'invoiced' }));
    await assertFails(updateDoc(load(role, 'delivered'), { documents: [] }));
  });

  it.each(['dispatcher', 'accountant', 'driver', 'viewer'] as const)('%s cannot delete trucks or trailers', async role => {
    await assertFails(deleteDoc(doc(db(role), tenant + '/trucks/truck')));
    await assertFails(deleteDoc(doc(db(role), tenant + '/trailers/trailer')));
  });

  it('retains dispatch fleet updates and blocks editing or deleting an expense', async () => {
    const dispatch = db('dispatcher');
    await assertSucceeds(updateDoc(doc(dispatch, tenant + '/trucks/truck'), { status: 'in_transit' }));
    await assertSucceeds(updateDoc(doc(dispatch, tenant + '/trailers/trailer'), { status: 'in_use' }));
    await assertFails(updateDoc(doc(dispatch, tenant + '/expenses/expense'), { amount: 100 }));
    await assertFails(deleteDoc(doc(dispatch, tenant + '/expenses/expense')));
  });
});

describe('Driver fuel stop submissions', () => {
  it('accepts phone fields, upper limits, a leap date and the fallback truck assignment', async () => {
    await assertSucceeds(fuel('own', { gallons: 400, amount: 3000, date: '2028-02-29' }));
    await assertSucceeds(fuel('owner', { driverId: 'oo', truckId: 'old', truckNumber: '11', paidBy: 'owner_operator' }));
  });

  it('requires a real date and enforces the closed month', async () => {
    for (const date of ['2026-02-29', '2100-02-29', '2026-04-31', '2026-03-00', '2026-13-05', '03/01/2026', '2026-01-12']) {
      await assertFails(fuel('invalid-date', { date }));
    }
  });

  it('requires positive numeric gallons and amount within the phone limits', async () => {
    for (const gallons of [-1, 0, 400.01, '10']) await assertFails(fuel('bad-gallons', { gallons }));
    for (const amount of [-1, 0, 3000.01, '10']) await assertFails(fuel('bad-amount', { amount }));
  });

  it('checks identity, current truck assignment, field allowlist and approval status', async () => {
    for (const patch of [
      { driverId: 'other' }, { driverId: 'unassigned' }, { truckId: '' }, { truckId: 'old', truckNumber: '11' },
      { truckNumber: '11' }, { id: 'another-expense' }, { paidBy: 'owner_operator' }, { state: 'Ohio' },
      { settlementId: 's' }, { importKey: 'k' }, { status: 'approved' }, { category: 'toll' },
    ]) await assertFails(fuel('invalid-report', patch));
  });
});
