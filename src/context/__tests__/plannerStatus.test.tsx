// @vitest-environment jsdom
import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { LoadStatus } from '../../types';
import { TMSProvider, useTMS } from '../TMSContext';

const persisted = vi.hoisted(() => vi.fn(async (_tenant: string, _plan: { id: string; status: string }) => {}));
vi.mock('../../lib/firebase', () => ({ db: {}, auth: {}, storage: {} }));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u', role: 'admin' } }) }));
vi.mock('../../data/audit', () => ({ auditUpdate: vi.fn(), auditStatusChange: vi.fn(), auditCreate: vi.fn() }));
vi.mock('../../services/uniqueKeyService', () => ({ claimUniqueKey: vi.fn() }));
vi.mock('../../services/workflow/workflowEngine', () => ({ triggerLoadStatusChanged: async () => [], triggerInvoiceCreated: vi.fn() }));
const savedInvoices = new Map<string, any>();
vi.mock('../../services/firestoreService', async (original) => {
  const service = await original<Record<string, unknown>>();
  const load = { rate: 1000, pickupDate: '2026-03-09', deliveryDate: '2026-03-10', status: 'dispatched' };
  return {
    ...service,
    ...Object.fromEntries(Object.keys(service).filter(k => k.startsWith('load')).map(k => [k, async () => []])),
    loadLoads: async () => [
      { ...load, id: 'L2', plannedLoadId: 'P2', loadNumber: '2', tripId: 'T' },
      { ...load, id: 'legacy', loadNumber: '3' },
      { ...load, id: 'ambiguous', loadNumber: '4' },
      { ...load, id: 'missing', plannedLoadId: 'gone', loadNumber: '3' },
      { ...load, id: 'unrelated', loadNumber: '5', tripId: 'T' },
    ],
    loadPlannedLoads: async () => [
      { id: 'P1', tripId: 'T', customLoadNumber: '1' },
      { id: 'P2', tripId: 'T', customLoadNumber: '2' },
      { id: 'P4', systemLoadNumber: '4' }, { id: 'P5', customLoadNumber: '4' },
      { id: 'P3', systemLoadNumber: '3' },
    ],
    loadBrokers: async () => [{}], loadCustomers: async () => [{}], loadFactoringCompanies: async () => [{}],
    updateDocumentWithVersion: vi.fn(), savePlannedLoad: persisted,
    // Merge with R3-08: invoice edits are one transaction on the saved invoice.
    commitParentWithLinkedLoads: vi.fn(async ({ parent }: any) => { savedInvoices.set(parent.id, parent); }),
    commitInvoiceTransaction: vi.fn(async (a: any) => {
      const r = a.compute(savedInvoices.get(a.invoiceId), []);
      savedInvoices.set(a.invoiceId, r.invoice);
      return { invoice: r.invoice, loads: [] };
    }),
    saveInvoice: vi.fn(), saveTask: vi.fn(),
  };
});

async function openPlanner() {
  persisted.mockClear();
  const { result } = renderHook(() => useTMS(), {
    wrapper: ({ children }) => <TMSProvider tenantId="demo">{children}</TMSProvider>,
  });
  await waitFor(() => expect(result.current?.plannedLoads).toHaveLength(5));
  return result;
}

it('updates only the explicit plan across load, invoice and payment changes on a shared trip', async () => {
  const app = await openPlanner();
  await act(async () => { await app.current.updateLoad('L2', { status: LoadStatus.InTransit }); });
  await act(async () => {
    await app.current.addInvoice({ invoiceNumber: 'I', loadIds: ['L2'], status: 'pending', amount: 1000 } as never);
  });
  await act(async () => { await app.current.updateInvoice(app.current.invoices[0].id, { status: 'paid' }); });
  expect(persisted.mock.calls.map(([, plan]) => [plan.id, plan.status])).toEqual([
    ['P2', 'in_transit'], ['P2', 'invoiced'], ['P2', 'paid'],
  ]);
});

it('allows a unique legacy number only, never a shared trip, missing ID, or ambiguous number', async () => {
  const app = await openPlanner();
  for (const id of ['legacy', 'ambiguous', 'missing', 'unrelated']) {
    await act(async () => { await app.current.updateLoad(id, { status: LoadStatus.InTransit }); });
  }
  expect(persisted.mock.calls.map(([, plan]) => plan.id)).toEqual(['P3']);
});
