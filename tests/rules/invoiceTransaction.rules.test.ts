/**
 * Codex finding 08: invoice payments must be all-or-nothing and never lose a payment.
 * Runs the app's own commitInvoiceTransaction against the Firestore emulator, signed in
 * as an accountant, with the real database rules.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const holder = vi.hoisted(() => ({ db: null as unknown }));
vi.mock('../../src/lib/firebase', () => ({ get db() { return holder.db; }, auth: {}, storage: {} }));
import { commitInvoiceTransaction } from '../../src/services/firestoreService';
import { addPaymentToInvoice } from '../../src/services/paymentService';

const PROJECT = 'demo-tmsv3-invoice-tx';
const T = 'co';
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync(resolve('firestore.rules'), 'utf8') },
  });
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.firestore();
    await setDoc(doc(d, 'users/acct'), { role: 'accountant' });
    await setDoc(doc(d, `users/acct/memberships/${T}`), { active: true });
    await setDoc(doc(d, `tenants/${T}`), { name: 'Co' });
    await setDoc(doc(d, `tenants/${T}/loads/L1`), { loadNumber: 'L1', status: 'invoiced', rate: 100 });
    await setDoc(doc(d, `tenants/${T}/invoices/I1`), { invoiceNumber: 'I1', amount: 100, status: 'pending', loadIds: ['L1'], payments: [], paidAmount: 0, date: '2026-03-01', dueDate: '2026-03-31' });
    await setDoc(doc(d, `tenants/${T}/loads/L3`), { loadNumber: 'L3', status: 'invoiced', rate: 100 });
    await setDoc(doc(d, `tenants/${T}/invoices/I3`), { invoiceNumber: 'I3', amount: 100, status: 'pending', loadIds: ['L3'], payments: [], paidAmount: 0, date: '2026-03-01', dueDate: '2026-03-31' });
    await setDoc(doc(d, `tenants/${T}/invoices/I2`), { invoiceNumber: 'I2', amount: 100, status: 'pending', loadIds: ['L1', 'GONE'], payments: [], paidAmount: 0, date: '2026-03-01', dueDate: '2026-03-31' });
  });
  holder.db = env.authenticatedContext('acct').firestore();
}, 30000);
afterAll(async () => { await env?.cleanup(); });

const read = async (path: string) => {
  let data: Record<string, unknown> | undefined;
  await env.withSecurityRulesDisabled(async ctx => { const s = await getDoc(doc(ctx.firestore(), path)); data = s.exists() ? s.data() : undefined; });
  return data;
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pay = (invoiceId: string, amount: number) => commitInvoiceTransaction<any, any>({
  tenantId: T,
  invoiceId,
  compute: (inv, loads) => {
    const { invoice } = addPaymentToInvoice(inv, { amount, date: '2026-03-10', method: 'ACH' });
    const full = invoice.status === 'paid';
    return { invoice, loadPatches: loads.map(l => ({ id: l.id, patch: { paymentReceived: full, ...(full ? { status: 'paid' } : {}) } })) };
  },
});

describe('Invoice payments are one transaction (Codex 08)', () => {
  it('$40 and $60 recorded at the same moment: both kept, invoice paid in full, load paid', async () => {
    const results = await Promise.allSettled([pay('I1', 40), pay('I1', 60)]);
    await Promise.all([pay('I3', 20), pay('I3', 20), pay('I3', 20), pay('I3', 20), pay('I3', 20)]);
    const five = await read(`tenants/${T}/invoices/I3`);
    expect(((five?.payments as unknown[]) || []).length).toBe(5);
    expect(five?.paidAmount).toBe(100);
    expect(results.map(r => r.status === 'rejected' ? String((r as PromiseRejectedResult).reason) : 'ok')).toEqual(['ok', 'ok']);
    const inv = await read(`tenants/${T}/invoices/I1`);
    expect(((inv?.payments as Array<{ amount: number }>) || []).map(p => p.amount).sort((a, b) => a - b)).toEqual([40, 60]);
    expect(inv?.paidAmount).toBe(100);
    expect(inv?.status).toBe('paid');
    expect((await read(`tenants/${T}/loads/L1`))?.status).toBe('paid');
  });

  it('a load on the invoice is missing: nothing is saved', async () => {
    await expect(pay('I2', 100)).rejects.toThrow(/missing/);
    const inv = await read(`tenants/${T}/invoices/I2`);
    expect(inv?.paidAmount).toBe(0);
    expect(inv?.payments).toEqual([]);
  });
});
