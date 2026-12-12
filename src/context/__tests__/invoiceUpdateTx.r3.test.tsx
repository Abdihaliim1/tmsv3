// @vitest-environment jsdom
/**
 * Codex 08: an invoice edit is computed from the CURRENT saved invoice (a payment someone
 * else just recorded is kept), and marking it paid saves its loads paid in the same step.
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, waitFor, act } from '@testing-library/react';

const h = vi.hoisted(() => ({ db: {} as Record<string, any>, loadWrites: [] as any[] }));
vi.mock('../../services/firestoreService', async (orig) => {
  const m: any = await orig();
  const out: any = { ...m };
  for (const k of Object.keys(m)) if (k.startsWith('load')) out[k] = vi.fn(async () => []);
  const L1 = { id: 'l1', loadNumber: 'L1', status: 'invoiced', rate: 100, grandTotal: 100 };
  out.loadLoads = vi.fn(async () => [L1]);
  out.loadInvoices = vi.fn(async () => [{ id: 'i1', invoiceNumber: 'INV-1', amount: 100, status: 'pending', loadIds: ['l1'], payments: [], paidAmount: 0, date: '2026-12-01', isFactored: false }]);
  // The "database" copy: someone else already recorded $40 the app has not seen.
  h.db.i1 = { id: 'i1', invoiceNumber: 'INV-1', amount: 100, status: 'partial', loadIds: ['l1'], payments: [{ id: 'p1', amount: 40, date: '2026-12-05' }], paidAmount: 40, date: '2026-12-01', isFactored: false };
  out.saveInvoice = vi.fn(async (_t: string, inv: any) => { h.db[inv.id] = JSON.parse(JSON.stringify(inv)); });
  out.commitInvoiceTransaction = vi.fn(async (a: any) => {
    const r = a.compute(JSON.parse(JSON.stringify(h.db[a.invoiceId])), [L1]);
    h.db[a.invoiceId] = JSON.parse(JSON.stringify(r.invoice));
    h.loadWrites.push(...r.loadPatches);
    return { invoice: r.invoice, loads: [{ ...L1, ...(r.loadPatches[0]?.patch || {}) }] };
  });
  return out;
});
vi.mock('../../services/brokerSeed', () => ({ autoSeedBrokers: vi.fn(async () => []) }));
vi.mock('../../services/customerSeed', () => ({ autoSeedCustomers: vi.fn(async () => []) }));
vi.mock('../../services/factoringCompanySeed', () => ({ autoSeedFactoringCompanies: vi.fn(async () => []) }));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'accountant', email: 'a@t' } }) }));
import { TMSProvider, useTMS } from '../TMSContext';

describe('R3-08 invoice edits use the saved invoice', () => {
  it('an edit keeps a payment recorded elsewhere; marking paid saves the load paid too', async () => {
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx.invoices.length).toBe(1));
    await act(async () => { await ctx.updateInvoice('i1', { notes: 'call broker' }); });
    expect(h.db.i1.payments.map((p: any) => p.amount)).toEqual([40]);
    expect(h.db.i1.paidAmount).toBe(40);
    expect(h.db.i1.notes).toBe('call broker');
    await act(async () => { await ctx.updateInvoice('i1', { status: 'paid', paidAt: '2026-12-09' }); });
    expect(h.db.i1.status).toBe('paid');
    expect(h.loadWrites).toEqual([{ id: 'l1', patch: { status: 'paid', paymentReceived: true, paymentReceivedDate: '2026-12-09' } }]);
  });
});
