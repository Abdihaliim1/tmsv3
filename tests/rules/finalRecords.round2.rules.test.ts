import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, deleteField, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

const tenant = 'tenants/payroll';
const stamp = '2026-03-16T16:00:00.000Z';
const settlement = {
  type: 'driver', driverId: 'd', status: 'processed', settlementNumber: 'ST-1',
  periodStart: '2026-03-02', periodEnd: '2026-03-08',
  grossPay: 250, taxes: { total: 0 }, totalDeductions: 280, netPay: 0,
  deductions: { insurance: 200, carryForward: 5, fuel: 75 },
  carryForwardAmount: 30, carriedFromSettlementIds: ['last-week'],
  loadId: 'l', loadIds: ['l'], loads: [{ loadId: 'l', basePay: 250 }],
  expenseIds: ['e'], recoveredExpenses: [{ expenseId: 'e', amount: 75 }],
};
const paid = { status: 'paid', paidAt: stamp, updatedAt: stamp };
const invoice = {
  status: 'paid', amount: 1000, paidAmount: 975, paidAt: stamp, factoringFee: 25, netFundedAmount: 975,
  loadId: 'l', loadIds: ['l'], payments: [{ id: 'p', amount: 975 }],
};
const expense = {
  amount: 75, date: '2026-03-06', type: 'fuel', category: 'fuel', status: 'approved',
  driverId: 'd', driverName: 'Pat', truckId: 't', truckNumber: '10', paidBy: 'company',
};
let env: RulesTestEnvironment;
const db = (uid: string) => env.authenticatedContext(uid).firestore();
const admin = (path: string) => doc(db('admin'), tenant + '/' + path);
const accountant = (path: string) => doc(db('accountant'), tenant + '/' + path);

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-tmsv3-final-records',
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync(resolve('firestore.rules'), 'utf8') },
  });
  await env.withSecurityRulesDisabled(async ctx => {
    const store = ctx.firestore();
    for (const role of ['admin', 'accountant']) {
      await setDoc(doc(store, 'users', role), { role });
      await setDoc(doc(store, 'users', role, 'memberships', 'payroll'), { active: true, role });
    }
    const seed = (path: string, data: Record<string, unknown>) => setDoc(doc(store, tenant + '/' + path), data);
    await seed('settings/companyProfile', { closedMonths: { '2026-01': { closedAt: stamp } } });
    await seed('settlements/processed', settlement);
    await seed('settlements/pay', settlement);
    await seed('settlements/paid', { ...settlement, ...paid });
    await seed('settlements/legacy-negative', { ...settlement, status: 'pending', netPay: -10.03, carryForwardAmount: 0 });
    await seed('settlements/legacy-processed', { ...settlement, netPay: -10.03, carryForwardAmount: 0 });
    await seed('settlements/pending', { ...settlement, status: 'pending' });
    await seed('invoices/paid', invoice);
    await seed('invoices/open', { status: 'pending', loadIds: ['l'], amount: 1000 });
    await seed('expenses/e', { ...expense, settlementId: 'processed' });
    await seed('expenses/pending', { ...expense, settlementId: 'pending' });
    await seed('expenses/unlinked', expense);
    await seed('expenses/closed', { ...expense, date: '2026-01-10' });
    await seed('loads/l', { status: 'paid', deliveryDate: '2026-03-06', settlementId: 'processed',
      settlementNumber: 'ST-1', dispatcherSettlementId: 'paid', invoiceId: 'paid', invoiceNumber: 'I1' });
    await seed('loads/new', { status: 'delivered', deliveryDate: '2026-03-06', driverId: 'd' });
  });
});
afterAll(async () => { await env?.cleanup(); });

