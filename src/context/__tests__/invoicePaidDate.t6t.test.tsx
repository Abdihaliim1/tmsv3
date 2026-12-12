// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, waitFor, act } from '@testing-library/react';
vi.mock('../../services/firestoreService', async (orig) => {
  const m: any = await orig();
  const out: any = { ...m };
  for (const k of Object.keys(m)) if (k.startsWith('load')) out[k] = vi.fn(async () => []);
  out.loadLoads = vi.fn(async () => [{ id: 'l1', loadNumber: 'L1', status: 'available', rate: 1000, grandTotal: 1000, miles: 100, pickupDate: '2026-03-09', deliveryDate: '2026-03-10', updatedAt: '2026-03-01T00:00:00.000Z' }]);
  out.updateDocumentWithVersion = vi.fn(async () => {});
  out.loadInvoices = vi.fn(async () => [{ id: 'i1', invoiceNumber: 'INV-1', amount: 1000, status: 'pending', loadIds: ['l1'], date: '2026-03-03', isFactored: true }]);
  out.saveInvoice = vi.fn(async () => {});
  out.saveDocument = vi.fn(async () => {});
  // Stand-in for the invoice transaction: computes from the saved invoice and its load.
  out.commitInvoiceTransaction = vi.fn(async (a: any) => {
    const inv = (await out.loadInvoices())[0];
    const loads = await out.loadLoads();
    const r = a.compute(inv, loads);
    return { invoice: r.invoice, loads: loads.map((l: any) => ({ ...l, ...(r.loadPatches.find((p: any) => p.id === l.id)?.patch || {}) })) };
  });
  return out;
});
vi.mock('../../services/brokerSeed', () => ({ autoSeedBrokers: vi.fn(() => []) }));
vi.mock('../../services/customerSeed', () => ({ autoSeedCustomers: vi.fn(() => []) }));
vi.mock('../../services/factoringCompanySeed', () => ({ autoSeedFactoringCompanies: vi.fn(() => []) }));
vi.mock('../../data/audit', () => ({ auditCreate: vi.fn(async () => {}), auditUpdate: vi.fn(async () => {}), auditStatusChange: vi.fn(async () => {}), auditAdjustment: vi.fn(async () => {}), writeAuditLog: vi.fn(async () => {}) }));
vi.mock('../../services/uniqueKeyService', () => ({ claimUniqueKey: vi.fn(async () => {}), releaseUniqueKey: vi.fn(async () => {}) }));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin', email: 'a@t' } }) }));
import { TMSProvider, useTMS } from '../TMSContext';

describe('T6t an invoice paid on a past date keeps that date on its loads', () => {
  it('status paid with paidAt 2026-03-05: the load says paid on 2026-03-05, not today', async () => {
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx?.invoices.length).toBe(1));
    expect(ctx.invoiceFeesByLoad.get('l1')).toBe(25);
    await act(async () => { await ctx.updateInvoice('i1', { status: 'paid', paidAt: '2026-03-05', factorFundedDate: '2026-03-05' }); });
    const l = ctx.loads.find((x: any) => x.id === 'l1');
    expect(l.status).toBe('paid');
    expect(l.paymentReceivedDate).toBe('2026-03-05');
  });
});
