// @vitest-environment jsdom
import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { Invoice, Load, LoadStatus } from '../../types';
import { getLoadRevenue } from '../../services/businessLogic';
import { TMSProvider, useTMS } from '../TMSContext';

const db = vi.hoisted(() => ({
  invoices: [] as Invoice[], loads: [] as Load[], writes: 0,
}));
vi.mock('../../lib/firebase', () => ({ db: {}, auth: {}, storage: {} }));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u', role: 'accountant' } }) }));
vi.mock('../../data/audit', () => ({ auditUpdate: vi.fn(), auditStatusChange: vi.fn(), auditCreate: vi.fn() }));
vi.mock('../../services/uniqueKeyService', () => ({ claimUniqueKey: vi.fn() }));
vi.mock('../../services/workflow/workflowEngine', () => ({ triggerLoadStatusChanged: async () => [], triggerInvoiceCreated: vi.fn() }));
vi.mock('../../services/firestoreService', async original => {
  const service = await original<Record<string, unknown>>();
  return {
    ...service,
    ...Object.fromEntries(Object.keys(service).filter(k => k.startsWith('load')).map(k => [k, async () => []])),
    loadLoads: async () => db.loads, loadInvoices: async () => db.invoices,
    loadBrokers: async () => [{}], loadCustomers: async () => [{}], loadFactoringCompanies: async () => [{}],
    updateDocumentWithVersion: vi.fn(), saveTask: vi.fn(), saveLoad: vi.fn(),
    // Merge with R3-08: payments and invoice edits are one transaction on the saved records.
    commitInvoiceTransaction: async (a: any) => {
      db.writes++;
      const inv = db.invoices.find(i => i.id === a.invoiceId)!;
      const ids = [...(inv.loadId ? [inv.loadId] : []), ...(inv.loadIds || [])];
      const r = a.compute(JSON.parse(JSON.stringify(inv)), db.loads.filter(l => ids.includes(l.id)));
      db.invoices = db.invoices.map(i => i.id === a.invoiceId ? JSON.parse(JSON.stringify(r.invoice)) : i);
      db.loads = db.loads.map(l => ({ ...l, ...(r.loadPatches.find((p: any) => p.id === l.id)?.patch || {}) }));
      return { invoice: r.invoice, loads: db.loads.filter(l => ids.includes(l.id)) };
    },
    commitParentWithLinkedLoads: async ({ parent, linkedLoads }: { parent: Invoice; linkedLoads: Load[] }) => {
      db.writes++;
      db.invoices = JSON.parse(JSON.stringify([parent]));
      // Production commitParentWithLinkedLoads updates existing records with field patches.
      db.loads = db.loads.map(load => ({
        ...load, ...JSON.parse(JSON.stringify(linkedLoads.find(patch => patch.id === load.id) || {})),
      }));
    },
  };
});

beforeEach(() => {
  db.writes = 0;
  db.invoices = [];
  db.loads = [{
    id: 'L', loadNumber: 'T1', status: LoadStatus.TONU, rate: 2000, grandTotal: 2150, tonuFee: 250,
    detentionAmount: 50, layoverAmount: 40, pickupDate: '2026-03-31', deliveryDate: '2026-04-01',
    documents: [{ type: 'POD' }, { type: 'BOL' }],
  } as Load];
});

async function openBooks() {
  const hook = renderHook(() => useTMS(), {
    wrapper: ({ children }) => <TMSProvider tenantId="demo">{children}</TMSProvider>,
  });
  await waitFor(() => expect(hook.result.current?.loads).toHaveLength(1));
  return hook;
}

it('persists fee, invoice, linked TONU and payment across reloads in two atomic batches', async () => {
  const first = await openBooks();
  await act(async () => {
    await first.result.current.addInvoice({
      invoiceNumber: 'I1', loadIds: ['L'], amount: 340, status: 'pending',
      date: '2026-04-01', dueDate: '2026-04-30', customerName: 'Broker',
    });
  });
  expect(db.writes).toBe(1);
  expect(db.invoices[0].amount).toBe(340);
  expect(db.loads[0]).toMatchObject({ invoiceId: db.invoices[0].id, status: 'invoiced' });
  first.unmount();
  const second = await openBooks();
  expect(getLoadRevenue(second.result.current.loads[0])).toBe(340);
  await expect(second.result.current.updateLoad('L', { status: LoadStatus.Paid })).rejects.toThrow(/payment/i);
  await act(async () => {
    await second.result.current.recordInvoicePayment(db.invoices[0].id, { date: '2026-04-02', amount: 340, method: 'ACH' });
  });
  second.unmount();
  expect(db.writes).toBe(2);
  const last = await openBooks();
  expect(last.result.current.invoices[0]).toMatchObject({ status: 'paid', paidAmount: 340 });
  expect(last.result.current.loads[0]).toMatchObject({ status: 'paid', paymentAmount: 340 });
  expect(getLoadRevenue(last.result.current.loads[0])).toBe(340);
});

it('prevents advancing a TONU by status alone even when documents exist', async () => {
  const { result } = await openBooks();
  await expect(result.current.updateLoad('L', { status: LoadStatus.Invoiced })).rejects.toThrow(/create invoice/i);
  await expect(result.current.updateLoadStatus('L', LoadStatus.Invoiced, {
    changedByName: 'Billing', changedByRole: 'admin',
  })).rejects.toThrow(/create invoice/i);
  expect(db.writes).toBe(0);
});
