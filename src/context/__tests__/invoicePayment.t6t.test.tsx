// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, waitFor, act } from '@testing-library/react';

const h = vi.hoisted(() => ({ commits: [] as any[], saved: [] as any[], ctx: (() => null) as () => any, db: {} as Record<string, any> }));
vi.mock('../../services/firestoreService', async (orig) => {
  const m: any = await orig();
  const out: any = { ...m };
  for (const k of Object.keys(m)) if (k.startsWith('load')) out[k] = vi.fn(async () => []);
  out.loadInvoices = vi.fn(async () => [{ id: 'inv1', invoiceNumber: 'INV-1', amount: 100, status: 'pending', loadIds: [], isFactored: false, date: '2026-12-01', dueDate: '2026-12-31' }]);
  out.saveInvoice = vi.fn(async (_t: string, inv: any) => { h.saved.push(JSON.parse(JSON.stringify(inv))); h.db[inv.id] = JSON.parse(JSON.stringify(inv)); });
  out.commitParentWithLinkedLoads = vi.fn(async (a: any) => { h.commits.push(JSON.parse(JSON.stringify(a.parent))); });
  // Stand-in for the invoice transaction: computes from the app's current invoice.
  out.commitInvoiceTransaction = vi.fn(async (a: any) => {
    // Like the database: the last saved copy, else what the app loaded.
    const inv = h.db[a.invoiceId] || h.ctx().invoices.find((i: any) => i.id === a.invoiceId);
    const r = a.compute(inv, []);
    h.commits.push(JSON.parse(JSON.stringify(r.invoice)));
    h.db[a.invoiceId] = JSON.parse(JSON.stringify(r.invoice));
    return { invoice: r.invoice, loads: [] };
  });
  return out;
});
vi.mock('../../services/brokerSeed', () => ({ autoSeedBrokers: vi.fn(async () => []) }));
vi.mock('../../services/customerSeed', () => ({ autoSeedCustomers: vi.fn(async () => []) }));
vi.mock('../../services/factoringCompanySeed', () => ({ autoSeedFactoringCompanies: vi.fn(async () => []) }));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'accountant', email: 'a@t' } }) }));

import { TMSProvider, useTMS } from '../TMSContext';

describe('T6t partial invoice payments', () => {
  it('second payment keeps the first and the invoice ends paid', async () => {
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    h.ctx = () => ctx;
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx.invoices.length).toBe(1));
    const { recordInvoicePayment, updateInvoice } = ctx;
    await act(async () => {
      await recordInvoicePayment('inv1', { amount: 40, date: '2026-12-07', method: 'ACH' });
      await updateInvoice('inv1', { paymentMethod: 'ACH' });
      await recordInvoicePayment('inv1', { amount: 60, date: '2026-12-08', method: 'Check' });
    });
    const last = h.commits[h.commits.length - 1];
    expect(last.payments.map((p: any) => p.amount)).toEqual([40, 60]);
    expect(last.paidAmount).toBe(100);
    expect(last.status).toBe('paid');
    for (const s of h.saved) expect((s.payments || []).length).toBeGreaterThan(0);
    await waitFor(() => expect(ctx.invoices[0].status).toBe('paid'));
  });
});
