// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, waitFor, act } from '@testing-library/react';

const saved: any[] = [];
vi.mock('../../services/firestoreService', async (orig) => {
  const m: any = await orig();
  const out: any = { ...m };
  for (const k of Object.keys(m)) if (k.startsWith('load')) out[k] = vi.fn(async () => []);
  out.loadInvoices = vi.fn(async () => [{ id: 'inv1', invoiceNumber: 'INV-1', amount: 2500, status: 'pending', loadIds: [], isFactored: true, fundingStatus: 'submitted' }]);
  out.saveInvoice = vi.fn(async (_t: string, inv: any) => { saved.push({ ...inv }); });
  // Stand-in for the invoice transaction: works on the last saved copy, like the database.
  out.commitInvoiceTransaction = vi.fn(async (a: any) => {
    const base = saved.length ? saved[saved.length - 1] : (await out.loadInvoices())[0];
    const r = a.compute({ ...base }, []);
    saved.push({ ...r.invoice });
    return { invoice: r.invoice, loads: [] };
  });
  return out;
});
vi.mock('../../services/brokerSeed', () => ({ autoSeedBrokers: vi.fn(async () => []) }));
vi.mock('../../services/customerSeed', () => ({ autoSeedCustomers: vi.fn(async () => []) }));
vi.mock('../../services/factoringCompanySeed', () => ({ autoSeedFactoringCompanies: vi.fn(async () => []) }));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin', email: 'a@t' } }) }));

import { TMSProvider, useTMS } from '../TMSContext';

describe('mine: invoice ref', () => {
  it('second update from same closure keeps first update', async () => {
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx.invoices.length).toBe(1));
    const update = ctx.updateInvoice;
    await act(async () => {
      await update('inv1', { status: 'partial', paidAmount: 1000 });
      await update('inv1', { fundingStatus: 'approved' });
    });
    const last = saved[saved.length - 1];
    expect(last.status).toBe('partial');
    expect(last.fundingStatus).toBe('approved');
  });
});
