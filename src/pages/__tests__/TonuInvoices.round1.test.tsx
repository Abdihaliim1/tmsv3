// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Invoice, Load, LoadStatus } from '../../types';
import { canInvoiceLoad } from '../../services/documentService';
import { buildInvoiceLinkedLoadPatch } from '../../services/invoiceLoadPatch';
import { getLoadFactoredAmount } from '../../services/factoringFunding';
import { calculateInvoiceTotal, getLoadRevenue, isTonuLoad } from '../../services/businessLogic';
import Invoices from '../Invoices';
import DispatchBoard from '../DispatchBoard';

const tms = vi.hoisted(() => ({
  loads: [{
    id: 'l1', loadNumber: 'T1', status: 'tonu', customerName: 'Broker A', rate: 2000, grandTotal: 2150,
    tonuFee: 250, detentionAmount: 50, layoverAmount: 40, pickupDate: '2026-03-31', deliveryDate: '2026-04-01',
  }], invoices: [], customers: [], factoringCompanies: [], addInvoice: vi.fn(async () => ({ id: 'i1' })),
}));
const auth = vi.hoisted(() => ({ role: 'accountant', uid: 'u1' }));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => tms }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName: 'Test' } }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: auth }), useOptionalRole: () => auth.role }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId: 'demo' }) }));
vi.mock('../../components/Toast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }) }));
vi.mock('../../services/invoicePDF', () => ({ generateInvoicePDF: vi.fn() }));
vi.mock('../../services/invoiceService', () => ({ generateUniqueInvoiceNumber: () => 'INV1' }));

const load = tms.loads[0] as Load;
afterEach(() => {
  cleanup();
  auth.role = 'accountant';
  tms.addInvoice.mockClear();
});

it('creates a linked $340 cancellation invoice from the queue without delivery paperwork', async () => {
  render(<Invoices />);
  fireEvent.click(screen.getByRole('button', { name: 'Create Invoice' }));
  expect(screen.getByText('T1')).toBeTruthy();
  fireEvent.click(screen.getByLabelText('Factor this invoice'));
  fireEvent.click(screen.getByRole('button', { name: 'Create Invoice' }));
  await waitFor(() => expect(tms.addInvoice).toHaveBeenCalledWith(expect.objectContaining({
    amount: 340, loadIds: ['l1'], customerName: 'Broker A', status: 'pending', isFactored: false,
  })));
});

it('bills the same amount on the board and hides the action from dispatchers', async () => {
  const view = render(<DispatchBoard />);
  expect(screen.queryByText('Update Status')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Create Invoice' }));
  await waitFor(() => expect(tms.addInvoice).toHaveBeenCalledWith(expect.objectContaining({ amount: 340, loadIds: ['l1'] })));
  auth.role = 'dispatcher';
  view.rerender(<DispatchBoard />);
  expect(screen.queryByRole('button', { name: 'Create Invoice' })).toBeNull();
});

it('retains the legacy rate fallback but rejects an already invoiced load, empty amount or missing delivery paperwork', () => {
  expect(canInvoiceLoad({ ...load, tonuFee: undefined }).canInvoice).toBe(true);
  expect(canInvoiceLoad({ ...load, invoiceId: 'old' }).canInvoice).toBe(false);
  expect(canInvoiceLoad({ ...load, rate: 0, tonuFee: 0 }, { allowMissingDocuments: true }).canInvoice).toBe(false);
  expect(canInvoiceLoad({ ...load, status: LoadStatus.Delivered }).missingDocuments).toEqual(['POD', 'BOL']);
  expect(canInvoiceLoad({ ...load, status: LoadStatus.Dispatched }).canInvoice).toBe(false);
});

it('retains TONU on linking and reloading even when the old record has no history', () => {
  const invoice = { id: 'i1', invoiceNumber: 'INV1', amount: 340, loadIds: ['l1'] } as Invoice;
  const linked = { ...load, ...buildInvoiceLinkedLoadPatch(load, invoice, null) };
  expect(linked).toMatchObject({ invoiceId: 'i1', status: LoadStatus.Invoiced });
  expect(isTonuLoad(linked)).toBe(true);
  const paid = JSON.parse(JSON.stringify({ ...linked, status: LoadStatus.Paid }));
  expect(getLoadRevenue(paid)).toBe(340);
  expect(buildInvoiceLinkedLoadPatch({ ...load, statusHistory: linked.statusHistory?.slice(0, 1) }, invoice, null)
    .statusHistory?.map(s => s.status)).toEqual(['tonu', 'invoiced']);
});

it('uses only cancellation charges for invoice totals and factoring despite stale freight amounts', () => {
  expect(calculateInvoiceTotal([load])).toBe(340);
  expect(getLoadFactoredAmount({ ...load, factoredAmount: 2150 })).toBe(340);
});