describe('04. Final payroll', () => {
  it('allows Generate, expense recovery, Process and Mark Paid using the app fields', async () => {
    const store = db('accountant');
    const ref = doc(store, tenant + '/settlements/generated');
    const batch = writeBatch(store);
    const draft = { ...settlement, id: 'generated', status: 'pending', loadId: 'new',
      loadIds: ['new'], loads: [{ loadId: 'new', basePay: 250 }],
      expenseIds: ['unlinked'], recoveredExpenses: [{ expenseId: 'unlinked', amount: 75 }] };
    batch.set(ref, draft, { merge: true });
    batch.update(doc(store, tenant + '/loads/new'), { settlementId: 'generated', settlementNumber: 'ST-1', updatedAt: stamp });
    await assertSucceeds(batch.commit());
    await assertSucceeds(updateDoc(accountant('expenses/unlinked'), { settlementId: 'generated', updatedAt: stamp }));
    await assertSucceeds(setDoc(ref, { ...draft, status: 'processed', updatedAt: stamp }, { merge: true }));
    await assertSucceeds(setDoc(ref, { ...draft, ...paid }, { merge: true }));
    await assertFails(updateDoc(ref, { paidAt: '2026-03-20' }));
  });
  it('lets an admin pay a processed settlement with a payment reference', async () => {
    await assertSucceeds(updateDoc(admin('settlements/pay'), { ...paid, paymentReference: 'ACH 315' }));
  });
  it.each([
    ['gross', { grossPay: 500 }], ['net', { netPay: 99 }], ['tax', { 'taxes.total': 1 }],
    ['deductions', { 'deductions.fuel': 0 }], ['deduction total', { totalDeductions: 0 }],
    ['load', { loadId: 'other' }], ['loads', { loadIds: [] }], ['load snapshot', { loads: [] }],
    ['expense IDs', { expenseIds: [] }], ['expense snapshot', { recoveredExpenses: [] }],
    ['outgoing carry', { carryForwardAmount: 0 }], ['incoming carry IDs', { carriedFromSettlementIds: deleteField() }],
    ['incoming carry amount', { 'deductions.carryForward': 0 }], ['notes', { notes: 'rewrite' }],
  ] as const)('blocks %s changes even in the payment write', async (_name, changes) => {
    await assertFails(updateDoc(accountant('settlements/processed'), { ...paid, ...changes }));
  });
  it('refuses payment without a date, premature payment, reopening and edits in place', async () => {
    await assertFails(updateDoc(admin('settlements/processed'), { status: 'paid' }));
    await assertFails(updateDoc(admin('settlements/pending'), paid));
    await assertFails(updateDoc(admin('settlements/processed'), { status: 'pending' }));
    await assertFails(updateDoc(admin('settlements/processed'), { updatedAt: stamp }));
  });
  it('freezes even payment metadata once paid, including replacement writes', async () => {
    await assertFails(updateDoc(accountant('settlements/paid'), { paymentReference: 'changed' }));
    await assertFails(updateDoc(admin('settlements/paid'), { status: 'pending' }));
    await assertFails(updateDoc(admin('settlements/paid'), { carryForwardAmount: 0 }));
    await assertFails(setDoc(admin('settlements/paid'), { status: 'paid', netPay: 1 }));
  });
  it.each(['processed', 'paid'])('refuses deleting a %s settlement', async state => {
    await assertFails(deleteDoc(admin('settlements/' + state)));
  });
});

describe('04. Finalize only recorded advances or nonnegative pay', () => {
  const borrowed = {
    status: 'pending', type: 'driver', driverId: 'd', grossPay: 350, taxes: { total: 60.03 },
    deductions: { cashAdvance: 300 }, manualEntries: { cashAdvance: 300 }, totalDeductions: 300, netPay: -10.03,
  };
  it('accepts a recorded cash advance through payment, without a duplicate carry', async () => {
    const ref = accountant('settlements/advance');
    await assertSucceeds(setDoc(ref, borrowed));
    await assertSucceeds(updateDoc(ref, { status: 'processed' }));
    await assertSucceeds(updateDoc(ref, paid));
  });
  it('rejects an unexplained negative on creation, editing and legacy status changes', async () => {
    await assertFails(setDoc(admin('settlements/no-advance'), {
      ...borrowed, manualEntries: { other: 300 }, deductions: { other: 300 },
    }));
    await assertFails(updateDoc(accountant('settlements/pending'), { netPay: -1, carryForwardAmount: 0 }));
    await assertFails(updateDoc(admin('settlements/legacy-negative'), { status: 'processed' }));
    // R2b-5: an old processed settlement is not stuck: paying it changes no money.
    await assertSucceeds(updateDoc(admin('settlements/legacy-processed'), paid));
  });
  it.each([
    ['partial coverage', { deductions: { cashAdvance: 1, other: 299 }, manualEntries: { cashAdvance: 1, other: 299 } }],
    ['no matching entry', { manualEntries: { cashAdvance: 0 } }],
    ['duplicate carry', { carryForwardAmount: 10.03 }],
    ['dispatcher', { type: 'dispatcher' }],
  ] as const)('refuses an invalid negative with %s', async (_name, patch) => {
    await assertFails(setDoc(accountant('settlements/invalid'), { ...borrowed, ...patch }));
  });
});

describe('04. Paid invoices and reverse load links', () => {
  it('allows an open invoice payment, then locks the invoice', async () => {
    await assertSucceeds(updateDoc(accountant('invoices/open'), { ...paid, paidAmount: 1000 }));
    await assertFails(updateDoc(accountant('invoices/open'), { paidAmount: 0 }));
  });
  it.each([
    ['amount', 5], ['paidAmount', 1], ['factoringFee', 0], ['netFundedAmount', 1],
    ['payments', []], ['loadId', 'other'], ['loadIds', []], ['status', 'pending'],
  ] as const)('refuses changing %s on a paid invoice', async (field, value) => {
    await assertFails(updateDoc(accountant('invoices/paid'), { [field]: value }));
  });
  it('refuses paid invoice replacement; R2b-4: only an admin may delete a paid invoice (app confirms first)', async () => {
    await assertFails(setDoc(admin('invoices/paid'), { status: 'pending' }));
    await env.withSecurityRulesDisabled(async context => {
      await setDoc(doc(context.firestore(), tenant + '/invoices/paid-delete'), { status: 'paid', amount: 1000 });
    });
    await assertFails(deleteDoc(accountant('invoices/paid-delete')));
    await assertSucceeds(deleteDoc(admin('invoices/paid-delete')));
  });
  it('prevents dropping final links via the load while preserving normal notes', async () => {
    await assertSucceeds(updateDoc(admin('loads/l'), { notes: 'POD filed' }));
    await assertFails(updateDoc(admin('loads/l'), { settlementId: deleteField() }));
    await assertFails(updateDoc(admin('loads/l'), { dispatcherSettlementId: 'other' }));
    await assertFails(updateDoc(accountant('loads/l'), { invoiceId: 'other' }));
    await assertFails(deleteDoc(admin('loads/l')));
  });
});

describe('04. Recovered and closed expenses', () => {
  it.each([
    ['amount', 50], ['date', '2026-03-05'], ['type', 'toll'], ['category', 'other'],
    ['truckId', 't2'], ['truckNumber', '20'], ['driverId', 'd2'], ['driverName', 'Other'],
    ['paidBy', 'owner_operator'], ['settlementId', 'other'],
  ] as const)('locks %s as soon as linked, including a pending settlement', async (field, value) => {
    await assertFails(updateDoc(admin('expenses/pending'), { [field]: value }));
    await assertFails(updateDoc(accountant('expenses/e'), { [field]: value }));
  });
  it('refuses field removal and a standalone unlink before editing', async () => {
    await assertFails(updateDoc(admin('expenses/e'), { paidBy: deleteField() }));
    await assertFails(updateDoc(admin('expenses/e'), { settlementId: deleteField() }));
    await assertFails(updateDoc(admin('expenses/pending'), { settlementId: deleteField() }));
  });
  it('permits a receipt update on a linked expense', async () => {
    await assertSucceeds(updateDoc(accountant('expenses/e'), { receipt: 'receipt.pdf', updatedAt: stamp }));
  });
  it.each(['e', 'pending', 'closed'])('refuses admin and accountant deletes of %s', async id => {
    await assertFails(deleteDoc(admin('expenses/' + id)));
    await assertFails(deleteDoc(accountant('expenses/' + id)));
  });
});
